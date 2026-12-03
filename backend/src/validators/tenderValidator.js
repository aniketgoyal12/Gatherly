import { z } from 'zod';
import { REQUIREMENT_CATEGORIES } from '../models/Tender.js';

const validDateString = (message) =>
  z.string().refine((val) => !Number.isNaN(Date.parse(val)), { message });

const categoryEnum = z.enum(REQUIREMENT_CATEGORIES);

const PORTFOLIO_ITEM_SCHEMA = z.object({
  title: z.string().trim().min(2, 'Portfolio item title is required'),
  eventType: z.string().trim().optional().default(''),
  city: z.string().trim().optional().default(''),
  approxBudget: z.number().min(0).optional().default(0),
  imageUrl: z.string().trim().optional().default(''),
});

export const upsertVendorProfileSchema = z.object({
  companyName: z.string().trim().min(2, 'Company or organisation name must be at least 2 characters'),
  tagline: z.string().trim().max(180).optional().default(''),
  registrationType: z
    .enum([
      'agency',
      'caterer',
      'av_production',
      'decor',
      'venue_partner',
      'security',
      'photography',
      'other',
    ])
    .optional()
    .default('agency'),
  serviceCategories: z
    .array(categoryEnum)
    .min(1, 'Select at least one service category'),
  serviceCities: z
    .array(z.string().trim().min(2))
    .min(1, 'Select at least one service city'),
  yearsOfExperience: z.number().min(0).optional().default(0),
  teamSize: z.number().int().min(1).optional().default(1),
  gstNumber: z.string().trim().max(25).optional().default(''),
  contactPhone: z.string().trim().max(25).optional().default(''),
  websiteOrDeckUrl: z.string().trim().max(500).optional().default(''),
  minProjectBudget: z.number().min(0).optional().default(0),
  services: z.array(z.string().trim()).optional().default([]),
  portfolioItems: z.array(PORTFOLIO_ITEM_SCHEMA).optional().default([]),
});

export const verifyVendorSchema = z.object({
  verificationStatus: z.enum(['pending', 'verified', 'rejected']),
});

export const requirementItemSchema = z.object({
  title: z.string().trim().min(3, 'Requirement package title must be at least 3 characters'),
  serviceCategory: categoryEnum,
  specifications: z.string().trim().min(5, 'Specifications must be at least 5 characters'),
  quantity: z.number().int().min(1).optional().default(1),
  unit: z.string().trim().min(1).optional().default('package'),
  targetBudget: z.number().min(0).optional().default(0),
  deliverablesRequired: z.array(z.string().trim()).optional().default([]),
  isMandatory: z.boolean().optional().default(true),
});

export const createTenderSchema = z
  .object({
    eventId: z.string().min(1, 'Event ID is required'),
    title: z.string().trim().optional().default(''),
    city: z.string().trim().min(2, 'Target city is required'),
    biddingType: z.enum(['turnkey', 'lot_wise']).optional().default('turnkey'),
    budgetMin: z.number().min(0).optional().default(0),
    budgetMax: z.number().positive('Maximum budget must be positive'),
    showBudgetToVendors: z.boolean().optional().default(true),
    isSealedBid: z.boolean().optional().default(false),
    bidDeadline: validDateString('Invalid bid deadline date'),
    requirements: z
      .array(requirementItemSchema)
      .min(1, 'Add at least one requirement package'),
    eligibility: z
      .object({
        minYearsExperience: z.number().min(0).optional().default(0),
        gstRequired: z.boolean().optional().default(false),
      })
      .optional(),
    publishImmediately: z.boolean().optional().default(false),
  })
  .refine((data) => data.budgetMax >= (data.budgetMin ?? 0), {
    message: 'Maximum budget must be greater than or equal to minimum budget',
    path: ['budgetMax'],
  });

export const updateTenderSchema = z
  .object({
    title: z.string().trim().optional(),
    city: z.string().trim().min(2).optional(),
    biddingType: z.enum(['turnkey', 'lot_wise']).optional(),
    budgetMin: z.number().min(0).optional(),
    budgetMax: z.number().positive().optional(),
    showBudgetToVendors: z.boolean().optional(),
    isSealedBid: z.boolean().optional(),
    bidDeadline: validDateString('Invalid bid deadline date').optional(),
    requirements: z.array(requirementItemSchema).min(1).optional(),
    eligibility: z
      .object({
        minYearsExperience: z.number().min(0).optional(),
        gstRequired: z.boolean().optional(),
      })
      .optional(),
  })
  .refine(
    (data) =>
      data.budgetMax === undefined ||
      data.budgetMin === undefined ||
      data.budgetMax >= data.budgetMin,
    {
      message: 'Maximum budget must be greater than or equal to minimum budget',
      path: ['budgetMax'],
    }
  );

export const submitBidSchema = z
  .object({
    coveredRequirementIds: z
      .array(z.string().min(1))
      .min(1, 'Select at least one requirement package'),
    itemizedQuotes: z
      .array(
        z.object({
          requirementId: z.string().min(1),
          quotedPrice: z.number().min(0, 'Quoted price cannot be negative'),
          vendorRemarks: z.string().trim().optional().default(''),
        })
      )
      .min(1, 'Provide itemized quote entries'),
    quotedTotal: z.number().min(0, 'Quoted total cannot be negative'),
    gstPercent: z.number().min(0).max(28).optional().default(18),
    proposedVenue: z
      .object({
        venueName: z.string().trim().optional().default(''),
        address: z.string().trim().optional().default(''),
        capacity: z.number().min(0).optional().default(0),
        venueCostIncluded: z.boolean().optional().default(true),
      })
      .optional(),
    proposalPitch: z.string().trim().min(10, 'Proposal pitch must be at least 10 characters'),
    exclusions: z.string().trim().optional().default(''),
    milestones: z
      .array(
        z.object({
          title: z.string().trim().min(2, 'Milestone title is required'),
          percentage: z.number().min(1).max(100),
          amount: z.number().min(0),
          dueTrigger: z.string().trim().optional().default(''),
        })
      )
      .min(1, 'At least one payment milestone is required'),
    attachmentUrls: z.array(z.string().trim()).optional().default([]),
    validUntil: validDateString('Invalid offer validity date'),
  })
  .refine(
    (data) => {
      const sum = data.milestones.reduce((acc, m) => acc + m.percentage, 0);
      return Math.abs(sum - 100) < 0.01;
    },
    {
      message: 'Payment milestone percentages must add up to 100%',
      path: ['milestones'],
    }
  )
  .refine(
    (data) => {
      const quotedIds = new Set(data.itemizedQuotes.map((q) => q.requirementId));
      return data.coveredRequirementIds.every((id) => quotedIds.has(id));
    },
    {
      message: 'Every covered requirement must have an itemized quote entry',
      path: ['itemizedQuotes'],
    }
  );

export const updateBidStatusSchema = z.object({
  status: z.enum(['submitted', 'shortlisted', 'rejected']),
});

export const counterOfferSchema = z.object({
  proposedAmount: z.number().min(0, 'Counter amount cannot be negative'),
  note: z.string().trim().min(3, 'Please provide a brief note for your counter-offer'),
});

export const respondCounterSchema = z.object({
  action: z.enum(['accept', 'decline']),
  note: z.string().trim().optional().default(''),
});

export const tenderQuestionSchema = z.object({
  question: z.string().trim().min(5, 'Question must be at least 5 characters'),
  isPublic: z.boolean().optional().default(true),
});

export const tenderAnswerSchema = z.object({
  answer: z.string().trim().min(2, 'Answer cannot be empty'),
  isPublic: z.boolean().optional(),
});

export const vendorReviewSchema = z.object({
  rating: z.number().min(1, 'Rating must be between 1 and 5').max(5, 'Rating cannot exceed 5'),
  comment: z.string().trim().optional().default(''),
});

export const addSponsorSchema = z.object({
  eventId: z.string().min(1, 'Event ID is required'),
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters'),
  package: z.string().trim().min(2, 'Sponsorship package tier is required'),
  amount: z.number().min(0, 'Sponsorship amount cannot be negative').optional().default(0),
  deliverables: z.array(z.string().trim()).optional().default([]),
});

export const updateSponsorSchema = z
  .object({
    companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').optional(),
    package: z.string().trim().min(2, 'Sponsorship package tier is required').optional(),
    amount: z.number().min(0, 'Sponsorship amount cannot be negative').optional(),
    deliverables: z.array(z.string().trim()).optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one sponsor field must be provided for update',
  });

export const submitMilestoneProofSchema = z.object({
  proofUrl: z.string().trim().min(1, 'Proof attachment URL is required'),
  proofNote: z.string().trim().max(1000).optional().default(''),
});

export const approveMilestoneSchema = z.object({
  markPaid: z.boolean().optional().default(true),
  note: z.string().trim().max(500).optional().default(''),
});

export default {
  upsertVendorProfileSchema,
  verifyVendorSchema,
  requirementItemSchema,
  createTenderSchema,
  updateTenderSchema,
  submitBidSchema,
  updateBidStatusSchema,
  counterOfferSchema,
  respondCounterSchema,
  tenderQuestionSchema,
  tenderAnswerSchema,
  vendorReviewSchema,
  addSponsorSchema,
  updateSponsorSchema,
  submitMilestoneProofSchema,
  approveMilestoneSchema,
};
