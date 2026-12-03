import mongoose from 'mongoose';

const tenderQuestionSchema = new mongoose.Schema(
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
    },
    askedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Asking user ID is required'],
    },
    question: {
      type: String,
      required: [true, 'Clarification question is required'],
      trim: true,
    },
    answer: {
      type: String,
      trim: true,
      default: null,
    },
    answeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    answeredAt: {
      type: Date,
      default: null,
    },
    isPublic: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

tenderQuestionSchema.index({ tenderId: 1, isPublic: 1, createdAt: -1 });

const TenderQuestion = mongoose.model('TenderQuestion', tenderQuestionSchema);

export default TenderQuestion;
