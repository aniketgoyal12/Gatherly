import Event from '../models/Event.js';
import Notification from '../models/Notification.js';
import Payment from '../models/Payment.js';
import Registration from '../models/Registration.js';
import Ticket from '../models/Ticket.js';
import { createRefund } from '../config/razorpay.js';
import { emitToRoom } from '../config/socket.js';
import { recordAuditLog } from '../utils/auditLogger.js';
import ApiError from '../utils/apiError.js';
import { runInTransaction } from '../utils/transactionHelper.js';
import { promoteNextWaitlistUser } from './waitlistService.js';

/**
 * Cancels an active registration inside a transaction, voids its ticket,
 * decrements event bookedCount safely, invokes Razorpay refund when paid,
 * logs an audit entry, and promotes the next waitlisted attendee.
 */
export const executeRegistrationCancellationAndRefund = async ({
  registration,
  reason = 'Cancelled by user',
  requirePaidPayment = false,
  actorUserId = null,
}) => {
  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  const txResult = await runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};

    const payQuery = Payment.findOne({ registrationId: registration._id });
    if (session) payQuery.session(session);
    const existingPayment = await payQuery;

    if (requirePaidPayment && (!existingPayment || existingPayment.paymentStatus !== 'paid')) {
      throw new ApiError(400, 'Paid payment record not found or already refunded');
    }

    const claimedReg = await Registration.findOneAndUpdate(
      { _id: registration._id, bookingStatus: { $in: ['confirmed', 'reserved'] } },
      { $set: { bookingStatus: 'cancelled' } },
      { new: true, ...sessionOpt }
    );

    if (!claimedReg) {
      throw new ApiError(400, 'Registration is already cancelled');
    }

    await Ticket.findOneAndUpdate(
      { registrationId: claimedReg._id },
      { $set: { ticketStatus: 'cancelled' } },
      sessionOpt
    );

    let claimedPayment = null;
    if (existingPayment && existingPayment.paymentStatus === 'paid') {
      claimedPayment = await Payment.findOneAndUpdate(
        { _id: existingPayment._id, paymentStatus: 'paid' },
        {
          $set: {
            paymentStatus: 'refund_pending',
            refundReason: reason || 'Cancelled by user',
          },
        },
        { new: true, ...sessionOpt }
      );
    } else if (existingPayment && existingPayment.paymentStatus === 'created') {
      claimedPayment = await Payment.findOneAndUpdate(
        { _id: existingPayment._id, paymentStatus: 'created' },
        { $set: { paymentStatus: 'failed' } },
        { new: true, ...sessionOpt }
      );
    }

    const decrementedEvent = await Event.findOneAndUpdate(
      { _id: claimedReg.eventId, bookedCount: { $gt: 0 } },
      { $inc: { bookedCount: -1 } },
      { new: true, ...sessionOpt }
    ).select('title');

    let eventTitle = decrementedEvent?.title;
    if (!eventTitle) {
      const eventQuery = Event.findById(claimedReg.eventId).select('title');
      if (session) eventQuery.session(session);
      const ev = await eventQuery;
      eventTitle = ev?.title || 'Gatherly Event';
    }

    return {
      registration: claimedReg,
      claimedPayment,
      needsGatewayRefund: Boolean(claimedPayment && claimedPayment.paymentStatus === 'refund_pending'),
      eventTitle,
    };
  });

  let finalizedPayment = txResult.claimedPayment;
  let refund = null;

  if (txResult.needsGatewayRefund && txResult.claimedPayment) {
    const payDoc = txResult.claimedPayment;
    refund = await createRefund({
      paymentId: payDoc.gatewayPaymentId || payDoc.gatewayOrderId,
      amountPaise: Math.round(Number(payDoc.amount || 0) * 100),
      notes: {
        registrationId: txResult.registration._id.toString(),
        reason: String(reason || ''),
      },
    });

    const isProcessed = refund?.status === 'processed';
    finalizedPayment = await Payment.findByIdAndUpdate(
      payDoc._id,
      {
        $set: {
          paymentStatus: isProcessed ? 'refunded' : 'refund_pending',
          gatewayRefundId: refund?.id || null,
          refundReason: reason || 'Cancelled by user',
          refundedAt: isProcessed ? new Date() : null,
        },
      },
      { new: true }
    );

    await Notification.create({
      userId: txResult.registration.userId,
      title: isProcessed ? 'Refund Processed' : 'Refund Initiated',
      message: isProcessed
        ? `Your refund of ₹${Number(payDoc.amount || 0).toLocaleString('en-IN')} for "${txResult.eventTitle}" has been processed.`
        : `Your refund of ₹${Number(payDoc.amount || 0).toLocaleString('en-IN')} for "${txResult.eventTitle}" is pending bank settlement.`,
      type: 'payment_alert',
    });

    emitToRoom(`user_${txResult.registration.userId}`, 'payment_alert', {
      paymentId: finalizedPayment._id,
      status: finalizedPayment.paymentStatus,
      amount: finalizedPayment.amount,
    });

    await recordAuditLog({
      userId: actorUserId || txResult.registration.userId,
      action: 'PAYMENT_REFUND_REQUESTED',
      entityType: 'Payment',
      entityId: finalizedPayment._id,
    });
  }

  const promotedWaitlist = await promoteNextWaitlistUser(
    txResult.registration.eventId,
    txResult.eventTitle
  );

  return {
    registration: txResult.registration,
    payment: finalizedPayment,
    refund,
    promotedWaitlist,
  };
};

export default {
  executeRegistrationCancellationAndRefund,
};
