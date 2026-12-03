import mongoose from 'mongoose';

const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Event description is required'],
    },
    category: {
      type: String,
      required: [true, 'Event category is required'],
      trim: true,
    },
    organizerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Organizer ID is required'],
      index: true,
    },
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      default: null,
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    capacity: {
      type: Number,
      required: [true, 'Event capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },
    bookedCount: {
      type: Number,
      default: 0,
      min: [0, 'Booked seat count cannot be negative'],
    },
    executionMode: {
      type: String,
      enum: ['self_managed', 'tender'],
      default: 'self_managed',
      required: true,
      index: true,
    },
    publicTicketingAfterAward: {
      type: Boolean,
      default: true,
    },
    city: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    eventFormat: {
      type: String,
      enum: ['indoor', 'outdoor', 'hybrid'],
      default: 'indoor',
    },
    venueStatus: {
      type: String,
      enum: ['host_has_venue', 'vendor_to_propose'],
      default: 'host_has_venue',
    },
    assignedVendors: {
      type: [
        {
          vendorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', required: true },
          userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
          requirementIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
          _id: false,
        },
      ],
      default: [],
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Ticket price is required'],
      default: 0,
      min: [0, 'Ticket price cannot be negative'],
    },
    status: {
      type: String,
      enum: ['draft', 'pending_approval', 'published', 'rejected', 'completed', 'cancelled'],
      default: 'draft',
      required: true,
      index: true,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectionReason: {
      type: String,
      default: null,
    },
    bannerUrl: {
      type: String,
      default: null,
    },
    bannerPublicId: {
      type: String,
      default: null,
    },
    reminderSent: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' },
  }
);

// Compound index for status and start date queries
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ title: 'text', description: 'text' });

const Event = mongoose.model('Event', eventSchema);

export default Event;
