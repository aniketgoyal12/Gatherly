import mongoose from 'mongoose';

export const REQUIREMENT_CATEGORIES = [
  'Full Event Management',
  'Stage & AV',
  'Catering & F&B',
  'Venue & Seating',
  'Decor & Branding',
  'Security & Crowd Ops',
  'Photography & Media',
  'Artist & Speaker Ops',
  'Marketing & PR',
  'Logistics & Transport',
];

const requirementSubSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Requirement package title is required'],
      trim: true,
    },
    serviceCategory: {
      type: String,
      enum: REQUIREMENT_CATEGORIES,
      required: [true, 'Service category is required'],
    },
    specifications: {
      type: String,
      required: [true, 'Requirement specifications are required'],
      trim: true,
    },
    quantity: {
      type: Number,
      default: 1,
      min: [1, 'Quantity must be at least 1'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'package',
    },
    targetBudget: {
      type: Number,
      default: 0,
      min: [0, 'Target budget cannot be negative'],
    },
    deliverablesRequired: {
      type: [String],
      default: [],
    },
    isMandatory: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ['open', 'assigned'],
      default: 'open',
    },
    awardedBidId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenderBid',
      default: null,
    },
  },
  { _id: true }
);

const tenderSchema = new mongoose.Schema(
  {
    eventId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      required: [true, 'Event ID is required'],
      unique: true,
      index: true,
    },
    hostId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Host user ID is required'],
      index: true,
    },
    title: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      required: [true, 'Target city is required for vendor matching'],
      trim: true,
      index: true,
    },
    biddingType: {
      type: String,
      enum: ['turnkey', 'lot_wise'],
      default: 'turnkey',
      required: true,
    },
    budgetMin: {
      type: Number,
      default: 0,
      min: [0, 'Minimum budget cannot be negative'],
    },
    budgetMax: {
      type: Number,
      required: [true, 'Maximum budget ceiling is required'],
      min: [0, 'Maximum budget cannot be negative'],
    },
    showBudgetToVendors: {
      type: Boolean,
      default: true,
    },
    isSealedBid: {
      type: Boolean,
      default: false,
    },
    bidDeadline: {
      type: Date,
      required: [true, 'Bid submission deadline is required'],
      index: true,
    },
    requirements: {
      type: [requirementSubSchema],
      default: [],
    },
    eligibility: {
      minYearsExperience: {
        type: Number,
        default: 0,
        min: 0,
      },
      gstRequired: {
        type: Boolean,
        default: false,
      },
    },
    status: {
      type: String,
      enum: [
        'draft',
        'open',
        'under_review',
        'partially_awarded',
        'awarded',
        'in_execution',
        'completed',
        'cancelled',
      ],
      default: 'draft',
      required: true,
      index: true,
    },
    closedAt: {
      type: Date,
      default: null,
    },
    awardedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

tenderSchema.index({ status: 1, bidDeadline: 1 });
tenderSchema.index({ city: 1, status: 1 });
tenderSchema.index({ 'requirements.serviceCategory': 1, status: 1 });

const Tender = mongoose.model('Tender', tenderSchema);

export default Tender;
