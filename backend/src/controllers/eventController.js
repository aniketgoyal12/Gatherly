import bcrypt from 'bcrypt';
import Event from '../models/Event.js';
import Registration from '../models/Registration.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import Venue from '../models/Venue.js';
import User from '../models/User.js';
import EventStaff from '../models/EventStaff.js';
import Tender from '../models/Tender.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { emitToRoom } from '../config/socket.js';
import { uploadBufferToCloudinary, deleteFromCloudinary } from '../config/cloudinary.js';

const CATEGORY_ALIASES = {
  tech: '^(tech|technology)$',
  technology: '^(tech|technology)$',
  music: '^(music|music\\s*&\\s*arts|arts)$',
  'music & arts': '^(music|music\\s*&\\s*arts|arts)$',
  workshop: '^(workshop|workshops)$',
  workshops: '^(workshop|workshops)$',
};

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildCategoryRegex = (category) => {
  const key = String(category).trim().toLowerCase();
  if (CATEGORY_ALIASES[key]) {
    return new RegExp(CATEGORY_ALIASES[key], 'i');
  }
  return new RegExp(escapeRegex(category.trim()), 'i');
};

const haversineDistanceKm = (lat1, lng1, lat2, lng2) => {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
};

/**
 * Public Discovery: Search & Filter Events (Workflow 5 + Location Near Me)
 */
export const getEvents = asyncHandler(async (req, res) => {
  const {
    search,
    q,
    category,
    startDate,
    endDate,
    lat,
    lng,
    radiusKm,
    city,
    status = 'published',
    page = 1,
    limit = 10,
  } = req.query;
  const searchTerm = search || q;

  const query = {};

  // For public users (including vendors browsing catalog), default strictly to published events
  const isPrivilegedReader = req.user?.role === 'super_admin' || req.user?.role === 'organizer';
  if (!isPrivilegedReader) {
    query.status = 'published';
  } else if (status) {
    query.status = status;
  }

  if (req.user?.role === 'organizer' && req.query.scope === 'mine') {
    query.organizerId = req.user._id;
  }

  // Prevent non-ticketing tender events from leaking into public discovery feeds
  if (query.status === 'published') {
    query.$and = query.$and || [];
    query.$and.push({
      $or: [
        { executionMode: { $ne: 'tender' } },
        { publicTicketingAfterAward: true },
      ],
    });
  }

  if (category && category !== 'All') {
    query.category = { $regex: buildCategoryRegex(category) };
  }

  if (searchTerm) {
    query.$text = { $search: searchTerm };
  }

  if (startDate || endDate) {
    query.startDate = {};
    if (startDate) query.startDate.$gte = new Date(startDate);
    if (endDate) query.startDate.$lte = new Date(endDate);
  }

  const parsedLat = parseFloat(lat);
  const parsedLng = parseFloat(lng);
  const hasCoords =
    lat !== undefined &&
    lng !== undefined &&
    lat !== '' &&
    lng !== '' &&
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng);

  const parsedRadiusKm =
    radiusKm && !['all', 'any'].includes(String(radiusKm).toLowerCase())
      ? parseFloat(radiusKm)
      : null;

  // 1. Optional City Filter
  let venueIdFilter = null;
  let cityRegexFilter = null;
  if (city && String(city).trim() && String(city).trim().toLowerCase() !== 'all') {
    cityRegexFilter = new RegExp(escapeRegex(String(city).trim()), 'i');
    const cityVenues = await Venue.find({
      $or: [{ city: cityRegexFilter }, { address: cityRegexFilter }],
    }).select('_id');
    venueIdFilter = cityVenues.map((v) => v._id);
  }

  // 2. Geospatial Nearby Venue Filter & Distance Mapping
  const venueDistanceMap = new Map();
  if (hasCoords) {
    const maxRadiusKm = parsedRadiusKm && parsedRadiusKm > 0 ? parsedRadiusKm : null;
    let candidateVenues = [];

    try {
      const geoQuery = {
        ...(venueIdFilter ? { _id: { $in: venueIdFilter } } : {}),
        coordinates: {
          $nearSphere: {
            $geometry: { type: 'Point', coordinates: [parsedLng, parsedLat] },
            ...(maxRadiusKm ? { $maxDistance: maxRadiusKm * 1000 } : {}),
          },
        },
      };
      candidateVenues = await Venue.find(geoQuery).select('_id coordinates');
    } catch {
      // Fallback to in-memory Haversine if 2dsphere index is still building
      const allVenues = await Venue.find(
        venueIdFilter ? { _id: { $in: venueIdFilter } } : {}
      ).select('_id coordinates');
      candidateVenues = allVenues.filter((v) => {
        const coords = v.coordinates?.coordinates;
        if (!Array.isArray(coords) || coords.length !== 2) return false;
        const d = haversineDistanceKm(parsedLat, parsedLng, coords[1], coords[0]);
        return !maxRadiusKm || d <= maxRadiusKm;
      });
    }

    const nearbyVenueIds = [];
    for (const v of candidateVenues) {
      const coords = v.coordinates?.coordinates;
      if (Array.isArray(coords) && coords.length === 2) {
        const dist = haversineDistanceKm(parsedLat, parsedLng, coords[1], coords[0]);
        venueDistanceMap.set(v._id.toString(), dist);
        nearbyVenueIds.push(v._id);
      }
    }

    if (maxRadiusKm) {
      venueIdFilter = nearbyVenueIds;
    }
  }

  if (hasCoords && venueIdFilter !== null) {
    query.venueId = { $in: venueIdFilter };
  } else if (cityRegexFilter) {
    query.$and = query.$and || [];
    query.$and.push({
      $or: [
        { venueId: { $in: venueIdFilter || [] } },
        { city: cityRegexFilter },
      ],
    });
  }

  const pageNum = Math.max(1, parseInt(page) || 1);
  const limitNum = Math.max(1, parseInt(limit) || 10);
  const skip = (pageNum - 1) * limitNum;

  let events = [];
  let total = 0;

  if (hasCoords) {
    // Sort by closest venue distance when user coordinates are active
    const allMatched = await Event.find(query)
      .populate('venueId', 'name address city coordinates capacity facilities')
      .populate('organizerId', 'name email')
      .sort({ startDate: 1 });

    const enriched = allMatched.map((ev) => {
      const obj = ev.toObject();
      const vIdStr = obj.venueId?._id?.toString();
      let dist = vIdStr ? venueDistanceMap.get(vIdStr) ?? null : null;
      if (dist === null && Array.isArray(obj.venueId?.coordinates?.coordinates)) {
        const [vLng, vLat] = obj.venueId.coordinates.coordinates;
        dist = haversineDistanceKm(parsedLat, parsedLng, vLat, vLng);
      }
      obj.distanceKm = dist;
      return obj;
    });

    enriched.sort((a, b) => {
      if (a.distanceKm === null && b.distanceKm === null) return 0;
      if (a.distanceKm === null) return 1;
      if (b.distanceKm === null) return -1;
      return a.distanceKm - b.distanceKm;
    });

    total = enriched.length;
    events = enriched.slice(skip, skip + limitNum);
  } else {
    total = await Event.countDocuments(query);
    events = await Event.find(query)
      .populate('venueId', 'name address city coordinates capacity facilities')
      .populate('organizerId', 'name email')
      .sort({ startDate: 1 })
      .skip(skip)
      .limit(limitNum);
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        events,
        pagination: {
          total,
          page: pageNum,
          pages: Math.ceil(total / limitNum),
        },
        locationFilter: {
          active: hasCoords || Boolean(city && city !== 'All'),
          lat: hasCoords ? parsedLat : null,
          lng: hasCoords ? parsedLng : null,
          radiusKm: parsedRadiusKm,
          city: city || null,
        },
      },
      'Events fetched successfully'
    )
  );
});

/**
 * Get Single Event Details (Workflow 5)
 */
export const getEventById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const event = await Event.findById(id)
    .populate('venueId')
    .populate('organizerId', 'name email');

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  // Keep unpublished tender-mode events restricted to host, admin, or assigned vendors
  if (event.executionMode === 'tender' && event.status !== 'published') {
    const reqUserId = req.user?._id?.toString();
    const isHost = reqUserId && event.organizerId?._id?.toString() === reqUserId;
    const isAdmin = req.user?.role === 'super_admin';
    const isAssignedVendor =
      reqUserId && event.assignedVendors?.some((v) => v.userId?.toString() === reqUserId);

    if (!isHost && !isAdmin && !isAssignedVendor) {
      throw new ApiError(403, 'This tender event is not published for public ticket viewing.');
    }
  }

  return res.status(200).json(new ApiResponse(200, { event }, 'Event details fetched'));
});

/**
 * Create Event (Saved as Draft) (Workflow 6)
 */
export const createEvent = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    category,
    venueId,
    startDate,
    endDate,
    capacity,
    ticketPrice,
    bannerUrl,
    executionMode,
    publicTicketingAfterAward,
    city,
    eventFormat,
    venueStatus,
  } = req.body;

  let resolvedCity = city || '';

  // Validate venue exists if provided
  if (venueId) {
    const venue = await Venue.findById(venueId);
    if (!venue) {
      throw new ApiError(404, 'Specified venue does not exist');
    }
    if (capacity > venue.capacity) {
      throw new ApiError(400, `Event capacity (${capacity}) cannot exceed venue maximum capacity (${venue.capacity})`);
    }
    if (!resolvedCity && venue.city) {
      resolvedCity = venue.city;
    }
  }

  const event = await Event.create({
    title,
    description,
    category,
    organizerId: req.user._id,
    venueId: venueId || null,
    startDate: new Date(startDate),
    endDate: new Date(endDate),
    capacity,
    executionMode: executionMode || 'self_managed',
    publicTicketingAfterAward:
      publicTicketingAfterAward !== undefined ? publicTicketingAfterAward : true,
    city: resolvedCity,
    eventFormat: eventFormat || 'indoor',
    venueStatus: venueStatus || 'host_has_venue',
    ticketPrice: ticketPrice || 0,
    bannerUrl: bannerUrl || null,
    status: 'draft',
  });

  return res.status(201).json(new ApiResponse(201, { event }, 'Event created successfully as draft'));
});

/**
 * Edit Event Details (Workflow 6)
 * Only events in 'draft' or 'rejected' status can be modified by organizers.
 */
export const updateEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  // Ownership verification
  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not have permission to edit this event');
  }

  // State guard: Organizers cannot modify published or completed events directly
  if (!['draft', 'rejected'].includes(event.status)) {
    throw new ApiError(
      400,
      `Cannot edit event with status '${event.status}'. Only draft or rejected events can be edited.`
    );
  }

  Object.assign(event, req.body);
  await event.save();

  return res.status(200).json(new ApiResponse(200, { event }, 'Event updated successfully'));
});

/**
 * Submit Event for Approval (Workflow 6)
 */
export const submitForApproval = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Only the event organizer can submit this event for approval');
  }

  if (event.status !== 'draft' && event.status !== 'rejected') {
    throw new ApiError(400, `Cannot submit event with status '${event.status}' for approval`);
  }

  // Tender events require an awarded tender and publicTicketingAfterAward=true before public launch
  if (event.executionMode === 'tender') {
    if (!event.publicTicketingAfterAward) {
      throw new ApiError(
        400,
        'Private tender events are configured without public ticketing and cannot be submitted to the public catalog.'
      );
    }

    const tender = await Tender.findOne({ eventId: event._id });
    if (!tender || !['partially_awarded', 'awarded', 'in_execution', 'completed'].includes(tender.status)) {
      throw new ApiError(
        400,
        'Award your event tender to an organisation before submitting it for public ticketing approval.'
      );
    }
  }

  event.status = 'pending_approval';
  event.rejectionReason = null;
  await event.save();

  return res.status(200).json(
    new ApiResponse(200, { event }, 'Event submitted for Super Admin approval')
  );
});

/**
 * Super Admin Review: Approve or Reject Event (Workflow 6)
 */
export const reviewEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, rejectionReason } = req.body;

  const event = await Event.findById(id);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (action === 'approve') {
    event.status = 'published';
    event.approvedBy = req.user._id;
    event.rejectionReason = null;
    await event.save();

    // Notify organizer
    await Notification.create({
      userId: event.organizerId,
      title: 'Event Approved!',
      message: `Your event "${event.title}" has been approved and is now published.`,
      type: 'event_update',
    });

    emitToRoom(`user_${event.organizerId}`, 'notification', {
      title: 'Event Approved',
      eventId: event._id,
    });

    return res.status(200).json(new ApiResponse(200, { event }, 'Event approved and published'));
  } else if (action === 'reject') {
    if (!rejectionReason) {
      throw new ApiError(400, 'Rejection reason is required when rejecting an event');
    }

    event.status = 'rejected';
    event.rejectionReason = rejectionReason;
    await event.save();

    // Notify organizer with rejection reason
    await Notification.create({
      userId: event.organizerId,
      title: 'Event Needs Revision',
      message: `Your event "${event.title}" was rejected. Reason: ${rejectionReason}`,
      type: 'event_update',
    });

    emitToRoom(`user_${event.organizerId}`, 'notification', {
      title: 'Event Rejected',
      reason: rejectionReason,
      eventId: event._id,
    });

    return res.status(200).json(new ApiResponse(200, { event }, 'Event rejected with reason'));
  }

  throw new ApiError(400, "Invalid review action. Use 'approve' or 'reject'.");
});

/**
 * Organizer Cancels Event (Workflow 4 & 6)
 */
export const cancelEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this event');
  }

  event.status = 'cancelled';
  await event.save();

  // Find all active registrations to notify attendees
  const registrations = await Registration.find({
    eventId: event._id,
    bookingStatus: { $in: ['confirmed', 'reserved'] },
  });

  for (const reg of registrations) {
    await Notification.create({
      userId: reg.userId,
      title: 'Event Cancelled',
      message: `Notice: The event "${event.title}" has been cancelled. Refunds will be processed automatically.`,
      type: 'event_update',
    });

    // Mark associated payments as refund_pending
    await Payment.updateMany(
      { registrationId: reg._id, paymentStatus: 'paid' },
      { $set: { paymentStatus: 'refund_pending' } }
    );
  }

  emitToRoom(`event_${event._id}`, 'event_cancelled', {
    eventId: event._id,
    message: 'Event has been cancelled by the organizer.',
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      { event, affectedAttendees: registrations.length },
      'Event cancelled and attendees notified. Bulk refunds scheduled.'
    )
  );
});

/**
 * Mark Event as Completed (Workflow 6 & 7)
 */
export const completeEvent = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const event = await Event.findById(id);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this event');
  }

  event.status = 'completed';
  await event.save();

  const registrations = await Registration.find({ eventId: event._id, bookingStatus: 'confirmed' });
  for (const reg of registrations) {
    await Notification.create({
      userId: reg.userId,
      title: 'How was the event?',
      message: `Please share your feedback and review for "${event.title}".`,
      type: 'event_update',
    });
  }

  return res.status(200).json(new ApiResponse(200, { event }, 'Event marked as completed. Feedback requests dispatched.'));
});

/**
 * Upload or Replace Event Banner Image
 */
export const uploadEventBanner = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const event = await Event.findById(id);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not have permission to update this event banner');
  }

  if (!req.file) {
    throw new ApiError(400, "No image file provided. Upload an image using multipart field 'banner'.");
  }

  const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
    folder: 'gatherly/events',
    originalName: req.file.originalname,
  });

  if (event.bannerPublicId) {
    await deleteFromCloudinary(event.bannerPublicId).catch(() => {});
  }

  event.bannerUrl = uploaded.url;
  event.bannerPublicId = uploaded.publicId;
  await event.save();

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        event,
        upload: {
          bannerUrl: uploaded.url,
          publicId: uploaded.publicId,
          storage: uploaded.storage,
        },
      },
      'Event banner uploaded successfully'
    )
  );
});

/**
 * Get Staff Assigned to Event (/api/v1/events/:eventId/staff)
 */
export const getEventStaff = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.params.id;
  const event = await Event.findById(eventId);

  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this event');
  }

  const staffAssignments = await EventStaff.find({ eventId }).populate(
    'userId',
    'name email role phone accountStatus'
  );

  return res.status(200).json(
    new ApiResponse(200, { staff: staffAssignments }, 'Event staff assignments retrieved')
  );
});

/**
 * Assign Staff to Event (/api/v1/events/:eventId/staff)
 * If staff user does not exist, auto-create staff account with temporary password.
 */
export const assignStaffToEvent = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.params.id;
  const { email, gate } = req.body;

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this event');
  }

  let staffUser = await User.findOne({ email: email.toLowerCase() });
  let temporaryPassword = null;

  if (!staffUser) {
    // Generate temporary password
    temporaryPassword = `Staff@${Math.floor(100000 + Math.random() * 900000)}`;
    const salt = await bcrypt.genSalt(12);
    const passwordHash = await bcrypt.hash(temporaryPassword, salt);

    staffUser = await User.create({
      name: email.split('@')[0],
      email: email.toLowerCase(),
      passwordHash,
      role: 'staff',
      accountStatus: 'active',
      mustChangePassword: true,
    });
  } else if (staffUser.role === 'attendee') {
    staffUser.role = 'staff';
    await staffUser.save();
  }

  let assignment = await EventStaff.findOne({ eventId, userId: staffUser._id });
  if (assignment) {
    if (gate !== undefined) assignment.gate = gate || null;
    await assignment.save();
  } else {
    assignment = await EventStaff.create({
      eventId,
      userId: staffUser._id,
      gate: gate || null,
    });
  }

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        assignment: {
          id: assignment._id,
          eventId,
          gate: assignment.gate,
          user: {
            id: staffUser._id,
            name: staffUser.name,
            email: staffUser.email,
            role: staffUser.role,
          },
        },
        temporaryPassword, // Provided only when a brand-new staff user is provisioned
      },
      'Staff member assigned to event successfully'
    )
  );
});

/**
 * Remove Staff Assignment (/api/v1/events/:eventId/staff/:staffId)
 */
export const removeStaffFromEvent = asyncHandler(async (req, res) => {
  const eventId = req.params.eventId || req.params.id;
  const { staffId } = req.params;

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You do not own this event');
  }

  // Find assignment by assignment ID or userId
  const deleted = await EventStaff.findOneAndDelete({
    eventId,
    $or: [{ _id: staffId }, { userId: staffId }],
  });

  if (!deleted) {
    throw new ApiError(404, 'Staff assignment record not found for this event');
  }

  return res.status(200).json(
    new ApiResponse(200, null, 'Staff member removed from event shift successfully')
  );
});

export default {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  submitForApproval,
  reviewEvent,
  cancelEvent,
  completeEvent,
  uploadEventBanner,
  getEventStaff,
  assignStaffToEvent,
  removeStaffFromEvent,
};
