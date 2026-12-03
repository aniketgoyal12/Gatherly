import mongoose from 'mongoose';
import Tender from '../models/Tender.js';
import TenderBid from '../models/TenderBid.js';
import Vendor from '../models/Vendor.js';
import VendorReview from '../models/VendorReview.js';
import Event from '../models/Event.js';
import Budget from '../models/Budget.js';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { emitToRoom } from '../config/socket.js';
import { uploadBufferToCloudinary } from '../config/cloudinary.js';
import { runInTransaction } from '../utils/transactionHelper.js';
import { recordAuditLog } from '../utils/auditLogger.js';
import { sendTenderUpdateEmail } from '../services/emailService.js';

const ensureValidObjectId = (id, label = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, `Invalid ${label} format`);
  }
};

const isSealedMaskedForHost = (tender) =>
  Boolean(
    tender.isSealedBid &&
      tender.status === 'open' &&
      new Date() < new Date(tender.bidDeadline)
  );

const ensureVendorEligibility = (vendor, tender) => {
  if (!vendor) {
    throw new ApiError(400, 'Please complete your Organisation Profile before submitting offers.');
  }

  if (tender.eligibility?.gstRequired && !vendor.gstNumber?.trim()) {
    throw new ApiError(400, 'This tender requires a GST number on your organisation profile.');
  }

  const minYears = tender.eligibility?.minYearsExperience || 0;
  if (minYears > 0 && (vendor.yearsOfExperience || 0) < minYears) {
    throw new ApiError(
      400,
      `This tender requires at least ${minYears} years of experience.`
    );
  }
};

const notifyUser = async ({ userId, title, message, type, socketEvent = 'notification', socketPayload = {} }) => {
  if (!userId) return;
  await Notification.create({ userId, title, message, type });
  emitToRoom(`user_${userId}`, socketEvent, { title, ...socketPayload });
};

/**
 * Vendor submits or revises a competitive bid on an open tender
 * POST /api/v1/tenders/:id/bids
 */
export const submitOrUpdateBid = asyncHandler(async (req, res) => {
  const { id: tenderId } = req.params;
  ensureValidObjectId(tenderId, 'tender ID');

  const {
    coveredRequirementIds,
    itemizedQuotes,
    quotedTotal,
    gstPercent = 18,
    proposedVenue,
    proposalPitch,
    exclusions = '',
    milestones,
    attachmentUrls = [],
    validUntil,
  } = req.body;

  const [tender, vendor] = await Promise.all([
    Tender.findById(tenderId),
    Vendor.findOne({ userId: req.user._id }),
  ]);

  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() === req.user._id.toString()) {
    throw new ApiError(403, 'Hosts cannot bid on their own tender');
  }

  if (!['open', 'partially_awarded'].includes(tender.status)) {
    throw new ApiError(400, `Cannot submit offer while tender status is '${tender.status}'`);
  }

  if (new Date() > new Date(tender.bidDeadline)) {
    throw new ApiError(400, 'Bid submission deadline has passed for this tender');
  }

  ensureVendorEligibility(vendor, tender);

  const event = await Event.findById(tender.eventId).select('venueStatus title');
  if (event?.venueStatus === 'vendor_to_propose' && !proposedVenue?.venueName?.trim()) {
    throw new ApiError(
      400,
      'This event requires bidding organisations to propose a venue in their offer'
    );
  }

  const reqMap = new Map(tender.requirements.map((r) => [r._id.toString(), r]));
  const uniqueCoveredIds = [...new Set(coveredRequirementIds.map((rId) => String(rId)))];

  for (const rId of uniqueCoveredIds) {
    const reqDoc = reqMap.get(rId);
    if (!reqDoc) {
      throw new ApiError(400, `Requirement package '${rId}' does not belong to this tender`);
    }
    if (reqDoc.status !== 'open') {
      throw new ApiError(400, `Requirement package '${reqDoc.title}' has already been awarded`);
    }
  }

  if (tender.biddingType === 'turnkey') {
    const missingMandatory = tender.requirements.filter(
      (r) => r.status === 'open' && r.isMandatory && !uniqueCoveredIds.includes(r._id.toString())
    );
    if (missingMandatory.length > 0) {
      throw new ApiError(
        400,
        `Turnkey tender bids must cover all mandatory requirements (missing: ${missingMandatory.map((m) => m.title).join(', ')})`
      );
    }
  }

  const coveredSet = new Set(uniqueCoveredIds);
  const filteredQuotes = [];
  const seenQuoteReq = new Set();
  for (const q of itemizedQuotes) {
    const qId = String(q.requirementId);
    if (coveredSet.has(qId) && !seenQuoteReq.has(qId)) {
      seenQuoteReq.add(qId);
      filteredQuotes.push({
        requirementId: new mongoose.Types.ObjectId(qId),
        quotedPrice: q.quotedPrice,
        vendorRemarks: q.vendorRemarks || '',
      });
    }
  }

  if (filteredQuotes.length !== uniqueCoveredIds.length) {
    throw new ApiError(400, 'Provide an itemized quote for every selected requirement package');
  }

  const normalizedCoveredObjectIds = uniqueCoveredIds.map((rId) => new mongoose.Types.ObjectId(rId));
  const validUntilDate = new Date(validUntil);

  let bid = await TenderBid.findOne({ tenderId: tender._id, vendorId: vendor._id });
  const isNew = !bid;

  if (bid) {
    if (['awarded', 'rejected'].includes(bid.status)) {
      throw new ApiError(400, `Cannot revise a bid with status '${bid.status}'`);
    }

    bid.coveredRequirementIds = normalizedCoveredObjectIds;
    bid.itemizedQuotes = filteredQuotes;
    bid.quotedTotal = quotedTotal;
    bid.gstPercent = gstPercent;
    bid.proposedVenue = proposedVenue;
    bid.proposalPitch = proposalPitch;
    bid.exclusions = exclusions;
    bid.milestones = milestones;
    bid.attachmentUrls = attachmentUrls;
    bid.validUntil = validUntilDate;
    bid.status = 'submitted';
    bid.negotiationHistory.push({
      actorRole: 'vendor',
      action: 'revise',
      proposedAmount: quotedTotal,
      note: 'Updated offer before bid deadline',
    });
    await bid.save();
  } else {
    bid = await TenderBid.create({
      tenderId: tender._id,
      eventId: tender.eventId,
      vendorId: vendor._id,
      vendorUserId: req.user._id,
      coveredRequirementIds: normalizedCoveredObjectIds,
      itemizedQuotes: filteredQuotes,
      quotedTotal,
      gstPercent,
      proposedVenue,
      proposalPitch,
      exclusions,
      milestones,
      attachmentUrls,
      validUntil: validUntilDate,
      status: 'submitted',
    });
  }

  await notifyUser({
    userId: tender.hostId,
    title: isNew ? 'New Tender Offer Received' : 'Tender Offer Revised',
    message: tender.isSealedBid
      ? `${vendor.companyName || vendor.name} submitted a sealed offer for "${tender.title}".`
      : `${vendor.companyName || vendor.name} quoted ₹${quotedTotal.toLocaleString('en-IN')} on "${tender.title}".`,
    type: 'new_bid',
    socketPayload: { tenderId: tender._id, bidId: bid._id },
  });

  return res.status(isNew ? 201 : 200).json(
    new ApiResponse(
      isNew ? 201 : 200,
      { bid },
      isNew ? 'Offer submitted successfully' : 'Offer updated successfully'
    )
  );
});

/**
 * Vendor retrieves their own bid for a specific tender
 * GET /api/v1/tenders/:id/my-bid
 */
export const getMyBidForTender = asyncHandler(async (req, res) => {
  const { id: tenderId } = req.params;
  ensureValidObjectId(tenderId, 'tender ID');

  const bid = await TenderBid.findOne({
    tenderId,
    vendorUserId: req.user._id,
  }).populate('vendorId', 'companyName name verificationStatus rating');

  return res.status(200).json(new ApiResponse(200, { bid: bid || null }, 'Vendor bid fetched'));
});

/**
 * Vendor lists all their submitted bids across tenders
 * GET /api/v1/bids/my
 */
export const getMyBids = asyncHandler(async (req, res) => {
  const { status } = req.query;
  const query = { vendorUserId: req.user._id };
  if (status && status !== 'all') {
    query.status = status;
  }

  const bids = await TenderBid.find(query)
    .populate({
      path: 'tenderId',
      select: 'title city status biddingType bidDeadline budgetMin budgetMax showBudgetToVendors requirements',
    })
    .populate('eventId', 'title category startDate endDate capacity bannerUrl venueStatus')
    .sort({ updatedAt: -1 });

  const sanitized = bids.map((b) => {
    const obj = b.toObject();
    if (obj.tenderId && obj.tenderId.showBudgetToVendors === false) {
      obj.tenderId.budgetMin = null;
      obj.tenderId.budgetMax = null;
    }
    return obj;
  });

  return res.status(200).json(new ApiResponse(200, { bids: sanitized }, 'My bids fetched'));
});

/**
 * Vendor withdraws their active offer before award
 * PATCH /api/v1/bids/:bidId/withdraw
 */
export const withdrawBid = asyncHandler(async (req, res) => {
  const { bidId } = req.params;
  ensureValidObjectId(bidId, 'bid ID');

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  if (bid.vendorUserId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: You can only withdraw your own bid');
  }

  if (['awarded', 'rejected', 'withdrawn'].includes(bid.status)) {
    throw new ApiError(400, `Cannot withdraw bid with status '${bid.status}'`);
  }

  const tender = await Tender.findById(bid.tenderId).select('status title');
  if (tender && ['awarded', 'in_execution', 'completed'].includes(tender.status)) {
    throw new ApiError(400, 'Cannot withdraw offer after contract award');
  }

  bid.status = 'withdrawn';
  await bid.save();

  return res.status(200).json(new ApiResponse(200, { bid }, 'Offer withdrawn successfully'));
});

/**
 * Host lists all active/historical bids on their tender for comparison matrix
 * GET /api/v1/tenders/:id/bids
 */
export const getTenderBidsForHost = asyncHandler(async (req, res) => {
  const { id: tenderId } = req.params;
  ensureValidObjectId(tenderId, 'tender ID');

  const tender = await Tender.findById(tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can review competing bids');
  }

  const bids = await TenderBid.find({
    tenderId: tender._id,
    status: { $ne: 'withdrawn' },
  })
    .populate(
      'vendorId',
      'companyName name tagline registrationType serviceCategories serviceCities yearsOfExperience teamSize gstNumber verificationStatus rating reviewsCount completedContracts portfolioItems'
    )
    .sort({ createdAt: -1 });

  const masked = isSealedMaskedForHost(tender);
  const reqMap = new Map(tender.requirements.map((r) => [r._id.toString(), r]));

  const comparisonBids = bids.map((bidDoc) => {
    const obj = bidDoc.toObject();
    const coveredRequirements = (obj.coveredRequirementIds || [])
      .map((rId) => reqMap.get(String(rId)))
      .filter(Boolean)
      .map((r) => ({
        _id: r._id,
        title: r.title,
        serviceCategory: r.serviceCategory,
        targetBudget: r.targetBudget,
        status: r.status,
      }));

    const coveredTargetSum = coveredRequirements.reduce((acc, r) => acc + (r.targetBudget || 0), 0);
    const budgetCeiling = coveredTargetSum > 0 ? coveredTargetSum : tender.budgetMax;

    if (masked) {
      return {
        ...obj,
        coveredRequirements,
        coveredLotsCount: coveredRequirements.length,
        quotedTotal: null,
        itemizedQuotes: [],
        milestones: [],
        proposedVenue: null,
        budgetFitPercent: null,
        isSealedMasked: true,
      };
    }

    return {
      ...obj,
      coveredRequirements,
      coveredLotsCount: coveredRequirements.length,
      budgetFitPercent:
        budgetCeiling > 0 ? Math.round((obj.quotedTotal / budgetCeiling) * 100) : null,
      isSealedMasked: false,
    };
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        bids: comparisonBids,
        sealedLocked: masked,
        totalBids: comparisonBids.length,
      },
      'Tender bids fetched for evaluation'
    )
  );
});

/**
 * Host updates bid evaluation status (submitted / shortlisted / rejected)
 * PATCH /api/v1/bids/:bidId/status
 */
export const updateBidStatus = asyncHandler(async (req, res) => {
  const { bidId } = req.params;
  const { status } = req.body;
  ensureValidObjectId(bidId, 'bid ID');

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  const tender = await Tender.findById(bid.tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can update bid status');
  }

  if (['awarded', 'withdrawn'].includes(bid.status)) {
    throw new ApiError(400, `Cannot change status of '${bid.status}' bid`);
  }

  bid.status = status;
  await bid.save();

  if (status === 'shortlisted' || status === 'rejected') {
    await notifyUser({
      userId: bid.vendorUserId,
      title: status === 'shortlisted' ? 'Your Offer Was Shortlisted!' : 'Offer Not Selected',
      message:
        status === 'shortlisted'
          ? `Your offer on "${tender.title}" has been shortlisted by the host.`
          : `Your offer on "${tender.title}" was marked as not selected by the host.`,
      type: status === 'shortlisted' ? 'bid_shortlisted' : 'bid_rejected',
      socketPayload: { tenderId: tender._id, bidId: bid._id, status },
    });
  }

  return res.status(200).json(new ApiResponse(200, { bid }, `Bid marked as '${status}'`));
});

/**
 * Host sends a counter-offer on a non-sealed bid
 * POST /api/v1/bids/:bidId/counter
 */
export const sendCounterOffer = asyncHandler(async (req, res) => {
  const { bidId } = req.params;
  const { proposedAmount, note } = req.body;
  ensureValidObjectId(bidId, 'bid ID');

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  const tender = await Tender.findById(bid.tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can send counter-offers');
  }

  if (!['open', 'partially_awarded', 'under_review'].includes(tender.status)) {
    throw new ApiError(400, `Cannot negotiate bids when tender status is '${tender.status}'`);
  }

  if (isSealedMaskedForHost(tender)) {
    throw new ApiError(
      400,
      'Close bidding first to reveal sealed quotes before sending a counter-offer'
    );
  }

  if (!['submitted', 'shortlisted', 'counter_offered'].includes(bid.status)) {
    throw new ApiError(400, `Cannot counter-offer a bid in '${bid.status}' state`);
  }

  bid.negotiationHistory.push({
    actorRole: 'organizer',
    action: 'counter',
    proposedAmount,
    note,
  });
  bid.status = 'counter_offered';
  await bid.save();

  await notifyUser({
    userId: bid.vendorUserId,
    title: 'Counter-Offer Received',
    message: `Host proposed ₹${proposedAmount.toLocaleString('en-IN')} on "${tender.title}": ${note}`,
    type: 'counter_offer',
    socketPayload: { tenderId: tender._id, bidId: bid._id, proposedAmount },
  });

  const vendorUser = await User.findById(bid.vendorUserId).select('email name');
  if (vendorUser?.email) {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    sendTenderUpdateEmail({
      to: vendorUser.email,
      recipientName: vendorUser.name || 'Partner',
      headline: `Counter-Offer on "${tender.title}"`,
      message: `The host proposed ₹${proposedAmount.toLocaleString('en-IN')} (${note}). Log in to accept or decline the counter-offer.`,
      actionUrl: `${clientUrl}/tenders/${tender._id}`,
      actionLabel: 'Respond to Counter-Offer',
    }).catch((err) => console.warn('[Bid] Counter-offer email warning:', err.message));
  }

  return res.status(200).json(new ApiResponse(200, { bid }, 'Counter-offer sent to organisation'));
});

/**
 * Vendor accepts or declines the Host's latest counter-offer
 * PATCH /api/v1/bids/:bidId/respond
 */
export const respondCounterOffer = asyncHandler(async (req, res) => {
  const { bidId } = req.params;
  const { action, note = '' } = req.body;
  ensureValidObjectId(bidId, 'bid ID');

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  if (bid.vendorUserId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the bidding organisation can respond');
  }

  if (bid.status !== 'counter_offered') {
    throw new ApiError(400, 'This bid does not have an active counter-offer');
  }

  const tender = await Tender.findById(bid.tenderId);
  if (!tender || !['open', 'partially_awarded', 'under_review'].includes(tender.status)) {
    throw new ApiError(400, 'Tender is no longer open for negotiation');
  }

  const latestCounter = [...bid.negotiationHistory]
    .reverse()
    .find((entry) => entry.actorRole === 'organizer' && entry.action === 'counter');

  if (!latestCounter) {
    throw new ApiError(400, 'No counter-offer record found');
  }

  if (action === 'accept') {
    const newTotal = latestCounter.proposedAmount ?? bid.quotedTotal;
    bid.quotedTotal = newTotal;
    // Keep milestone rupee amounts synchronized with accepted percentage schedule
    bid.milestones = (bid.milestones || []).map((m) => ({
      ...m.toObject(),
      amount: Math.round((newTotal * m.percentage) / 100),
    }));
    bid.negotiationHistory.push({
      actorRole: 'vendor',
      action: 'accept',
      proposedAmount: newTotal,
      note: note || 'Accepted host counter-offer',
    });
    bid.status = 'submitted';
  } else {
    bid.negotiationHistory.push({
      actorRole: 'vendor',
      action: 'decline',
      proposedAmount: bid.quotedTotal,
      note: note || 'Declined counter-offer; original quote stands',
    });
    bid.status = 'submitted';
  }

  await bid.save();

  await notifyUser({
    userId: tender.hostId,
    title: action === 'accept' ? 'Counter-Offer Accepted' : 'Counter-Offer Declined',
    message:
      action === 'accept'
        ? `Organisation accepted your ₹${bid.quotedTotal.toLocaleString('en-IN')} counter-offer on "${tender.title}".`
        : `Organisation declined the counter-offer on "${tender.title}". Original quote stands.`,
    type: 'counter_offer',
    socketPayload: { tenderId: tender._id, bidId: bid._id, action },
  });

  return res.status(200).json(
    new ApiResponse(
      200,
      { bid },
      action === 'accept' ? 'Counter-offer accepted and quote updated' : 'Counter-offer declined'
    )
  );
});

/**
 * Host awards a Tender (Turnkey or Lot-Wise) to a winning Bid
 * Atomically awards lots, rejects superseded offers, syncs Budget & Tasks, notifies participants.
 * POST /api/v1/tenders/:id/award/:bidId
 */
export const awardBid = asyncHandler(async (req, res) => {
  const { id: tenderId, bidId } = req.params;
  ensureValidObjectId(tenderId, 'tender ID');
  ensureValidObjectId(bidId, 'bid ID');

  const tender = await Tender.findById(tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can award contracts');
  }

  if (!['open', 'partially_awarded', 'under_review'].includes(tender.status)) {
    throw new ApiError(400, `Cannot award contract while tender status is '${tender.status}'`);
  }

  if (isSealedMaskedForHost(tender)) {
    throw new ApiError(
      400,
      'Close bidding before awarding so sealed quotes are officially unsealed'
    );
  }

  const candidateBid = await TenderBid.findOne({ _id: bidId, tenderId: tender._id });
  if (!candidateBid) {
    throw new ApiError(404, 'Bid not found for this tender');
  }

  if (!['submitted', 'shortlisted'].includes(candidateBid.status)) {
    throw new ApiError(
      400,
      `Only submitted or shortlisted bids can be awarded (current status: '${candidateBid.status}')`
    );
  }

  const {
    tender: awardedTender,
    awardedBid,
    toReject,
    syncedBudget,
    createdTasks,
  } = await runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const withSession = (query) => (session ? query.session(session) : query);

    const txTender = await withSession(Tender.findById(tender._id));
    if (!txTender || !['open', 'partially_awarded', 'under_review'].includes(txTender.status)) {
      throw new ApiError(409, 'Tender state changed concurrently; please refresh and retry');
    }

    const coveredSet = new Set(candidateBid.coveredRequirementIds.map((r) => String(r)));
    for (const r of txTender.requirements) {
      if (coveredSet.has(r._id.toString()) && r.status !== 'open') {
        throw new ApiError(
          409,
          `Requirement '${r.title}' was already awarded to another organisation`
        );
      }
    }

    // Atomic precondition flip so concurrent award clicks cannot double-award the same bid
    const txAwardedBid = await TenderBid.findOneAndUpdate(
      { _id: bidId, tenderId: txTender._id, status: { $in: ['submitted', 'shortlisted'] } },
      { $set: { status: 'awarded', awardedAt: new Date() } },
      { new: true, ...sessionOpt }
    );

    if (!txAwardedBid) {
      throw new ApiError(409, 'Bid state changed concurrently; please refresh and retry');
    }

    const now = new Date();
    for (const r of txTender.requirements) {
      if (coveredSet.has(r._id.toString())) {
        r.status = 'assigned';
        r.awardedBidId = txAwardedBid._id;
      }
    }

    const openLotsLeft = txTender.requirements.filter((r) => r.status === 'open').length;
    if (txTender.biddingType === 'turnkey' || openLotsLeft === 0) {
      txTender.status = 'awarded';
      txTender.awardedAt = now;
    } else {
      txTender.status = 'partially_awarded';
    }
    await txTender.save(sessionOpt);

    // Record assigned vendor on parent Event
    const txEvent = await withSession(Event.findById(txTender.eventId));
    if (txEvent) {
      const filteredAssigned = (txEvent.assignedVendors || []).filter(
        (av) => av.vendorId?.toString() !== txAwardedBid.vendorId.toString()
      );
      filteredAssigned.push({
        vendorId: txAwardedBid.vendorId,
        userId: txAwardedBid.vendorUserId,
        requirementIds: txAwardedBid.coveredRequirementIds,
      });
      txEvent.assignedVendors = filteredAssigned;
      await txEvent.save(sessionOpt);
    }

    // Reject superseded active bids
    const competingBids = await withSession(
      TenderBid.find({
        tenderId: txTender._id,
        _id: { $ne: txAwardedBid._id },
        status: { $in: ['submitted', 'shortlisted', 'counter_offered'] },
      })
    );

    const rejectedList = competingBids.filter((comp) => {
      if (txTender.status === 'awarded') return true;
      return comp.coveredRequirementIds.some((rId) => coveredSet.has(String(rId)));
    });

    if (rejectedList.length > 0) {
      await TenderBid.updateMany(
        { _id: { $in: rejectedList.map((b) => b._id) } },
        { $set: { status: 'rejected' } },
        sessionOpt
      );
    }

    // Sync Event Budget from all awarded bids on this tender
    const allAwardedBids = await withSession(
      TenderBid.find({
        tenderId: txTender._id,
        status: 'awarded',
      })
    );
    const totalContractBudget = allAwardedBids.reduce((sum, b) => sum + (b.quotedTotal || 0), 0);
    const reqMap = new Map(txTender.requirements.map((r) => [r._id.toString(), r]));

    const expenseCategories = [];
    for (const ab of allAwardedBids) {
      for (const q of ab.itemizedQuotes || []) {
        const reqMeta = reqMap.get(String(q.requirementId));
        const label = reqMeta
          ? `${reqMeta.serviceCategory} - ${reqMeta.title}`
          : 'Awarded Package';
        expenseCategories.push({
          category: label,
          allocatedAmount: q.quotedPrice,
        });
      }
    }

    const txBudget = await Budget.findOneAndUpdate(
      { eventId: txTender.eventId },
      {
        $set: {
          totalBudget: totalContractBudget,
          expenseCategories,
        },
        $setOnInsert: {
          actualExpenses: [],
        },
      },
      { upsert: true, new: true, ...sessionOpt }
    );

    // Seed execution Tasks assigned to the awarded vendor
    const milestoneTasks = (txAwardedBid.milestones || []).map((m) => ({
      eventId: txTender.eventId,
      assignedTo: txAwardedBid.vendorUserId,
      title: `${txTender.title || txEvent?.title || 'Tender'}: ${m.title}${m.dueTrigger ? ` (${m.dueTrigger})` : ''}`,
      deadline: txEvent?.startDate || now,
      priority: 'high',
      status: 'pending',
    }));

    const txTasks =
      milestoneTasks.length > 0 ? await Task.insertMany(milestoneTasks, sessionOpt) : [];

    return {
      tender: txTender,
      awardedBid: txAwardedBid,
      toReject: rejectedList,
      syncedBudget: txBudget,
      createdTasks: txTasks,
    };
  });

  await recordAuditLog({
    userId: req.user._id,
    action: 'TENDER_AWARDED',
    entityType: 'Tender',
    entityId: awardedTender._id,
  });

  // Notifications
  await Promise.all([
    notifyUser({
      userId: awardedBid.vendorUserId,
      title: 'Tender Contract Awarded!',
      message: `Congratulations! Your offer of ₹${awardedBid.quotedTotal.toLocaleString('en-IN')} was awarded for "${awardedTender.title}". Execution milestones are now active.`,
      type: 'bid_awarded',
      socketPayload: { tenderId: awardedTender._id, bidId: awardedBid._id },
    }),
    ...toReject.map((rej) =>
      notifyUser({
        userId: rej.vendorUserId,
        title: 'Tender Lot Awarded to Another Organisation',
        message: `Thank you for bidding on "${awardedTender.title}". The host has awarded the package to another organisation.`,
        type: 'bid_rejected',
        socketPayload: { tenderId: awardedTender._id, bidId: rej._id },
      })
    ),
  ]);

  const affectedUserIds = [
    awardedBid.vendorUserId,
    ...toReject.map((r) => r.vendorUserId),
  ].filter(Boolean);
  if (affectedUserIds.length > 0) {
    const emailUsers = await User.find({ _id: { $in: affectedUserIds } }).select('email name');
    const userMap = new Map(emailUsers.map((u) => [u._id.toString(), u]));
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

    const winnerUser = userMap.get(String(awardedBid.vendorUserId));
    if (winnerUser?.email) {
      sendTenderUpdateEmail({
        to: winnerUser.email,
        recipientName: winnerUser.name || 'Partner',
        headline: `Contract Awarded: "${awardedTender.title}"`,
        message: `Congratulations! Your offer of ₹${Number(awardedBid.quotedTotal || 0).toLocaleString('en-IN')} was awarded. Execution milestones are now active in your dashboard.`,
        actionUrl: `${clientUrl}/vendor/tenders`,
        actionLabel: 'View Awarded Contract',
      }).catch((err) => console.warn('[Bid] Award email warning:', err.message));
    }

    for (const rej of toReject) {
      const rejUser = userMap.get(String(rej.vendorUserId));
      if (rejUser?.email) {
        sendTenderUpdateEmail({
          to: rejUser.email,
          recipientName: rejUser.name || 'Partner',
          headline: `Tender Update: "${awardedTender.title}"`,
          message: `The host has awarded this package on "${awardedTender.title}" to another organisation. Thank you for participating.`,
          actionUrl: `${clientUrl}/vendor/tenders`,
          actionLabel: 'Browse Open Tenders',
        }).catch((err) => console.warn('[Bid] Rejection email warning:', err.message));
      }
    }
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        tender: awardedTender,
        awardedBid,
        rejectedCount: toReject.length,
        syncedBudget,
        createdTasksCount: createdTasks.length,
      },
      'Tender awarded successfully and execution workspace synced'
    )
  );
});

/**
 * Host marks an awarded tender completed once event delivery finishes
 * PATCH /api/v1/tenders/:id/complete
 */
export const completeTender = asyncHandler(async (req, res) => {
  const { id: tenderId } = req.params;
  ensureValidObjectId(tenderId, 'tender ID');

  const tender = await Tender.findById(tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the tender host can mark tender completed');
  }

  if (!['awarded', 'in_execution', 'partially_awarded'].includes(tender.status)) {
    throw new ApiError(400, `Cannot complete tender with status '${tender.status}'`);
  }

  tender.status = 'completed';
  tender.completedAt = new Date();
  await tender.save();

  const awardedBids = await TenderBid.find({
    tenderId: tender._id,
    status: 'awarded',
  });

  await Promise.all(
    awardedBids.map((ab) =>
      notifyUser({
        userId: ab.vendorUserId,
        title: 'Tender Delivery Marked Completed',
        message: `Host marked "${tender.title}" completed. Thank you for delivering on Gatherly!`,
        type: 'tender_completed',
        socketPayload: { tenderId: tender._id, bidId: ab._id },
      })
    )
  );

  await recordAuditLog({
    userId: req.user._id,
    action: 'TENDER_COMPLETED',
    entityType: 'Tender',
    entityId: tender._id,
  });

  return res.status(200).json(new ApiResponse(200, { tender }, 'Tender marked as completed'));
});

/**
 * Host rates and reviews an awarded vendor after tender completion
 * POST /api/v1/tenders/:id/rate
 */
export const rateAwardedVendor = asyncHandler(async (req, res) => {
  const { id: tenderId } = req.params;
  const { vendorId: requestedVendorId, rating, comment = '' } = req.body;
  ensureValidObjectId(tenderId, 'tender ID');

  const tender = await Tender.findById(tenderId);
  if (!tender) {
    throw new ApiError(404, 'Tender not found');
  }

  if (tender.hostId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the host can submit a vendor rating');
  }

  if (tender.status !== 'completed') {
    throw new ApiError(400, 'Mark tender as completed before rating the vendor');
  }

  const awardedBids = await TenderBid.find({ tenderId: tender._id, status: 'awarded' });
  if (awardedBids.length === 0) {
    throw new ApiError(400, 'No awarded vendor found on this tender');
  }

  let targetVendorId = requestedVendorId;
  if (!targetVendorId) {
    if (awardedBids.length > 1) {
      throw new ApiError(400, 'Specify vendorId when rating a multi-vendor tender');
    }
    targetVendorId = awardedBids[0].vendorId.toString();
  }

  ensureValidObjectId(targetVendorId, 'vendor ID');
  const isAwardedOnTender = awardedBids.some((ab) => ab.vendorId.toString() === String(targetVendorId));
  if (!isAwardedOnTender) {
    throw new ApiError(400, 'Specified vendor was not awarded a contract on this tender');
  }

  const existingReview = await VendorReview.findOne({
    tenderId: tender._id,
    vendorId: targetVendorId,
  });
  if (existingReview) {
    throw new ApiError(409, 'You have already submitted a review for this organisation on this tender');
  }

  const review = await VendorReview.create({
    tenderId: tender._id,
    vendorId: targetVendorId,
    hostId: req.user._id,
    rating,
    comment,
  });

  // Recalculate aggregate rating and completed contract count
  const [agg, completedCount] = await Promise.all([
    VendorReview.aggregate([
      { $match: { vendorId: new mongoose.Types.ObjectId(targetVendorId) } },
      { $group: { _id: '$vendorId', avgRating: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]),
    TenderBid.countDocuments({
      vendorId: targetVendorId,
      status: 'awarded',
    }),
  ]);

  const stats = agg[0] || { avgRating: rating, count: 1 };
  const updatedVendor = await Vendor.findByIdAndUpdate(
    targetVendorId,
    {
      $set: {
        rating: Math.round(stats.avgRating * 10) / 10,
        reviewsCount: stats.count,
        completedContracts: completedCount,
      },
    },
    { new: true }
  );

  return res.status(201).json(
    new ApiResponse(
      201,
      { review, vendor: updatedVendor },
      'Vendor review submitted successfully'
    )
  );
});

/**
 * Vendor uploads proposal PDF or supporting file onto an active bid
 * POST /api/v1/bids/:bidId/attachments
 */
export const uploadBidAttachment = asyncHandler(async (req, res) => {
  const { bidId } = req.params;
  ensureValidObjectId(bidId, 'bid ID');

  if (!req.file) {
    throw new ApiError(400, 'File upload is required. Attach a PDF or image using field "file".');
  }

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  if (bid.vendorUserId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the bidding organisation can attach files to this bid');
  }

  if (['withdrawn', 'rejected'].includes(bid.status)) {
    throw new ApiError(400, `Cannot attach documents to a '${bid.status}' bid`);
  }

  const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
    folder: 'gatherly/bids',
    originalName: req.file.originalname,
    resourceType: 'auto',
  });

  bid.attachmentUrls.push(uploaded.url);
  await bid.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        url: uploaded.url,
        publicId: uploaded.publicId,
        storage: uploaded.storage,
        attachmentUrls: bid.attachmentUrls,
        bid,
      },
      'Bid attachment uploaded successfully'
    )
  );
});

/**
 * Awarded vendor submits deliverable proof for a milestone
 * PATCH /api/v1/bids/:bidId/milestones/:index/submit
 */
export const submitMilestoneProof = asyncHandler(async (req, res) => {
  const { bidId, index } = req.params;
  const { proofUrl, proofNote = '' } = req.body;
  ensureValidObjectId(bidId, 'bid ID');

  const milestoneIndex = Number(index);
  if (!Number.isInteger(milestoneIndex) || milestoneIndex < 0) {
    throw new ApiError(400, 'Invalid milestone index');
  }

  const bid = await TenderBid.findById(bidId);
  if (!bid) {
    throw new ApiError(404, 'Bid not found');
  }

  if (bid.vendorUserId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Forbidden: Only the awarded organisation can submit milestone proof');
  }

  if (bid.status !== 'awarded') {
    throw new ApiError(400, 'Milestone deliverables can only be submitted on awarded contracts');
  }

  if (milestoneIndex >= bid.milestones.length) {
    throw new ApiError(404, `Milestone #${milestoneIndex} not found on this contract`);
  }

  const milestone = bid.milestones[milestoneIndex];
  if (['approved', 'paid'].includes(milestone.status)) {
    throw new ApiError(400, `Milestone '${milestone.title}' is already ${milestone.status}`);
  }

  milestone.proofUrl = proofUrl;
  milestone.proofNote = proofNote;
  milestone.status = 'submitted';
  milestone.submittedAt = new Date();
  await bid.save();

  const tender = await Tender.findById(bid.tenderId).select('hostId title');
  if (tender?.hostId) {
    await notifyUser({
      userId: tender.hostId,
      title: 'Milestone Proof Submitted',
      message: `Deliverable proof submitted for "${milestone.title}" on "${tender.title}". Review and approve settlement.`,
      type: 'system',
      socketPayload: {
        tenderId: tender._id,
        bidId: bid._id,
        milestoneIndex,
      },
    });
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      { bid, milestone: bid.milestones[milestoneIndex], milestoneIndex },
      'Milestone proof submitted for host review'
    )
  );
});

/**
 * Host approves a vendor milestone and settles it into Event Budget actualExpenses
 * PATCH /api/v1/bids/:bidId/milestones/:index/approve
 */
export const approveMilestoneSettlement = asyncHandler(async (req, res) => {
  const { bidId, index } = req.params;
  const { markPaid = true, note = '' } = req.body;
  ensureValidObjectId(bidId, 'bid ID');

  const milestoneIndex = Number(index);
  if (!Number.isInteger(milestoneIndex) || milestoneIndex < 0) {
    throw new ApiError(400, 'Invalid milestone index');
  }

  const txOutcome = await runInTransaction(async (session) => {
    const sessionOpt = session ? { session } : {};
    const withSession = (query) => (session ? query.session(session) : query);

    const txBid = await withSession(TenderBid.findById(bidId));
    if (!txBid) {
      throw new ApiError(404, 'Bid not found');
    }

    if (txBid.status !== 'awarded') {
      throw new ApiError(400, 'Only awarded contracts support milestone settlement');
    }

    const txTender = await withSession(Tender.findById(txBid.tenderId));
    if (!txTender) {
      throw new ApiError(404, 'Tender not found');
    }

    if (txTender.hostId.toString() !== req.user._id.toString()) {
      throw new ApiError(403, 'Forbidden: Only the tender host can approve milestone payouts');
    }

    if (milestoneIndex >= txBid.milestones.length) {
      throw new ApiError(404, `Milestone #${milestoneIndex} not found on this contract`);
    }

    const milestone = txBid.milestones[milestoneIndex];
    if (milestone.status === 'paid') {
      throw new ApiError(400, `Milestone '${milestone.title}' has already been settled and paid`);
    }

    const now = new Date();
    milestone.status = markPaid ? 'paid' : 'approved';
    milestone.approvedAt = milestone.approvedAt || now;
    if (markPaid) {
      milestone.paidAt = now;
    }

    await txBid.save(sessionOpt);

    let syncedBudget = null;
    if (markPaid) {
      const milestoneAmount = Number(milestone.amount || 0);
      syncedBudget = await Budget.findOneAndUpdate(
        { eventId: txTender.eventId },
        {
          $push: {
            actualExpenses: {
              title: `Milestone: ${milestone.title}`,
              amount: milestoneAmount,
              category: 'Vendor Milestone Settlement',
              bidId: txBid._id,
              milestoneIndex,
              note,
              settledAt: now,
            },
          },
          $setOnInsert: {
            totalBudget: txBid.quotedTotal || milestoneAmount,
            expenseCategories: [],
          },
        },
        { upsert: true, new: true, ...sessionOpt }
      );
    }

    return {
      bid: txBid,
      tender: txTender,
      milestone: txBid.milestones[milestoneIndex],
      syncedBudget,
    };
  });

  const { bid: updatedBid, tender, milestone, syncedBudget } = txOutcome;

  await recordAuditLog({
    userId: req.user._id,
    action: markPaid ? 'MILESTONE_SETTLED' : 'MILESTONE_APPROVED',
    entityType: 'TenderBid',
    entityId: updatedBid._id,
  });

  await notifyUser({
    userId: updatedBid.vendorUserId,
    title: markPaid ? 'Milestone Approved & Settled' : 'Milestone Deliverable Approved',
    message: `Host ${markPaid ? 'settled' : 'approved'} milestone "${milestone.title}" (₹${Number(milestone.amount || 0).toLocaleString('en-IN')}) on "${tender.title}".`,
    type: 'payment_alert',
    socketPayload: {
      tenderId: tender._id,
      bidId: updatedBid._id,
      milestoneIndex,
      status: milestone.status,
    },
  });

  const vendorUser = await User.findById(updatedBid.vendorUserId).select('email name');
  if (vendorUser?.email) {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    sendTenderUpdateEmail({
      to: vendorUser.email,
      recipientName: vendorUser.name || 'Partner',
      headline: `Milestone ${markPaid ? 'Paid' : 'Approved'}: "${milestone.title}"`,
      message: `The host ${markPaid ? 'settled payment of' : 'approved'} ₹${Number(milestone.amount || 0).toLocaleString('en-IN')} for milestone "${milestone.title}" on "${tender.title}".`,
      actionUrl: `${clientUrl}/vendor/tenders`,
      actionLabel: 'View Settlement Ledger',
    }).catch((err) => console.warn('[Bid] Milestone email warning:', err.message));
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        bid: updatedBid,
        milestone,
        milestoneIndex,
        syncedBudget,
      },
      markPaid ? 'Milestone approved and settled into event budget' : 'Milestone approved'
    )
  );
});

export default {
  submitOrUpdateBid,
  getMyBidForTender,
  getMyBids,
  withdrawBid,
  getTenderBidsForHost,
  updateBidStatus,
  sendCounterOffer,
  respondCounterOffer,
  awardBid,
  completeTender,
  rateAwardedVendor,
  uploadBidAttachment,
  submitMilestoneProof,
  approveMilestoneSettlement,
};
