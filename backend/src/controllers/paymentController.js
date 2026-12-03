import Payment from '../models/Payment.js';
import Registration from '../models/Registration.js';
import Ticket from '../models/Ticket.js';
import Event from '../models/Event.js';
import User from '../models/User.js';
import Waitlist from '../models/Waitlist.js';
import Notification from '../models/Notification.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createOrder, verifyPaymentSignature, verifyWebhookSignature } from '../config/razorpay.js';
import { isProduction } from '../utils/envGuard.js';
import { createSignedTicketToken, hashToken } from '../utils/hashQr.js';
import { emitToRoom } from '../config/socket.js';
import { enqueueTicketEmail } from '../jobs/ticketEmailQueue.js';
import { runInTransaction } from '../utils/transactionHelper.js';
import { executeRegistrationCancellationAndRefund } from '../services/refundHelper.js';
import { recordAuditLog } from '../utils/auditLogger.js';

/**
 * Create Payment Order (/api/v1/payments/create-order)
 */
export const createPaymentOrder = asyncHandler(async (req, res) => {
  const { registrationId } = req.body;

  const registration = await Registration.findById(registrationId).populate('eventId');
  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  if (registration.userId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this registration');
  }

  const event = registration.eventId;
  const amount = event.ticketPrice || 0;

  let payment = await Payment.findOne({ registrationId });
  let orderId = payment?.gatewayOrderId;

  if (!orderId) {
    const rzpOrder = await createOrder({
      amount,
      currency: 'INR',
      receipt: `reg_${registration._id}`,
    });
    orderId = rzpOrder.id;

    if (payment) {
      payment.gatewayOrderId = orderId;
      payment.amount = amount;
      await payment.save();
    } else {
      payment = await Payment.create({
        registrationId,
        amount,
        currency: 'INR',
        gatewayOrderId: orderId,
        paymentStatus: 'created',
      });
    }
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        orderId,
        amount,
        currency: 'INR',
        registrationId,
        keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
      },
      'Payment order created successfully'
    )
  );
});

/**
 * Verify Client Payment Callback (Workflow 8)
 */
export const verifyPayment = asyncHandler(async (req, res) => {
  const { registrationId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

  // 1. Verify Razorpay HMAC SHA-256 signature
  const isSignatureValid = verifyPaymentSignature({
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });

  if (!isSignatureValid) {
    throw new ApiError(400, 'Invalid payment signature. Payment verification failed.');
  }

  // 2-7. Execute payment verification, registration confirmation & ticket issuance atomically
  const txOutcome = await runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const regQuery = Registration.findById(registrationId);
    if (session) regQuery.session(session);
    const registration = await regQuery;

    if (!registration) {
      throw new ApiError(404, 'Registration not found.');
    }

    if (registration.userId.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'Forbidden: You do not own this registration');
    }

    if (registration.bookingStatus === 'cancelled') {
      throw new ApiError(409, 'Cannot verify payment for a cancelled registration.');
    }

    const payQuery = Payment.findOne({ registrationId });
    if (session) payQuery.session(session);
    const payment = await payQuery;

    if (!payment) {
      throw new ApiError(404, 'Payment record not found.');
    }

    if (payment.paymentStatus === 'paid') {
      const ticketQuery = Ticket.findOne({ registrationId });
      if (session) ticketQuery.session(session);
      const existingTicket = await ticketQuery;
      return { alreadyProcessed: true, existingTicket };
    }

    const claimedPayment = await Payment.findOneAndUpdate(
      { _id: payment._id, paymentStatus: { $ne: 'paid' } },
      {
        $set: {
          gatewayPaymentId: razorpayPaymentId,
          paymentStatus: 'paid',
        },
      },
      { new: true, ...sessionOpt }
    );

    if (!claimedPayment) {
      const ticketQuery = Ticket.findOne({ registrationId });
      if (session) ticketQuery.session(session);
      const existingTicket = await ticketQuery;
      return { alreadyProcessed: true, existingTicket };
    }

    registration.bookingStatus = 'confirmed';
    await registration.save(sessionOpt);

    await Waitlist.findOneAndUpdate(
      { eventId: registration.eventId, userId: registration.userId, status: 'offered' },
      { $set: { status: 'claimed' } },
      sessionOpt
    );

    const ticket = new Ticket({
      registrationId: registration._id,
      ticketStatus: 'valid',
    });
    const signedToken = createSignedTicketToken(ticket._id, registration._id, registration.userId);
    ticket.tokenHash = hashToken(signedToken);
    await ticket.save(sessionOpt);

    const notif = new Notification({
      userId: registration.userId,
      title: 'Payment Successful & Ticket Confirmed',
      message: 'Your payment was successfully captured. Your QR ticket is now active.',
      type: 'payment_alert',
    });
    await notif.save(sessionOpt);

    return {
      alreadyProcessed: false,
      registration,
      ticket,
      signedToken,
      paymentId: claimedPayment._id,
    };
  });

  if (txOutcome.alreadyProcessed) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          paymentStatus: 'paid',
          ticket: txOutcome.existingTicket,
          note: 'Payment was already processed.',
        },
        'Payment already verified.'
      )
    );
  }

  const { registration, ticket, signedToken, paymentId } = txOutcome;

  emitToRoom(`user_${registration.userId}`, 'ticket_confirmed', {
    ticketId: ticket._id,
    eventId: registration.eventId,
  });

  await recordAuditLog({
    userId: req.user._id,
    action: 'PAYMENT_VERIFIED',
    entityType: 'Payment',
    entityId: paymentId,
  });

  // Asynchronously dispatch email with QR code
  const attendeeUser = await User.findById(registration.userId);
  const eventDetails = await Event.findById(registration.eventId);
  if (attendeeUser?.email && eventDetails) {
    enqueueTicketEmail({
      to: attendeeUser.email,
      attendeeName: attendeeUser.name,
      eventTitle: eventDetails.title,
      eventDate: eventDetails.startDate,
      ticketId: ticket._id,
      ticketType: registration.ticketType,
      rawQrToken: signedToken,
    });
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        paymentStatus: 'paid',
        ticket: {
          id: ticket._id,
          ticketStatus: ticket.ticketStatus,
          rawQrToken: signedToken,
        },
      },
      'Payment verified and ticket generated successfully'
    )
  );
});

/**
 * Razorpay Webhook Handler (Workflow 8 - Server-to-Server Fallback)
 */
export const handleWebhook = asyncHandler(async (req, res) => {
  const webhookSignature = req.headers['x-razorpay-signature'];
  const webhookBody = req.body;

  let isValidWebhook = req.rawBody ? verifyWebhookSignature(req.rawBody, webhookSignature) : false;
  if (!isValidWebhook && !isProduction()) {
    // Non-production dev convenience: support compact JSON.stringify signatures in automated test runners
    isValidWebhook = verifyWebhookSignature(JSON.stringify(webhookBody), webhookSignature);
  }
  if (!isValidWebhook) {
    return res.status(400).json({ status: 'failure', message: 'Invalid webhook signature' });
  }

  const { event: webhookEvent, payload } = webhookBody;

  if (webhookEvent === 'payment.captured') {
    const paymentEntity = payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;

    if (orderId) {
      const txWebhook = await runInTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};
        const claimedPayment = await Payment.findOneAndUpdate(
          { gatewayOrderId: orderId, paymentStatus: { $ne: 'paid' } },
          {
            $set: {
              gatewayPaymentId: paymentId,
              paymentStatus: 'paid',
            },
          },
          { new: true, ...sessionOpt }
        );

        if (!claimedPayment) {
          return null;
        }

        const regQuery = Registration.findById(claimedPayment.registrationId);
        if (session) regQuery.session(session);
        const registration = await regQuery;

        if (!registration || registration.bookingStatus === 'cancelled') {
          return { payment: claimedPayment, registration: null };
        }

        if (registration.bookingStatus !== 'confirmed') {
          registration.bookingStatus = 'confirmed';
          await registration.save(sessionOpt);

          await Waitlist.findOneAndUpdate(
            { eventId: registration.eventId, userId: registration.userId, status: 'offered' },
            { $set: { status: 'claimed' } },
            sessionOpt
          );

          const ticketQuery = Ticket.findOne({ registrationId: registration._id });
          if (session) ticketQuery.session(session);
          let ticket = await ticketQuery;
          let signedToken = null;

          if (!ticket) {
            ticket = new Ticket({
              registrationId: registration._id,
              ticketStatus: 'valid',
            });
            signedToken = createSignedTicketToken(ticket._id, registration._id, registration.userId);
            ticket.tokenHash = hashToken(signedToken);
            await ticket.save(sessionOpt);
          }

          const notif = new Notification({
            userId: registration.userId,
            title: 'Payment Confirmed via Gateway Webhook',
            message: 'Your payment was successfully received. View your ticket in My Tickets.',
            type: 'payment_alert',
          });
          await notif.save(sessionOpt);

          return { payment: claimedPayment, registration, ticket, signedToken };
        }

        return { payment: claimedPayment, registration };
      });

      if (txWebhook?.ticket) {
        emitToRoom(`user_${txWebhook.registration.userId}`, 'ticket_confirmed', {
          ticketId: txWebhook.ticket._id,
          eventId: txWebhook.registration.eventId,
        });

        await recordAuditLog({
          userId: txWebhook.registration.userId,
          action: 'PAYMENT_VERIFIED',
          entityType: 'Payment',
          entityId: txWebhook.payment._id,
        });

        if (txWebhook.signedToken) {
          const [attendeeUser, eventDetails] = await Promise.all([
            User.findById(txWebhook.registration.userId),
            Event.findById(txWebhook.registration.eventId),
          ]);
          if (attendeeUser?.email && eventDetails) {
            enqueueTicketEmail({
              to: attendeeUser.email,
              attendeeName: attendeeUser.name,
              eventTitle: eventDetails.title,
              eventDate: eventDetails.startDate,
              ticketId: txWebhook.ticket._id,
              ticketType: txWebhook.registration.ticketType,
              rawQrToken: txWebhook.signedToken,
            });
          }
        }
      }
    }
  } else if (webhookEvent === 'refund.processed' || webhookEvent === 'payment.refund.processed') {
    const refundEntity = payload?.refund?.entity;
    const paymentEntity = payload?.payment?.entity;
    const refundId = refundEntity?.id;
    const gatewayPaymentId = refundEntity?.payment_id || paymentEntity?.id;

    const paymentFilter = [];
    if (refundId) paymentFilter.push({ gatewayRefundId: refundId });
    if (gatewayPaymentId) paymentFilter.push({ gatewayPaymentId });

    if (paymentFilter.length > 0) {
      const updatedPayment = await Payment.findOneAndUpdate(
        { $or: paymentFilter, paymentStatus: { $ne: 'refunded' } },
        {
          $set: {
            paymentStatus: 'refunded',
            ...(refundId ? { gatewayRefundId: refundId } : {}),
            refundedAt: new Date(),
          },
        },
        { new: true }
      );

      if (updatedPayment) {
        const reg = await Registration.findById(updatedPayment.registrationId).select('userId');
        if (reg?.userId) {
          await Notification.create({
            userId: reg.userId,
            title: 'Refund Settled by Bank',
            message: `Your refund of ₹${Number(updatedPayment.amount || 0).toLocaleString('en-IN')} has been processed.`,
            type: 'payment_alert',
          });
          emitToRoom(`user_${reg.userId}`, 'payment_alert', {
            paymentId: updatedPayment._id,
            status: 'refunded',
            amount: updatedPayment.amount,
          });
          await recordAuditLog({
            userId: reg.userId,
            action: 'PAYMENT_REFUNDED',
            entityType: 'Payment',
            entityId: updatedPayment._id,
          });
        }
      }
    }
  }

  return res.status(200).json({ status: 'ok', received: true });
});

/**
 * Request Refund (Workflow 4 & 8)
 */
export const requestRefund = asyncHandler(async (req, res) => {
  const { registrationId, reason } = req.body;

  const registration = await Registration.findById(registrationId);
  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  if (registration.userId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this registration');
  }

  const {
    registration: updatedRegistration,
    payment,
    refund,
    promotedWaitlist,
  } = await executeRegistrationCancellationAndRefund({
    registration,
    reason: reason || 'Refund requested by attendee',
    requirePaidPayment: true,
    actorUserId: req.user._id,
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        paymentStatus: payment.paymentStatus,
        refundAmount: payment.amount,
        refundId: payment.gatewayRefundId || refund?.id || null,
        registrationStatus: updatedRegistration.bookingStatus,
        waitlistPromoted: Boolean(promotedWaitlist),
      },
      'Refund request processed and ticket cancelled'
    )
  );
});

/**
 * Fetch Authenticated User's Payment Ledger (/api/v1/payments/my)
 */
export const getMyPayments = asyncHandler(async (req, res) => {
  const userRegs = await Registration.find({ userId: req.user._id }).select('_id');
  const regIds = userRegs.map((r) => r._id);

  if (regIds.length === 0) {
    return res.status(200).json(
      new ApiResponse(200, { payments: [] }, 'User payment history fetched')
    );
  }

  const filter = { registrationId: { $in: regIds } };
  if (req.query.status && req.query.status !== 'all') {
    filter.paymentStatus = req.query.status;
  }

  const payments = await Payment.find(filter)
    .populate({
      path: 'registrationId',
      select: 'eventId ticketType bookingStatus createdAt',
      populate: {
        path: 'eventId',
        select: 'title startDate venueId ticketPrice',
      },
    })
    .sort({ createdAt: -1 });

  return res.status(200).json(
    new ApiResponse(200, { payments }, 'User payment history fetched')
  );
});

export default {
  createPaymentOrder,
  verifyPayment,
  handleWebhook,
  requestRefund,
  getMyPayments,
};
