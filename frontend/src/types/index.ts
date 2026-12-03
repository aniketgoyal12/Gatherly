// Gatherly Core TypeScript Definitions matching backend models

export type UserRole = 'super_admin' | 'organizer' | 'vendor' | 'attendee' | 'staff';
export type UserAccountStatus = 'active' | 'suspended';

export interface User {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: UserAccountStatus;
  phone?: string;
  avatar?: string;
  bio?: string;
  interests?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface Venue {
  id?: string;
  _id?: string;
  name: string;
  address: string;
  city?: string;
  coordinates?: {
    type: 'Point';
    coordinates: [number, number];
  };
  capacity: number;
  facilities: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type EventStatus =
  | 'draft'
  | 'pending_approval'
  | 'published'
  | 'rejected'
  | 'completed'
  | 'cancelled';

export interface TicketTier {
  id?: string;
  _id?: string;
  name: string;
  price: number;
  capacity: number;
  remaining?: number;
  description?: string;
}

export interface Event {
  id?: string;
  _id?: string;
  title: string;
  description: string;
  category: string;
  organizerId: string | User;
  organizerName?: string;
  venueId?: string | Venue;
  venue?: Venue | string;
  locationName?: string;
  isOnline?: boolean;
  meetingLink?: string;
  dates?: {
    startDate: string;
    endDate: string;
  };
  startDate: string;
  endDate: string;
  capacity: number;
  remainingCapacity?: number;
  executionMode?: 'self_managed' | 'tender';
  publicTicketingAfterAward?: boolean;
  city?: string;
  eventFormat?: 'indoor' | 'outdoor' | 'hybrid';
  venueStatus?: 'host_has_venue' | 'vendor_to_propose';
  assignedVendors?: Array<{
    vendorId: string;
    userId: string;
    requirementIds?: string[];
  }>;
  ticketPrice?: number;
  ticketTiers?: TicketTier[];
  tiers?: TicketTier[];
  status: EventStatus;
  bannerUrl?: string;
  distanceKm?: number | null;
  moderationReason?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export interface Registration {
  id?: string;
  _id?: string;
  userId: string | User;
  eventId: string | Event;
  ticketTierId?: string;
  ticketTierName?: string;
  ticketType?: string;
  quantity?: number;
  totalAmount?: number;
  bookingStatus: BookingStatus;
  createdAt?: string;
  updatedAt?: string;
}

export type TicketStatus =
  | 'valid'
  | 'checked_in'
  | 'cancelled'
  | 'refunded'
  | 'expired';

export interface Ticket {
  id?: string;
  _id?: string;
  ticketCode: string;
  registrationId?: string | Registration;
  eventId: string | Event;
  userId?: string | User;
  tokenHash?: string;
  rawQrToken?: string;
  signedTicketToken?: string;
  ticketStatus: TicketStatus;
  status?: TicketStatus;
  attendeeName?: string;
  attendeeEmail?: string;
  tierName?: string;
  price?: number;
  eventTitle?: string;
  eventDate?: string;
  venueName?: string;
  checkedInAt?: string;
  checkedInBy?: string | User;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExpenseCategory {
  category: string;
  allocated: number;
  spent: number;
}

export interface Budget {
  id?: string;
  _id?: string;
  eventId: string | Event;
  totalBudget: number;
  expenseCategories: ExpenseCategory[];
  actualExpenses?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'critical' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'blocked';

export interface Task {
  id?: string;
  _id?: string;
  eventId: string | Event;
  assignedTo?: string | User;
  title: string;
  description?: string;
  deadline?: string;
  priority: TaskPriority;
  status: TaskStatus;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Feedback {
  id?: string;
  _id?: string;
  eventId: string | Event;
  userId: string | User;
  rating: number;
  review?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id?: string;
  _id?: string;
  userId?: string;
  title: string;
  message?: string;
  body?: string;
  type?:
    | 'info'
    | 'success'
    | 'warning'
    | 'alert'
    | 'system'
    | 'event_update'
    | 'ticket_confirmed'
    | 'task_assigned'
    | 'payment_alert'
    | 'reminder'
    | 'event_reminder'
    | 'waitlist_promoted'
    | 'reservation_expired'
    | 'new_bid'
    | 'bid_shortlisted'
    | 'counter_offer'
    | 'bid_awarded'
    | 'bid_rejected'
    | 'tender_question'
    | 'tender_completed'
    | 'vendor_verified';
  readStatus?: boolean;
  read?: boolean;
  link?: string;
  createdAt?: string;
}

export interface AuditLog {
  id?: string;
  _id?: string;
  userId?: string | User;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ipAddress?: string;
  timestamp?: string;
  createdAt?: string;
}

export interface EventStaff {
  id?: string;
  _id?: string;
  eventId: string | Event;
  userId: string | User;
  gate?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T;
  error?: {
    code: string;
    details?: Array<{
      field: string;
      issue: string;
    }>;
  } | null;
  pagination?: {
    total: number;
    pages: number;
    current: number;
    limit: number;
  };
}

// =========================================================
// VENDOR & TENDER MARKETPLACE TYPES
// =========================================================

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
] as const;

export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];

export type VendorRegistrationType =
  | 'agency'
  | 'caterer'
  | 'av_production'
  | 'decor'
  | 'venue_partner'
  | 'security'
  | 'photography'
  | 'other';

export type VendorVerificationStatus = 'pending' | 'verified' | 'rejected';

export interface PortfolioItem {
  _id?: string;
  title: string;
  eventType?: string;
  city?: string;
  approxBudget?: number;
  imageUrl?: string;
}

export interface VendorProfile {
  _id?: string;
  id?: string;
  userId?: string | User;
  companyName: string;
  name?: string;
  tagline?: string;
  registrationType: VendorRegistrationType;
  serviceCategories: RequirementCategory[];
  serviceCities: string[];
  yearsOfExperience?: number;
  teamSize?: number;
  gstNumber?: string;
  contactPhone?: string;
  websiteOrDeckUrl?: string;
  minProjectBudget?: number;
  portfolioItems?: PortfolioItem[];
  verificationStatus: VendorVerificationStatus;
  rating: number;
  reviewsCount?: number;
  completedContracts?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface VendorReview {
  _id?: string;
  tenderId: string;
  vendorId: string;
  hostId: string | User;
  rating: number;
  comment?: string;
  createdAt?: string;
}

export type BiddingType = 'turnkey' | 'lot_wise';

export type TenderStatus =
  | 'draft'
  | 'open'
  | 'under_review'
  | 'partially_awarded'
  | 'awarded'
  | 'in_execution'
  | 'completed'
  | 'cancelled';

export interface TenderRequirement {
  _id?: string;
  title: string;
  serviceCategory: RequirementCategory;
  specifications: string;
  quantity: number;
  unit: string;
  targetBudget?: number | null;
  deliverablesRequired?: string[];
  isMandatory: boolean;
  status?: 'open' | 'assigned';
  awardedBidId?: string | null;
}

export interface Tender {
  _id?: string;
  id?: string;
  eventId: string | Event;
  hostId: string | User;
  title: string;
  city: string;
  biddingType: BiddingType;
  budgetMin?: number | null;
  budgetMax?: number | null;
  budgetMasked?: boolean;
  showBudgetToVendors: boolean;
  isSealedBid: boolean;
  bidDeadline: string;
  requirements: TenderRequirement[];
  eligibility?: {
    minYearsExperience?: number;
    gstRequired?: boolean;
  };
  status: TenderStatus;
  lotsTotalCount?: number;
  lotsRemainingCount?: number;
  bidCount?: number;
  unansweredQuestionsCount?: number;
  closedAt?: string;
  awardedAt?: string;
  completedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type BidStatus =
  | 'submitted'
  | 'shortlisted'
  | 'counter_offered'
  | 'awarded'
  | 'rejected'
  | 'withdrawn';

export interface ItemizedQuote {
  requirementId: string;
  quotedPrice: number;
  vendorRemarks?: string;
}

export interface PaymentMilestone {
  title: string;
  percentage: number;
  amount: number;
  dueTrigger?: string;
}

export interface NegotiationEntry {
  _id?: string;
  actorRole: 'organizer' | 'vendor';
  action: 'counter' | 'accept' | 'decline' | 'revise';
  proposedAmount?: number | null;
  note?: string;
  createdAt?: string;
}

export interface TenderBid {
  _id?: string;
  id?: string;
  tenderId: string | Tender;
  eventId: string | Event;
  vendorId: string | VendorProfile;
  vendorUserId: string;
  coveredRequirementIds: string[];
  coveredRequirements?: Array<{
    _id: string;
    title: string;
    serviceCategory: string;
    targetBudget?: number;
    status?: string;
  }>;
  coveredLotsCount?: number;
  itemizedQuotes: ItemizedQuote[];
  quotedTotal: number | null;
  gstPercent?: number;
  proposedVenue?: {
    venueName?: string;
    address?: string;
    capacity?: number;
    venueCostIncluded?: boolean;
  } | null;
  proposalPitch: string;
  exclusions?: string;
  milestones: PaymentMilestone[];
  attachmentUrls?: string[];
  validUntil: string;
  status: BidStatus;
  negotiationHistory?: NegotiationEntry[];
  budgetFitPercent?: number | null;
  isSealedMasked?: boolean;
  awardedAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TenderQuestion {
  _id?: string;
  tenderId: string;
  eventId: string;
  askedBy: string | User;
  question: string;
  answer?: string | null;
  answeredBy?: string | User | null;
  answeredAt?: string | null;
  isPublic: boolean;
  createdAt?: string;
}

export interface Sponsor {
  _id?: string;
  id?: string;
  eventId: string;
  companyName: string;
  package: string;
  amount: number;
  deliverables?: string[];
  createdAt?: string;
}
