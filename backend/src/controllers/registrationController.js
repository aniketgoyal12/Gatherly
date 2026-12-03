import Event from '../models/Event.js';
import Registration from '../models/Registration.js';
import Ticket from '../models/Ticket.js';
import Payment from '../models/Payment.js';
import Waitlist from '../models/Waitlist.js';
import Notification from '../models/Notification.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { createSignedTicketToken, hashToken } from '../utils/hashQr.js';
import { createOrder } from '../config/razorpay.js';
import { enqueueTicketEmail } from '../jobs/ticketEmailQueue.js';
import { runInTransaction } from '../utils/transactionHelper.js';
import { executeRegistrationCancellationAndRefund } from '../services/refundHelper.js';

/**
 * Register / Reserve Ticket (Workflow 5 & 8)
 */
export const registerForEvent = asyncHandler(async (req, res) => {
  const { eventId, ticketType = 'standard' } = req.body;
  const userId = req.user._id;

  // 1. Check if event exists
  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  // 2. Check if event is published
  if (event.status !== 'published') {
    throw new ApiError(400, `Event is unavailable for registration (Status: ${event.status})`);
  }

  // 3. Check duplicate active booking for this user
  const existingReg = await Registration.findOne({
    eventId,
    userId,
    bookingStatus: { $in: ['confirmed', 'reserved'] },
  });

  if (existingReg) {
    throw new ApiError(
      409,
      'You already have an active registration or reservation for this event.',
      [{ registrationId: existingReg._id, status: existingReg.bookingStatus }]
    );
  }

  // 4. Reconcile legacy/seeded bookedCount once if uninitialized, then atomically claim 1 seat
  if (!event.bookedCount) {
    const actualActiveCount = await Registration.countDocuments({
      eventId,
      bookingStatus: { $in: ['confirmed', 'reserved'] },
    });
    if (actualActiveCount > 0) {
      await Event.updateOne(
        { _id: eventId, bookedCount: 0 },
        { $set: { bookedCount: actualActiveCount } }
      );
    }
  }

  const claimedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      $expr: { $lt: ['$bookedCount', '$capacity'] },
    },
    { $inc: { bookedCount: 1 } },
    { new: true }
  );

  if (!claimedEvent) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          capacityAvailable: false,
          canJoinWaitlist: true,
          eventId: event._id,
          message: 'Event is fully booked. You may join the waitlist.',
        },
        'Capacity full. Waitlist available.'
      )
    );
  }

  let createdPaidRegistrationId = null;

  try {
    // 5. Handle Free Event (Price === 0) inside transaction
    if (!event.ticketPrice || event.ticketPrice === 0 || ticketType === 'free') {
      const freeTx = await runInTransaction(async (session) => {
        const sessionOpt = session ? { session } : {};

        const registration = new Registration({
          userId,
          eventId,
          ticketType,
          bookingStatus: 'confirmed',
        });
        await registration.save(sessionOpt);

        const ticket = new Ticket({
          registrationId: registration._id,
          ticketStatus: 'valid',
        });
        const signedToken = createSignedTicketToken(ticket._id, registration._id, userId);
        ticket.tokenHash = hashToken(signedToken);
        await ticket.save(sessionOpt);

        await Waitlist.findOneAndUpdate(
          { eventId, userId, status: 'offered' },
          { $set: { status: 'claimed' } },
          sessionOpt
        );

        const notif = new Notification({
          userId,
          title: 'Ticket Confirmed!',
          message: `You are confirmed for "${event.title}". Access your QR ticket in My Tickets.`,
          type: 'ticket_confirmed',
        });
        await notif.save(sessionOpt);

        return { registration, ticket, signedToken };
      });

      const { registration, ticket, signedToken } = freeTx;

      if (req.user?.email) {
        enqueueTicketEmail({
          to: req.user.email,
          attendeeName: req.user.name,
          eventTitle: event.title,
          eventDate: event.startDate,
          ticketId: ticket._id,
          ticketType,
          rawQrToken: signedToken,
        });
      }

      return res.status(201).json(
        new ApiResponse(
          201,
          {
            registration,
            ticket: {
              id: ticket._id,
              ticketStatus: ticket.ticketStatus,
              rawQrToken: signedToken,
            },
          },
          'Free ticket confirmed successfully'
        )
      );
    }

    // 6. Handle Paid Event -> Reserve seat & create Razorpay Payment Order
    const registration = await Registration.create({
      userId,
      eventId,
      ticketType,
      bookingStatus: 'reserved',
    });
    createdPaidRegistrationId = registration._id;

    await Waitlist.findOneAndUpdate(
      { eventId, userId, status: 'offered' },
      { $set: { status: 'claimed' } }
    );

    const rzpOrder = await createOrder({
      amount: event.ticketPrice,
      currency: 'INR',
      receipt: `reg_${registration._id}`,
    });

    await Payment.create({
      registrationId: registration._id,
      amount: event.ticketPrice,
      currency: 'INR',
      gatewayOrderId: rzpOrder.id,
      paymentStatus: 'created',
    });

    return res.status(201).json(
      new ApiResponse(
        201,
        {
          registrationId: registration._id,
          orderId: rzpOrder.id,
          amount: event.ticketPrice,
          currency: 'INR',
          keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
          expiresInMinutes: 10,
        },
        'Ticket temporarily reserved. Proceed to Razorpay checkout.'
      )
    );
  } catch (err) {
    if (createdPaidRegistrationId) {
      await Registration.deleteOne({ _id: createdPaidRegistrationId }).catch(() => {});
    }
    await Event.updateOne(
      { _id: eventId, bookedCount: { $gt: 0 } },
      { $inc: { bookedCount: -1 } }
    ).catch(() => {});

    if (err?.code === 11000) {
      throw new ApiError(409, 'You already have an active registration or reservation for this event.');
    }
    throw err;
  }
});

/**
 * Join Waitlist when Event is Full (Workflow 5)
 */
export const joinWaitlist = asyncHandler(async (req, res) => {
  const { eventId } = req.body;
  const userId = req.user._id;

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  const existingWaitlist = await Waitlist.findOne({ eventId, userId });
  if (existingWaitlist) {
    return res.status(200).json(
      new ApiResponse(
        200,
        { waitlist: existingWaitlist },
        `You are already on the waitlist at position #${existingWaitlist.position}`
      )
    );
  }

  const highestPos = await Waitlist.findOne({ eventId }).sort({ position: -1 });
  const position = highestPos ? highestPos.position + 1 : 1;

  let waitlist;
  try {
    waitlist = await Waitlist.create({
      eventId,
      userId,
      position,
      status: 'waiting',
    });
  } catch (err) {
    if (err?.code === 11000) {
      const raceWaitlist = await Waitlist.findOne({ eventId, userId });
      if (raceWaitlist) {
        return res.status(200).json(
          new ApiResponse(
            200,
            { waitlist: raceWaitlist },
            `You are already on the waitlist at position #${raceWaitlist.position}`
          )
        );
      }
    }
    throw err;
  }

  return res.status(201).json(
    new ApiResponse(
      201,
      { waitlist },
      `Successfully joined waitlist at position #${position}`
    )
  );
});

/**
 * Get Current User Registrations (/api/v1/registrations/my)
 */
export const getMyRegistrations = asyncHandler(async (req, res) => {
  const registrations = await Registration.find({ userId: req.user._id })
    .populate('eventId')
    .sort({ createdAt: -1 });

  return res.status(200).json(
    new ApiResponse(200, { registrations }, 'User registrations fetched')
  );
});

/**
 * Cancel Registration & Request Refund (/api/v1/registrations/:id/cancel)
 */
export const cancelRegistration = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const registration = await Registration.findById(id).populate('eventId');

  if (!registration) {
    throw new ApiError(404, 'Registration not found');
  }

  if (registration.userId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this registration');
  }

  const { registration: updatedRegistration, payment, refund, promotedWaitlist } =
    await executeRegistrationCancellationAndRefund({
      registration,
      reason: req.body?.reason || 'Cancelled by attendee',
      requirePaidPayment: false,
      actorUserId: req.user._id,
    });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        registration: updatedRegistration,
        payment,
        refundId: refund?.id || payment?.gatewayRefundId || null,
        waitlistPromoted: Boolean(promotedWaitlist),
      },
      'Booking cancelled successfully. Refund initiated if applicable.'
    )
  );
});

/**
 * Get Event Registrations for Organizer (/api/v1/registrations)
 */
export const getEventRegistrations = asyncHandler(async (req, res) => {
  const { eventId, status, ticketType } = req.query;
  const query = {};
  if (eventId) {
    const event = await Event.findById(eventId);
    if (!event) {
      throw new ApiError(404, 'Event not found');
    }
    if (event.organizerId.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'Forbidden: You do not own this event');
    }
    query.eventId = eventId;
  } else {
    const ownedEvents = await Event.find({ organizerId: req.user._id }).select('_id');
    query.eventId = { $in: ownedEvents.map((ev) => ev._id) };
  }
  if (status) query.bookingStatus = status;
  if (ticketType) query.ticketType = ticketType;

  const registrations = await Registration.find(query)
    .populate('userId', 'name email phone avatar')
    .populate('eventId', 'title startDate venueId ticketPrice')
    .sort({ createdAt: -1 });

  return res.status(200).json(
    new ApiResponse(200, { registrations }, 'Event registrations fetched successfully')
  );
});

export default {
  registerForEvent,
  joinWaitlist,
  getMyRegistrations,
  cancelRegistration,
  getEventRegistrations,
};
