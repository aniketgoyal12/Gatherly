import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import Event from '../src/models/Event.js';
import Registration from '../src/models/Registration.js';
import Payment from '../src/models/Payment.js';
import Waitlist from '../src/models/Waitlist.js';
import Vendor from '../src/models/Vendor.js';
import Tender from '../src/models/Tender.js';
import TenderBid from '../src/models/TenderBid.js';
import Notification from '../src/models/Notification.js';
import AuditLog from '../src/models/AuditLog.js';

import { runInTransaction } from '../src/utils/transactionHelper.js';
import { createRefund } from '../src/config/razorpay.js';
import { runReservationCleanup } from '../src/jobs/reservationCleanupQueue.js';
import { runTenderDeadlineScan } from '../src/jobs/tenderDeadlineQueue.js';
import { errorHandler } from '../src/middleware/errorMiddleware.js';
import { parseAllowedOrigins, createCorsOriginValidator } from '../src/app.js';
import {
  updateSponsorSchema,
  submitMilestoneProofSchema,
  approveMilestoneSchema,
} from '../src/validators/tenderValidator.js';
import { updateVenueSchema } from '../src/validators/eventValidator.js';

describe('Batch B2: Transactions, Atomic Schemas & Refunds', () => {
  it('executes callback inside transaction when replica set sessions succeed', async () => {
    const fakeSession = {
      async withTransaction(cb) {
        return await cb();
      },
      async endSession() {},
    };
    const startMock = mock.method(mongoose, 'startSession', async () => fakeSession);

    try {
      let seenSession = null;
      const result = await runInTransaction(async (session) => {
        seenSession = session;
        return 'tx-committed';
      });
      assert.equal(result, 'tx-committed');
      assert.equal(seenSession, fakeSession);
    } finally {
      startMock.mock.restore();
    }
  });

  it('falls back cleanly on standalone mongod errors without aborting legitimate errors', async () => {
    const standaloneErr = new Error('Transaction numbers are only allowed on a replica set member or mongos');
    standaloneErr.code = 20;

    let endCalls = 0;
    const startMock = mock.method(mongoose, 'startSession', async () => ({
      async withTransaction() {
        throw standaloneErr;
      },
      async endSession() {
        endCalls++;
      },
    }));

    try {
      let fallbackSession = 'unset';
      const fallbackResult = await runInTransaction(async (session) => {
        fallbackSession = session;
        return 42;
      });
      assert.equal(fallbackResult, 42);
      assert.equal(fallbackSession, null);
      assert.equal(endCalls, 1);

      const appMock = mock.method(mongoose, 'startSession', async () => ({
        async withTransaction() {
          throw new Error('Explicit business failure');
        },
        async endSession() {},
      }));
      await assert.rejects(() => runInTransaction(async () => 'never'), /Explicit business failure/);
      appMock.mock.restore();
    } finally {
      startMock.mock.restore();
    }
  });

  it('defines atomic capacity counter, partial unique registration index, and refund fields', async () => {
    assert.ok(Event.schema.path('bookedCount'));
    assert.ok(Waitlist.schema.path('offeredAt'));
    assert.ok(Payment.schema.path('gatewayRefundId'));
    assert.ok(Payment.schema.path('refundReason'));
    assert.ok(Payment.schema.path('refundedAt'));

    const regIndexes = Registration.schema.indexes();
    const partialUniqueIdx = regIndexes.find(
      ([fields, opts]) =>
        fields.eventId === 1 &&
        fields.userId === 1 &&
        opts?.unique === true &&
        opts?.partialFilterExpression
    );
    assert.ok(partialUniqueIdx, 'Expected partial unique index on Registration { eventId, userId }');

    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = 'development';
      const mockRefund = await createRefund({ paymentId: 'pay_test_1', amountPaise: 50000 });
      assert.equal(mockRefund.status, 'processed');
      assert.ok(mockRefund.id.startsWith('rfnd_mock_'));
    } finally {
      process.env.NODE_ENV = prevEnv;
    }
  });
});

describe('Batch B3: Waitlist Offer Expiry & Tender Deadline Queue', () => {
  it('auto-closes expired open tenders into under_review and logs audit trail', async () => {
    const fakeHostId = new mongoose.Types.ObjectId();
    const fakeTenderId = new mongoose.Types.ObjectId();

    const findMock = mock.method(Tender, 'find', () => ({
      select: async () => [{ _id: fakeTenderId }],
    }));
    const updateMock = mock.method(Tender, 'findOneAndUpdate', async () => ({
      _id: fakeTenderId,
      hostId: fakeHostId,
      title: 'AV Rig Tender',
      status: 'under_review',
    }));
    const notifMock = mock.method(Notification, 'create', async (doc) => doc);
    const auditMock = mock.method(AuditLog, 'create', async (doc) => doc);

    try {
      const outcome = await runTenderDeadlineScan(new Date());
      assert.equal(outcome.closedCount, 1);
      assert.equal(notifMock.mock.callCount(), 1);
      assert.equal(auditMock.mock.callCount(), 1);
      assert.equal(auditMock.mock.calls[0].arguments[0].action, 'TENDER_AUTO_CLOSED');
    } finally {
      findMock.mock.restore();
      updateMock.mock.restore();
      notifMock.mock.restore();
      auditMock.mock.restore();
    }
  });

  it('expires timed-out offered waitlist entries and promotes next waiting attendee', async () => {
    const fakeEventId = new mongoose.Types.ObjectId();
    const expiredOfferUserId = new mongoose.Types.ObjectId();
    const promotedUserId = new mongoose.Types.ObjectId();
    const offerId = new mongoose.Types.ObjectId();

    const regFindMock = mock.method(Registration, 'find', () => ({
      populate: async () => [],
    }));
    const waitlistFindMock = mock.method(Waitlist, 'find', () => ({
      populate: async () => [
        {
          _id: offerId,
          userId: expiredOfferUserId,
          eventId: { _id: fakeEventId, title: 'Founders Mixer' },
          status: 'offered',
        },
      ],
    }));

    let updateCalls = 0;
    const waitlistUpdateMock = mock.method(Waitlist, 'findOneAndUpdate', (filter) => {
      updateCalls++;
      if (filter.status === 'offered') {
        return Promise.resolve({
          _id: offerId,
          userId: expiredOfferUserId,
          status: 'expired',
        });
      }
      return {
        populate: async () => ({
          _id: new mongoose.Types.ObjectId(),
          userId: { _id: promotedUserId, name: 'Next Attendee', email: '' },
          status: 'offered',
        }),
      };
    });
    const notifMock = mock.method(Notification, 'create', async (doc) => doc);

    try {
      const result = await runReservationCleanup(15);
      assert.equal(result.cleanedCount, 0);
      assert.equal(result.expiredOffersCount, 1);
      assert.equal(result.promotedCount, 1);
      assert.equal(updateCalls, 2);
      assert.equal(notifMock.mock.callCount(), 2);
    } finally {
      regFindMock.mock.restore();
      waitlistFindMock.mock.restore();
      waitlistUpdateMock.mock.restore();
      notifMock.mock.restore();
    }
  });
});

describe('Batch B4: B2B Models & Validation Schemas', () => {
  it('tracks milestone execution status fields and vendor KYC documents in schemas', () => {
    const milestonePath = TenderBid.schema.path('milestones').schema;
    assert.ok(milestonePath.path('status'));
    assert.ok(milestonePath.path('proofUrl'));
    assert.ok(milestonePath.path('approvedAt'));
    assert.ok(milestonePath.path('paidAt'));
    assert.ok(Vendor.schema.path('kycDocuments'));
  });

  it('validates sponsor, venue update, and milestone settlement Zod schemas', () => {
    assert.equal(updateSponsorSchema.safeParse({}).success, false);
    assert.equal(updateSponsorSchema.safeParse({ amount: 50000 }).success, true);

    assert.equal(updateVenueSchema.safeParse({}).success, false);
    const parsedVenueUpdate = updateVenueSchema.safeParse({ capacity: 350 });
    assert.equal(parsedVenueUpdate.success, true);
    assert.deepEqual(parsedVenueUpdate.data, { capacity: 350 });

    assert.equal(submitMilestoneProofSchema.safeParse({ proofUrl: '' }).success, false);
    assert.equal(
      submitMilestoneProofSchema.safeParse({
        proofUrl: '/uploads/gatherly/bids/invoice.pdf',
        proofNote: 'Stage rig inspected',
      }).success,
      true
    );

    assert.equal(approveMilestoneSchema.safeParse({}).data.markPaid, true);
  });
});

describe('Batch B5: Production Observability, Error Masking & Multi-Origin CORS', () => {
  it('masks internal 500 details in production while preserving client 4xx messages', () => {
    const origError = console.error;
    console.error = () => {};
    const prevEnv = process.env.NODE_ENV;

    const createRes = () => {
      const out = { statusCode: null, body: null };
      return {
        status(code) {
          out.statusCode = code;
          return this;
        },
        json(payload) {
          out.body = payload;
          return this;
        },
        out,
      };
    };

    try {
      process.env.NODE_ENV = 'production';
      const res500 = createRes();
      errorHandler(new Error('mongodb://secret-stack-trace'), { method: 'GET', originalUrl: '/test' }, res500, () => {});
      assert.equal(res500.out.statusCode, 500);
      assert.equal(res500.out.body.message, 'Internal Server Error');
      assert.deepEqual(res500.out.body.error.details, []);

      const res400 = createRes();
      const syntaxErr = new SyntaxError('Unexpected token');
      syntaxErr.status = 400;
      syntaxErr.type = 'entity.parse.failed';
      errorHandler(syntaxErr, { method: 'POST', originalUrl: '/test' }, res400, () => {});
      assert.equal(res400.out.statusCode, 400);
      assert.equal(res400.out.body.message, 'Invalid JSON request payload');
    } finally {
      process.env.NODE_ENV = prevEnv;
      console.error = origError;
    }
  });

  it('supports multi-origin CORS allowlists with trailing slash normalization', () => {
    const origins = parseAllowedOrigins('https://gatherly.app/, https://admin.gatherly.app');
    assert.deepEqual(origins, ['https://gatherly.app', 'https://admin.gatherly.app']);

    const validator = createCorsOriginValidator('https://gatherly.app/,http://localhost:5173');
    validator('https://gatherly.app', (err, allowed) => {
      assert.equal(err, null);
      assert.equal(allowed, true);
    });
    validator(undefined, (err, allowed) => {
      assert.equal(err, null);
      assert.equal(allowed, true);
    });
    validator('https://evil.example.com', (err) => {
      assert.match(err.message, /not allowed by CORS/);
    });
  });
});
