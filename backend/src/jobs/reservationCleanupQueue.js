import Registration from '../models/Registration.js';
import Payment from '../models/Payment.js';
import Waitlist from '../models/Waitlist.js';
import Notification from '../models/Notification.js';
import { emitToRoom } from '../config/socket.js';
import {
  promoteNextWaitlistUser,
  releaseSeatAndPromoteWaitlist,
} from '../services/waitlistService.js';

/**
 * Reservation Cleanup & Waitlist Auto-Promotion Queue (Workflow 5 & ADR-005)
 * 
 * Rules:
 * 1. Scans for temporary reservations in 'reserved' state older than 15 minutes (TTL).
 * 2. Marks them 'expired' and sets associated uncaptured payment to 'failed'.
 * 3. Inspects Waitlist for the corresponding event in strict FIFO order (lowest position).
 * 4. Auto-promotes the first attendee in queue from 'waiting' -> 'offered'.
 * 5. Dispatches real-time Socket.IO alert + in-app notification + email notification with 15m claim window.
 */

let timer = null;
const DEFAULT_TTL_MINUTES = 15;

export const runReservationCleanup = async (ttlMinutes = DEFAULT_TTL_MINUTES) => {
  const expiryCutoff = new Date(Date.now() - ttlMinutes * 60 * 1000);

  try {
    let cleanedCount = 0;
    let expiredOffersCount = 0;
    let promotedCount = 0;

    // 1. Find all expired temporary seat holds
    const expiredReservations = await Registration.find({
      bookingStatus: 'reserved',
      createdAt: { $lt: expiryCutoff },
    }).populate('eventId');

    if (expiredReservations.length > 0) {
      console.log(`[Reservation Cleanup] Found ${expiredReservations.length} expired reservation(s)`);
    }

    for (const reg of expiredReservations) {
      // Atomically claim expiry so parallel workers never double-release seats
      const expiredReg = await Registration.findOneAndUpdate(
        { _id: reg._id, bookingStatus: 'reserved' },
        { $set: { bookingStatus: 'expired' } },
        { new: true }
      );
      if (!expiredReg) continue;
      cleanedCount++;

      // Mark any open Razorpay payment order as expired/failed
      await Payment.updateMany(
        { registrationId: expiredReg._id, paymentStatus: 'created' },
        { $set: { paymentStatus: 'failed' } }
      );

      const eventId = reg.eventId?._id || reg.eventId;
      const eventTitle = reg.eventId?.title || 'Gatherly Event';

      // Notify user that their reservation expired
      await Notification.create({
        userId: expiredReg.userId,
        title: 'Reservation Expired',
        message: `Your reserved ticket for "${eventTitle}" has expired due to ${ttlMinutes}-minute checkout timeout.`,
        type: 'reservation_expired',
      });

      emitToRoom(`user_${expiredReg.userId}`, 'reservation_expired', {
        registrationId: expiredReg._id,
        eventId,
      });

      // Decrement event bookedCount safely & auto-promote next FIFO waitlisted attendee
      const promoted = await releaseSeatAndPromoteWaitlist(eventId, { eventTitle });
      if (promoted) {
        promotedCount++;
      }
    }

    // 2. Scan expired un-claimed waitlist offers ('offered' past TTL) and cascade to next user
    const expiredOffers = await Waitlist.find({
      status: 'offered',
      offeredAt: { $lt: expiryCutoff },
    }).populate('eventId', 'title');

    for (const offer of expiredOffers) {
      const updatedOffer = await Waitlist.findOneAndUpdate(
        { _id: offer._id, status: 'offered' },
        { $set: { status: 'expired' } },
        { new: true }
      );
      if (!updatedOffer) continue;
      expiredOffersCount++;

      const eventId = offer.eventId?._id || offer.eventId;
      const eventTitle = offer.eventId?.title || 'Gatherly Event';

      await Notification.create({
        userId: updatedOffer.userId,
        title: 'Waitlist Offer Expired',
        message: `Your priority seat offer for "${eventTitle}" expired after ${ttlMinutes} minutes.`,
        type: 'reservation_expired',
      });

      emitToRoom(`user_${updatedOffer.userId}`, 'notification', {
        title: 'Waitlist Offer Expired',
        eventId,
        waitlistId: updatedOffer._id,
      });

      const promotedNext = await promoteNextWaitlistUser(eventId, eventTitle);
      if (promotedNext) {
        promotedCount++;
      }
    }

    return { cleanedCount, expiredOffersCount, promotedCount };
  } catch (error) {
    console.error('[Reservation Cleanup] Execution error:', error.message);
    return { error: error.message };
  }
};

/**
 * Start the Scheduled Background Cleanup Job
 */
export const startReservationCleanupJob = ({ intervalMs = 60000, ttlMinutes = DEFAULT_TTL_MINUTES } = {}) => {
  if (timer) {
    clearInterval(timer);
  }

  console.log(`[Reservation Cleanup] Background job scheduled (interval: ${intervalMs / 1000}s, TTL: ${ttlMinutes}m)`);
  
  // Run an immediate scan on launch
  runReservationCleanup(ttlMinutes);

  timer = setInterval(() => {
    runReservationCleanup(ttlMinutes);
  }, intervalMs);

  return timer;
};

/**
 * Stop the background cleanup job
 */
export const stopReservationCleanupJob = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
    console.log('[Reservation Cleanup] Background job stopped.');
  }
};

export default {
  runReservationCleanup,
  startReservationCleanupJob,
  stopReservationCleanupJob,
};
