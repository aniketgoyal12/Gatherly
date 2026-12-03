import mongoose from 'mongoose';
import Tender from '../models/Tender.js';
import TenderBid from '../models/TenderBid.js';
import TenderQuestion from '../models/TenderQuestion.js';
import Event from '../models/Event.js';
import Vendor from '../models/Vendor.js';
import Notification from '../models/Notification.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { emitToRoom } from '../config/socket.js';
import { recordAuditLog } from '../utils/auditLogger.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label} format`);
  }
};

/**
 * Formats a tender document for API responses while enforcing budget masking
 * when `showBudgetToVendors` is disabled for non-host viewers.
 */
const serializeTender = (tenderDoc, { isHost = false, isAdmin = false, bidCount = 0, unansweredQuestionsCount = 0 } = {}) => {
  const obj = typeof tenderDoc.toObject === 'function' ? tenderDoc.toObject() : { ...tenderDoc };
  const canSeeBudget = isHost || isAdmin || obj.showBudgetToVendors !== false;

  const requirements = Array.isArray(obj.requirements) ? obj.requirements : [];
  const openLotsCount = requirements.filter((r) => r.status === 'open').length;

  return {
    ...obj,
    budgetMin: canSeeBudget ? obj.budgetMin : null,
    budgetMax: canSeeBudget ? obj.budgetMax : null,
    budgetMasked: !canSeeBudget,
    requirements: requirements.map((r) => ({
      ...r,
      targetBudget: canSeeBudget ? r.targetBudget : null,
    })),
    lotsTotalCount: requirements.length,
    lotsRemainingCount: openLotsCount,
    bidCount,
    unansweredQuestionsCount,
  };
};

/**
 * Create a Tender attached to an Event (Host / Organizer only)
 * POST /api/v1/tenders
 */
export const createTender = asyncHandler(async (req, res) => {
  const {
    eventId,
    title,
    city,
    biddingType,
    budgetMin = 0,
    budgetMax,
    showBudgetToVendors = true,
    isSealedBid = false,
    bidDeadline,
    requirements,
    eligibility,
    publishImmediately = false,
  } = req.body;

  ensureValidObjectId(eventId, 'event ID');

  const event = await Event.findById(eventId);
  if (!event) {
    throw new ApiError(404, 'Event not found');
  }

  if (event.organizerId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the event host can create a tender for this event');
  }

  if (event.executionMode !== 'tender') {
    throw new ApiError(
      400,
      "Set event executionMode to 'tender' before attaching a tender requirement brief"
    );
  }

  const existingTender = await Tender.findOne({ eventId: event._id });
  if (existingTender) {
    throw new ApiError(409, 'A tender already exists for this event');
  }

  const deadlineDate = new Date(bidDeadline);
  if (deadlineDate <= new Date()) {
    throw new ApiError(400, 'Bid submission deadline must be in the future');
  }
  if (event.startDate && deadlineDate > new Date(event.startDate)) {
    throw new ApiError(400, 'Bid submission deadline cannot be later than the event start date');
  }

  const normalizedRequirements = requirements.map((reqItem) => ({
    ...reqItem,
    status: 'open',
    awardedBidId: null,
  }));

  if (!event.city && city) {
    event.city = city.trim();
    await event.save();
  }

  const tender = await Tender.create({
    eventId: event._id,
    hostId: req.user._id,
    title: title?.trim() || event.title,
    city: city.trim(),
    biddingType: biddingType || 'turnkey',
    budgetMin,
    budgetMax,
    showBudgetToVendors,
    isSealedBid,
    bidDeadline: deadlineDate,
    requirements: normalizedRequirements,
    eligibility: eligibility || { minYearsExperience: 0, gstRequired: false },
    status: publishImmediately ? 'open' : 'draft',
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      { tender: serializeTender(tender, { isHost: true }) },
      publishImmediately ? 'Tender created and published for vendor offers' : 'Tender created as draft'
    )
  );
});

/**
 * Update a Tender (Host / Organizer only)
 * PUT /api/v1/tenders/:id
 */
export const updateTender = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can modify this tender');
  }

  if (!['draft', 'open'].includes(tender.status)) {
    throw new ApiError(400, `Cannot edit tender while status is '${tender.status}'`);
  }

  const activeBidCount = await TenderBid.countDocuments({
    tenderId: tender._id,
    status: { $ne: 'withdrawn' },
  });

  if (activeBidCount > 0) {
    // Freeze scope, biddingType, and requirement rows once vendors have already bid
    const lockedFields = ['requirements', 'biddingType', 'city', 'budgetMin', 'budgetMax', 'isSealedBid'];
    const attemptedLocked = lockedFields.filter((f) => req.body[f] !== undefined);
    if (attemptedLocked.length > 0) {
      throw new ApiError(
        400,
        `Cannot modify ${attemptedLocked.join(', ')} after vendors have submitted bids. You may still extend the bid deadline or toggle budget visibility.`
      );
    }

    if (req.body.bidDeadline) {
      const nextDeadline = new Date(req.body.bidDeadline);
      if (nextDeadline < new Date(tender.bidDeadline)) {
        throw new ApiError(400, 'Cannot shorten bid deadline after bids have been submitted');
      }
      const event = await Event.findById(tender.eventId).select('startDate');
      if (event?.startDate && nextDeadline > new Date(event.startDate)) {
        throw new ApiError(400, 'Bid deadline cannot exceed the event start date');
      }
      tender.bidDeadline = nextDeadline;
    }

    if (req.body.title !== undefined) tender.title = req.body.title;
    if (req.body.showBudgetToVendors !== undefined) {
      tender.showBudgetToVendors = req.body.showBudgetToVendors;
    }
    if (req.body.eligibility !== undefined) tender.eligibility = req.body.eligibility;
  } else {
    const nextMin = req.body.budgetMin !== undefined ? req.body.budgetMin : tender.budgetMin;
    const nextMax = req.body.budgetMax !== undefined ? req.body.budgetMax : tender.budgetMax;
    if (nextMax < nextMin) {
      throw new ApiError(400, 'Maximum budget must be greater than or equal to minimum budget');
    }

    if (req.body.bidDeadline) {
      const nextDeadline = new Date(req.body.bidDeadline);
      const event = await Event.findById(tender.eventId).select('startDate');
      if (nextDeadline <= new Date()) {
        throw new ApiError(400, 'Bid deadline must be in the future');
      }
      if (event?.startDate && nextDeadline > new Date(event.startDate)) {
        throw new ApiError(400, 'Bid deadline cannot exceed the event start date');
      }
      tender.bidDeadline = nextDeadline;
    }

    const updatable = ['title', 'city', 'biddingType', 'budgetMin', 'budgetMax', 'showBudgetToVendors', 'isSealedBid', 'eligibility'];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        tender[field] = req.body[field];
      }
    }

    if (req.body.requirements) {
      tender.requirements = req.body.requirements.map((reqItem) => ({
        ...reqItem,
        status: 'open',
        awardedBidId: null,
      }));
    }
  }

  await tender.save();

  return res.status(200).json(
    new ApiResponse(
      200,
      { tender: serializeTender(tender, { isHost: true, bidCount: activeBidCount }) },
      'Tender updated successfully'
    )
  );
});

/**
 * Publish a draft Tender so vendors can bid
 * PATCH /api/v1/tenders/:id/publish
 */
export const publishTender = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the host can publish this tender');
  }

  if (tender.status !== 'draft') {
    throw new ApiError(400, `Cannot publish tender with status '${tender.status}'`);
  }

  if (!tender.requirements?.length) {
    throw new ApiError(400, 'Add at least one requirement package before publishing');
  }

  if (new Date(tender.bidDeadline) <= new Date()) {
    throw new ApiError(400, 'Update bid deadline to a future date before publishing');
  }

  tender.status = 'open';
  await tender.save();

  await recordAuditLog({
    userId: req.user._id,
    action: 'TENDER_PUBLISHED',
    entityType: 'Tender',
    entityId: tender._id,
  });

  return res.status(200).json(
    new ApiResponse(200, { tender: serializeTender(tender, { isHost: true }) }, 'Tender published to marketplace')
  );
});

/**
 * Close bidding and reveal sealed offers for host evaluation
 * PATCH /api/v1/tenders/:id/close
 */
export const closeBidding = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the host can close bidding');
  }

  if (!['open', 'partially_awarded'].includes(tender.status)) {
    throw new ApiError(400, `Cannot close bidding when tender status is '${tender.status}'`);
  }

  tender.status = 'under_review';
  tender.closedAt = new Date();
  await tender.save();

  return res.status(200).json(
    new ApiResponse(
      200,
      { tender: serializeTender(tender, { isHost: true }) },
      'Bidding closed; tender moved to evaluation review'
    )
  );
});

/**
 * Cancel an un-awarded Tender and notify active bidders
 * PATCH /api/v1/tenders/:id/cancel
 */
export const cancelTender = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the host can cancel this tender');
  }

  if (['awarded', 'in_execution', 'completed', 'cancelled'].includes(tender.status)) {
    throw new ApiError(400, `Cannot cancel tender with status '${tender.status}'`);
  }

  tender.status = 'cancelled';
  await tender.save();

  await recordAuditLog({
    userId: req.user._id,
    action: 'TENDER_CANCELLED',
    entityType: 'Tender',
    entityId: tender._id,
  });

  const activeBids = await TenderBid.find({
    tenderId: tender._id,
    status: { $in: ['submitted', 'shortlisted', 'counter_offered'] },
  });

  if (activeBids.length > 0) {
    await TenderBid.updateMany(
      { _id: { $in: activeBids.map((b) => b._id) } },
      { $set: { status: 'rejected' } }
    );

    await Promise.all(
      activeBids.map(async (bid) => {
        await Notification.create({
          userId: bid.vendorUserId,
          title: 'Tender Cancelled by Host',
          message: `The tender "${tender.title}" in ${tender.city} has been cancelled by the event host.`,
          type: 'bid_rejected',
        });
        emitToRoom(`user_${bid.vendorUserId}`, 'notification', {
          title: 'Tender Cancelled',
          tenderId: tender._id,
        });
      })
    );
  }

  return res.status(200).json(
    new ApiResponse(200, { tender: serializeTender(tender, { isHost: true }) }, 'Tender cancelled')
  );
});

/**
 * Fetch tenders owned by the authenticated Host
 * GET /api/v1/tenders/my
 */
export const getHostTenders = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const query = { hostId: req.user._id };
  if (status && status !== 'all') {
    query.status = status;
  }

  const tenders = await Tender.find(query)
    .populate(
      'eventId',
      'title category startDate endDate capacity bannerUrl status venueStatus publicTicketingAfterAward venueId'
    )
    .sort({ createdAt: -1 });

  const tenderIds = tenders.map((t) => t._id);

  const [bidCounts, questionCounts] = await Promise.all([
    TenderBid.aggregate([
      { $match: { tenderId: { $in: tenderIds }, status: { $ne: 'withdrawn' } } },
      { $group: { _id: '$tenderId', count: { $sum: 1 } } },
    ]),
    TenderQuestion.aggregate([
      { $match: { tenderId: { $in: tenderIds }, answer: null } },
      { $group: { _id: '$tenderId', count: { $sum: 1 } } },
    ]),
  ]);

  const bidMap = new Map(bidCounts.map((b) => [b._id.toString(), b.count]));
  const questionMap = new Map(questionCounts.map((q) => [q._id.toString(), q.count]));

  const serialized = tenders.map((t) =>
    serializeTender(t, {
      isHost: true,
      bidCount: bidMap.get(t._id.toString()) || 0,
      unansweredQuestionsCount: questionMap.get(t._id.toString()) || 0,
    })
  );

  return res.status(200).json(new ApiResponse(200, { tenders: serialized }, 'Host tenders fetched'));
});

/**
 * Discover open tenders in the B2B marketplace
 * GET /api/v1/tenders
 */
export const getOpenTenders = asyncHandler(async (req, res) => {
  const {
    city,
    serviceCategory,
    category,
    biddingType,
    minBudget,
    maxBudget,
    search,
    q,
    includeExpired,
    page = 1,
    limit = 12,
  } = req.query;

  const query = {
    status: { $in: ['open', 'partially_awarded'] },
  };

  if (includeExpired !== 'true') {
    query.bidDeadline = { $gt: new Date() };
  }

  if (city && city !== 'All' && city !== 'All Cities') {
    query.city = { $regex: new RegExp(escapeRegex(city.trim()), 'i') };
  }

  const catFilter = serviceCategory || category;
  if (catFilter && catFilter !== 'All') {
    query['requirements.serviceCategory'] = {
      $regex: new RegExp(escapeRegex(catFilter.trim()), 'i'),
    };
  }

  if (biddingType && ['turnkey', 'lot_wise'].includes(biddingType)) {
    query.biddingType = biddingType;
  }

  const parsedMin = minBudget !== undefined && minBudget !== '' ? Number(minBudget) : null;
  const parsedMax = maxBudget !== undefined && maxBudget !== '' ? Number(maxBudget) : null;
  if ((parsedMin !== null && Number.isFinite(parsedMin)) || (parsedMax !== null && Number.isFinite(parsedMax))) {
    // Prevent leaking hidden ceilings through numeric range probing
    query.showBudgetToVendors = true;
    query.budgetMax = {};
    if (parsedMin !== null && Number.isFinite(parsedMin)) query.budgetMax.$gte = parsedMin;
    if (parsedMax !== null && Number.isFinite(parsedMax)) query.budgetMax.$lte = parsedMax;
  }

  const searchTerm = search || q;
  if (searchTerm && searchTerm.trim()) {
    const rx = new RegExp(escapeRegex(searchTerm.trim()), 'i');
    query.$or = [
      { title: rx },
      { city: rx },
      { 'requirements.title': rx },
      { 'requirements.specifications': rx },
      { 'requirements.serviceCategory': rx },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  const skip = (pageNum - 1) * limitNum;

  const [total, tenders] = await Promise.all([
    Tender.countDocuments(query),
    Tender.find(query)
      .populate({
        path: 'eventId',
        select: 'title description category startDate endDate capacity bannerUrl venueStatus eventFormat venueId',
        populate: { path: 'venueId', select: 'name city capacity' },
      })
      .populate('hostId', 'name')
      .sort({ bidDeadline: 1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
  ]);

  const bidCounts = await TenderBid.aggregate([
    { $match: { tenderId: { $in: tenders.map((t) => t._id) }, status: { $ne: 'withdrawn' } } },
    { $group: { _id: '$tenderId', count: { $sum: 1 } } },
  ]);
  const bidMap = new Map(bidCounts.map((b) => [b._id.toString(), b.count]));

  const isAdmin = req.user?.role === 'super_admin';
  const reqUserId = req.user?._id?.toString();

  const serialized = tenders.map((t) =>
    serializeTender(t, {
      isHost: Boolean(reqUserId && t.hostId?._id?.toString() === reqUserId),
      isAdmin,
      bidCount: bidMap.get(t._id.toString()) || 0,
    })
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        tenders: serialized,
        pagination: {
          total,
          page: pageNum,
          pages: Math.ceil(total / limitNum),
        },
      },
      'Open tenders fetched'
    )
  );
});

/**
 * Get full Tender specifications, plus authenticated vendor's own bid if present
 * GET /api/v1/tenders/:id
 */
export const getTenderById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id)
    .populate({
      path: 'eventId',
      select: 'title description category startDate endDate capacity bannerUrl venueStatus eventFormat venueId publicTicketingAfterAward status',
      populate: { path: 'venueId', select: 'name address city capacity facilities' },
    })
    .populate('hostId', 'name');

  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  const reqUserId = req.user?._id?.toString();
  const isHost = Boolean(reqUserId && tender.hostId?._id?.toString() === reqUserId);
  const isAdmin = req.user?.role === 'super_admin';

  if (tender.status === 'draft' && !isHost && !isAdmin) {
    throw new ApiError(403, 'Draft tenders are only visible to the host');
  }

  const bidCount = await TenderBid.countDocuments({
    tenderId: tender._id,
    status: { $ne: 'withdrawn' },
  });

  let myBid = null;
  let vendorProfile = null;
  if (req.user?.role === 'vendor') {
    [myBid, vendorProfile] = await Promise.all([
      TenderBid.findOne({ tenderId: tender._id, vendorUserId: req.user._id }),
      Vendor.findOne({ userId: req.user._id }).select('companyName verificationStatus serviceCategories serviceCities'),
    ]);
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        tender: serializeTender(tender, { isHost, isAdmin, bidCount }),
        myBid,
        vendorProfileComplete: Boolean(vendorProfile),
      },
      'Tender details fetched'
    )
  );
});

/**
 * Vendor submits a clarification question on an open tender
 * POST /api/v1/tenders/:id/questions
 */
export const askQuestion = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { question, isPublic = true } = req.body;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (!['open', 'partially_awarded', 'under_review'].includes(tender.status)) {
    throw new ApiError(400, `Questions cannot be submitted when tender status is '${tender.status}'`);
  }

  const entry = await TenderQuestion.create({
    tenderId: tender._id,
    eventId: tender.eventId,
    askedBy: req.user._id,
    question: question.trim(),
    isPublic,
  });

  await Notification.create({
    userId: tender.hostId,
    title: 'New Tender Clarification Question',
    message: `An organisation asked a question about "${tender.title}": "${question.trim().slice(0, 80)}"`,
    type: 'tender_question',
  });

  emitToRoom(`user_${tender.hostId}`, 'notification', {
    title: 'New Tender Question',
    tenderId: tender._id,
    questionId: entry._id,
  });

  const populated = await TenderQuestion.findById(entry._id).populate('askedBy', 'name');
  return res.status(201).json(new ApiResponse(201, { question: populated }, 'Question submitted to host'));
});

/**
 * Host answers a vendor clarification question
 * PATCH /api/v1/tenders/:id/questions/:qId/answer
 */
export const answerQuestion = asyncHandler(async (req, res) => {
  const { id, qId } = req.params;
  const { answer, isPublic } = req.body;
  ensureValidObjectId(id, 'tender ID');
  ensureValidObjectId(qId, 'question ID');

  const [tender, questionDoc] = await Promise.all([
    Tender.findById(id),
    TenderQuestion.findById(qId),
  ]);

  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can answer questions');
  }

  if (!questionDoc || questionDoc.tenderId.toString() !== tender._id.toString()) {
    throw new ApiError(404, 'Question not found for this tender');
  }

  questionDoc.answer = answer.trim();
  questionDoc.answeredBy = req.user._id;
  questionDoc.answeredAt = new Date();
  if (typeof isPublic === 'boolean') {
    questionDoc.isPublic = isPublic;
  }
  await questionDoc.save();

  await Notification.create({
    userId: questionDoc.askedBy,
    title: 'Host Answered Your Tender Question',
    message: `Host replied on "${tender.title}": "${questionDoc.answer.slice(0, 90)}"`,
    type: 'tender_question',
  });

  emitToRoom(`user_${questionDoc.askedBy}`, 'notification', {
    title: 'Tender Question Answered',
    tenderId: tender._id,
    questionId: questionDoc._id,
  });

  const populated = await TenderQuestion.findById(questionDoc._id)
    .populate('askedBy', 'name')
    .populate('answeredBy', 'name');

  return res.status(200).json(new ApiResponse(200, { question: populated }, 'Answer published'));
});

/**
 * Fetch clarification Q&A thread for a tender
 * GET /api/v1/tenders/:id/questions
 */
export const getTenderQuestions = asyncHandler(async (req, res) => {
  const { id } = req.params;
  ensureValidObjectId(id, 'tender ID');

  const tender = await Tender.findById(id).select('hostId status');
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  const reqUserId = req.user?._id?.toString();
  const isHost = Boolean(reqUserId && tender.hostId.toString() === reqUserId);
  const isAdmin = req.user?.role === 'super_admin';

  if (tender.status === 'draft' && !isHost && !isAdmin) {
    throw new ApiError(403, 'Draft tender Q&A is restricted to the host');
  }

  const query = { tenderId: tender._id };
  if (!isHost && !isAdmin) {
    query.$or = reqUserId
      ? [{ isPublic: true }, { askedBy: req.user._id }]
      : [{ isPublic: true }];
  }

  const questions = await TenderQuestion.find(query)
    .populate('askedBy', 'name')
    .populate('answeredBy', 'name')
    .sort({ createdAt: -1 });

  return res.status(200).json(new ApiResponse(200, { questions }, 'Tender Q&A fetched'));
});

export default {
  createTender,
  updateTender,
  publishTender,
  closeBidding,
  cancelTender,
  getHostTenders,
  getOpenTenders,
  getTenderById,
  askQuestion,
  answerQuestion,
  getTenderQuestions,
};
