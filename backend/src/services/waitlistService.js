import Event from '../models/Event.js';
import Waitlist from '../models/Waitlist.js';
import Notification from '../models/Notification.js';
import { emitToRoom } from '../config/socket.js';
import { sendWaitlistPromotionEmail } from './emailService.js';

/**
 * Atomically promotes the next FIFO waiting attendee for an event and dispatches
 * notification, WebSocket ping, and email alert with 15-minute claim TTL.
 */
export const promoteNextWaitlistUser = async (eventId, eventTitle = 'Gatherly Event') => {
  const promoted = await Waitlist.findOneAndUpdate(
    { eventId, status: 'waiting' },
    { $set: { status: 'offered', offeredAt: new Date() } },
    { sort: { position: 1 }, new: true }
  ).populate('userId');

  if (!promoted || !promoted.userId) {
    return null;
  }

  const attendeeUser = promoted.userId;
  const attendeeName = attendeeUser.name || 'Attendee';

  await Notification.create({
    userId: attendeeUser._id,
    title: 'Waitlist Alert: Seat Available!',
    message: `A ticket opened up for "${eventTitle}". You have 15 minutes to claim your spot!`,
    type: 'waitlist_promoted',
  });

  emitToRoom(`user_${attendeeUser._id}`, 'waitlist_promoted', {
    eventId,
    eventTitle,
    waitlistId: promoted._id,
    claimMinutes: 15,
  });

  if (attendeeUser.email) {
    sendWaitlistPromotionEmail({
      to: attendeeUser.email,
      attendeeName,
      eventTitle,
      claimDeadlineMinutes: 15,
      claimUrl: `${process.env.CLIENT_URL || 'http://localhost:5173'}/events/${eventId}`,
    }).catch((err) => console.warn('[WaitlistService] Promotion email warning:', err.message));
  }

  return promoted;
};

/**
 * Decrements event bookedCount safely (>= 0) and promotes the next waitlisted attendee.
 */
export const releaseSeatAndPromoteWaitlist = async (eventId, { eventTitle, session = null } = {}) => {
  if (!eventId) return null;

  await Event.findOneAndUpdate(
    { _id: eventId, bookedCount: { $gt: 0 } },
    { $inc: { bookedCount: -1 } },
    { ...(session ? { session } : {}) }
  );

  let resolvedTitle = eventTitle;
  if (!resolvedTitle) {
    const ev = await Event.findById(eventId).select('title');
    resolvedTitle = ev?.title || 'Gatherly Event';
  }

  return promoteNextWaitlistUser(eventId, resolvedTitle);
};

export default {
  promoteNextWaitlistUser,
  releaseSeatAndPromoteWaitlist,
};
