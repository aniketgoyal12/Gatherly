import mongoose from 'mongoose';
import Sponsor from '../models/Sponsor.js';
import Event from '../models/Event.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const getSponsorsByEvent = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID format');
  }
  const sponsors = await Sponsor.find({ eventId }).sort({ amount: -1 });
  return res.status(200).json(new ApiResponse(200, { sponsors }, 'Event sponsors fetched'));
});

export const addSponsor = asyncHandler(async (req, res) => {
  const { eventId, companyName, package: pkg, amount, deliverables } = req.body;

  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new ApiError(400, 'Invalid event ID format');
  }

  const event = await Event.findById(eventId).select('organizerId title');
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  // IDOR Guard: Only the owning organizer can attach sponsors to this event
  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the event organizer can add sponsors to this event');
  }

  const sponsor = await Sponsor.create({
    eventId,
    companyName,
    package: pkg,
    amount: amount || 0,
    deliverables: deliverables || [],
  });
  return res.status(201).json(new ApiResponse(201, { sponsor }, 'Sponsor added'));
});

const assertSponsorOwnership = async (sponsorId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(sponsorId)) {
    throw new ApiError(400, 'Invalid sponsor ID format');
  }

  const sponsor = await Sponsor.findById(sponsorId);
  if (!sponsor) {
    throw new ApiError(404, 'Sponsor not found');
  }

  const event = await Event.findById(sponsor.eventId).select('organizerId title');
  if (!event) {
    throw new ApiError(404, 'Linked event not found');
  }

  if (event.organizerId.toString() !== userId.toString()) {
    throw new ApiError(403, 'Forbidden: Only the event organizer can manage sponsors for this event');
  }

  return { sponsor, event };
};

export const updateSponsor = asyncHandler(async (req, res) => {
  const { sponsorId } = req.params;
  const { sponsor } = await assertSponsorOwnership(sponsorId, req.user._id);

  const { companyName, package: pkg, amount, deliverables } = req.body;
  if (companyName !== undefined) sponsor.companyName = companyName;
  if (pkg !== undefined) sponsor.package = pkg;
  if (amount !== undefined) sponsor.amount = amount;
  if (deliverables !== undefined) sponsor.deliverables = deliverables;

  await sponsor.save();
  return res.status(200).json(new ApiResponse(200, { sponsor }, 'Sponsor updated successfully'));
});

export const deleteSponsor = asyncHandler(async (req, res) => {
  const { sponsorId } = req.params;
  const { sponsor } = await assertSponsorOwnership(sponsorId, req.user._id);

  await sponsor.deleteOne();
  return res.status(200).json(new ApiResponse(200, { sponsorId }, 'Sponsor removed successfully'));
});

export default {
  getSponsorsByEvent,
  addSponsor,
  updateSponsor,
  deleteSponsor,
};
