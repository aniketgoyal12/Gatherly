import mongoose from 'mongoose';

const itemizedQuoteSchema = new mongoose.Schema(
  {
    requirementId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Requirement ID is required'],
    },
    quotedPrice: {
      type: Number,
      required: [true, 'Quoted price is required'],
      min: [0, 'Quoted price cannot be negative'],
    },
    vendorRemarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Milestone title is required'],
      trim: true,
    },
    percentage: {
      type: Number,
      required: [true, 'Milestone percentage is required'],
      min: [1, 'Percentage must be at least 1'],
      max: [100, 'Percentage cannot exceed 100'],
    },
    amount: {
      type: Number,
      required: [true, 'Milestone amount is required'],
      min: [0, 'Milestone amount cannot be negative'],
    },
    dueTrigger: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['pending', 'submitted', 'approved', 'paid'],
      default: 'pending',
    },
    proofUrl: {
      type: String,
      trim: true,
      default: '',
    },
    proofNote: {
      type: String,
      trim: true,
      default: '',
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const negotiationEntrySchema = new mongoose.Schema(
  {
    actorRole: {
      type: String,
      enum: ['organizer', 'vendor'],
      required: true,
    },
    action: {
      type: String,
      enum: ['counter', 'accept', 'decline', 'revise'],
      required: true,
    },
    proposedAmount: {
      type: Number,
      min: 0,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: '',
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const tenderBidSchema = new mongoose.Schema(
  {
    tenderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tender',
      required: [true, 'Tender ID is required'],
      index: true,
    },
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      index: true,
    },
    vendorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vendor',
      required: [true, 'Vendor profile ID is required'],
      index: true,
    },
    vendorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Vendor user ID is required'],
      index: true,
    },
    coveredRequirementIds: {
      type: [mongoose.Schema.Types.ObjectId],
      required: [true, 'At least one covered requirement is required'],
      default: [],
    },
    itemizedQuotes: {
      type: [itemizedQuoteSchema],
      default: [],
    },
    quotedTotal: {
      type: Number,
      required: [true, 'Quoted total amount is required'],
      min: [0, 'Quoted total cannot be negative'],
    },
    gstPercent: {
      type: Number,
      default: 18,
      min: 0,
      max: 28,
    },
    proposedVenue: {
      venueName: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' },
      capacity: { type: Number, min: 0, default: 0 },
      venueCostIncluded: { type: Boolean, default: true },
    },
    proposalPitch: {
      type: String,
      required: [true, 'Proposal pitch is required'],
      trim: true,
    },
    exclusions: {
      type: String,
      trim: true,
      default: '',
    },
    milestones: {
      type: [milestoneSchema],
      default: [],
    },
    attachmentUrls: {
      type: [String],
      default: [],
    },
    validUntil: {
      type: Date,
      required: [true, 'Offer validity date is required'],
    },
    status: {
      type: String,
      enum: [
        'submitted',
        'shortlisted',
        'counter_offered',
        'awarded',
        'rejected',
        'withdrawn',
      ],
      default: 'submitted',
      required: true,
      index: true,
    },
    negotiationHistory: {
      type: [negotiationEntrySchema],
      default: [],
    },
    awardedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate active bid documents from the same organisation on one tender
tenderBidSchema.index({ tenderId: 1, vendorId: 1 }, { unique: true });
tenderBidSchema.index({ tenderId: 1, status: 1 });

const TenderBid = mongoose.model('TenderBid', tenderBidSchema);

export default TenderBid;
