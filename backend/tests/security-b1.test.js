import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { assertProductionEnv, getSecretOrFallback } from '../src/utils/envGuard.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/generateToken.js';
import {
  verifyPaymentSignature,
  verifyWebhookSignature,
} from '../src/config/razorpay.js';
import { addSponsorSchema } from '../src/validators/tenderValidator.js';
import { createVenueSchema } from '../src/validators/eventValidator.js';

describe('Batch B1 Security & Validation Guards', () => {
  it('enforces fail-closed env validation only in production mode', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_ACCESS_SECRET;

    try {
      process.env.NODE_ENV = 'development';
      delete process.env.JWT_ACCESS_SECRET;
      assert.doesNotThrow(() => assertProductionEnv());
      assert.equal(getSecretOrFallback('JWT_ACCESS_SECRET', 'dev_fallback'), 'dev_fallback');

      process.env.NODE_ENV = 'production';
      assert.throws(() => assertProductionEnv(), /Security Startup Guard/);
      assert.throws(
        () => getSecretOrFallback('JWT_ACCESS_SECRET', 'dev_fallback'),
        /Security Startup Guard/
      );
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecret !== undefined) process.env.JWT_ACCESS_SECRET = prevSecret;
      else delete process.env.JWT_ACCESS_SECRET;
    }
  });

  it('embeds and verifies tokenVersion in access and refresh JWTs', () => {
    const access = generateAccessToken('user123', 'organizer', 4);
    const decodedAccess = verifyAccessToken(access);
    assert.equal(decodedAccess.id, 'user123');
    assert.equal(decodedAccess.role, 'organizer');
    assert.equal(decodedAccess.tv, 4);

    const refresh = generateRefreshToken('user123', 4);
    const decodedRefresh = verifyRefreshToken(refresh);
    assert.equal(decodedRefresh.id, 'user123');
    assert.equal(decodedRefresh.tv, 4);
  });

  it('validates Razorpay payment and webhook HMAC signatures using timing-safe equality', () => {
    const orderId = 'order_test_999';
    const paymentId = 'pay_test_888';
    const keySecret = 'placeholderRazorpaySecretKey456';
    const validPaySig = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    assert.equal(
      verifyPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validPaySig,
      }),
      true
    );
    assert.equal(
      verifyPaymentSignature({
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: 'tampered',
      }),
      false
    );

    const rawBody = '{"event":"payment.captured"}';
    const webhookSecret = 'placeholderWebhookSecret789';
    const validWhSig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    assert.equal(verifyWebhookSignature(rawBody, validWhSig), true);
    assert.equal(verifyWebhookSignature(`${rawBody} `, validWhSig), false);
    assert.equal(verifyWebhookSignature(rawBody, undefined), false);
  });

  it('enforces addSponsorSchema and createVenueSchema bounds via Zod', () => {
    const okSponsor = addSponsorSchema.safeParse({
      eventId: '507f1f77bcf86cd799439011',
      companyName: 'CloudScale Systems',
      package: 'Platinum',
      amount: 100000,
      deliverables: ['Keynote Slot'],
    });
    assert.equal(okSponsor.success, true);

    const badSponsor = addSponsorSchema.safeParse({
      eventId: '',
      companyName: 'X',
      package: 'P',
      amount: -10,
    });
    assert.equal(badSponsor.success, false);

    const okVenue = createVenueSchema.safeParse({
      name: 'India Expo Mart',
      address: 'Knowledge Park II, Greater Noida',
      capacity: 500,
    });
    assert.equal(okVenue.success, true);

    const badVenue = createVenueSchema.safeParse({
      name: 'A',
      address: 'No',
      capacity: 0,
    });
    assert.equal(badVenue.success, false);
  });
});
