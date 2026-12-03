import mongoose from 'mongoose';

const portfolioItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    eventType: { type: String, trim: true, default: '' },
    city: { type: String, trim: true, default: '' },
    approxBudget: { type: Number, min: 0, default: 0 },
    imageUrl: { type: String, trim: true, default: '' },
  },
  { _id: true }
);

const vendorSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      unique: true,
      sparse: true,
      index: true,
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    tagline: {
      type: String,
      trim: true,
      default: '',
    },
    registrationType: {
      type: String,
      enum: [
        'agency',
        'caterer',
        'av_production',
        'decor',
        'venue_partner',
        'security',
        'photography',
        'other',
      ],
      default: 'agency',
    },
    serviceCategories: {
      type: [String],
      default: [],
      index: true,
    },
    serviceCities: {
      type: [String],
      default: [],
      index: true,
    },
    yearsOfExperience: {
      type: Number,
      min: 0,
      default: 0,
    },
    teamSize: {
      type: Number,
      min: 1,
      default: 1,
    },
    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    websiteOrDeckUrl: {
      type: String,
      trim: true,
      default: '',
    },
    minProjectBudget: {
      type: Number,
      min: 0,
      default: 0,
    },
    portfolioItems: {
      type: [portfolioItemSchema],
      default: [],
    },
    kycDocuments: {
      type: [
        {
          title: { type: String, trim: true, default: 'KYC Document' },
          url: { type: String, required: true, trim: true },
          publicId: { type: String, trim: true, default: '' },
          mimeType: { type: String, trim: true, default: '' },
          uploadedAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    verificationStatus: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
      index: true,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    // Legacy / directory compatibility aliases synced from primary B2B profile fields
    name: {
      type: String,
      required: [true, 'Vendor name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Vendor category is required'],
      trim: true,
      index: true,
    },
    location: {
      type: String,
      required: [true, 'Vendor location is required'],
      trim: true,
    },
    services: {
      type: [String],
      default: [],
    },
    pricing: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    rating: {
      type: Number,
      default: 0,
      min: [0, 'Rating cannot be less than 0'],
      max: [5, 'Rating cannot exceed 5'],
    },
    reviewsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    completedContracts: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Keep companyName <-> name, serviceCategories <-> category, serviceCities <-> location in sync
vendorSchema.pre('validate', function syncLegacyAndProfileFields() {
  if (!this.companyName && this.name) {
    this.companyName = this.name;
  } else if (!this.name && this.companyName) {
    this.name = this.companyName;
  }

  if ((!this.serviceCategories || this.serviceCategories.length === 0) && this.category) {
    this.serviceCategories = [this.category];
  } else if (!this.category && this.serviceCategories?.length) {
    this.category = this.serviceCategories[0];
  }

  if ((!this.serviceCities || this.serviceCities.length === 0) && this.location) {
    this.serviceCities = [this.location];
  } else if (!this.location && this.serviceCities?.length) {
    this.location = this.serviceCities[0];
  }
});

vendorSchema.index({ category: 1, location: 1 });
vendorSchema.index({ verificationStatus: 1, rating: -1 });

const Vendor = mongoose.model('Vendor', vendorSchema);

export default Vendor;
