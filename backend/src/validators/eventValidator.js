import { z } from 'zod';

export const createEventSchema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.string().min(2, 'Category is required'),
  venueId: z.string().optional().nullable(),
  startDate: z.string().refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid start date' }),
  endDate: z.string().refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid end date' }),
  capacity: z.number().int().positive('Capacity must be greater than 0'),
  executionMode: z.enum(['self_managed', 'tender']).optional().default('self_managed'),
  publicTicketingAfterAward: z.boolean().optional().default(true),
  city: z.string().trim().optional().default(''),
  eventFormat: z.enum(['indoor', 'outdoor', 'hybrid']).optional().default('indoor'),
  venueStatus: z.enum(['host_has_venue', 'vendor_to_propose']).optional().default('host_has_venue'),
  ticketPrice: z.number().min(0, 'Ticket price cannot be negative').default(0),
  bannerUrl: z.string().trim().max(1000, 'Banner URL is too long').optional().nullable(),
});

export const updateEventSchema = createEventSchema.partial();

export const approveRejectSchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().optional(),
});

export const assignStaffSchema = z.object({
  email: z.string().email('Valid email is required'),
  gate: z.string().optional(),
});

export const setBudgetSchema = z.object({
  eventId: z.string().optional(),
  totalBudget: z.number().positive('Total budget must be a positive number'),
  expenseCategories: z.array(
    z.object({
      category: z.string(),
      allocatedAmount: z.number().min(0),
    })
  ).optional(),
});

export const addExpenseSchema = z.object({
  eventId: z.string().optional(),
  title: z.string().min(1, 'Expense title is required'),
  amount: z.number().positive('Expense amount must be positive'),
  category: z.string().optional(),
});

export const createVenueSchema = z.object({
  name: z.string().trim().min(2, 'Venue name must be at least 2 characters'),
  address: z.string().trim().min(4, 'Venue address must be at least 4 characters'),
  city: z.string().trim().optional().default(''),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
  facilities: z.array(z.string().trim()).optional().default([]),
  lat: z.union([z.number(), z.string()]).optional(),
  lng: z.union([z.number(), z.string()]).optional(),
  latitude: z.union([z.number(), z.string()]).optional(),
  longitude: z.union([z.number(), z.string()]).optional(),
  coordinates: z
    .object({
      type: z.literal('Point').optional(),
      coordinates: z.array(z.number()).length(2),
    })
    .optional(),
});

export const updateVenueSchema = z
  .object({
    name: z.string().trim().min(2, 'Venue name must be at least 2 characters').optional(),
    address: z.string().trim().min(4, 'Venue address must be at least 4 characters').optional(),
    city: z.string().trim().optional(),
    capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1').optional(),
    facilities: z.array(z.string().trim()).optional(),
    lat: z.union([z.number(), z.string()]).optional(),
    lng: z.union([z.number(), z.string()]).optional(),
    latitude: z.union([z.number(), z.string()]).optional(),
    longitude: z.union([z.number(), z.string()]).optional(),
    coordinates: z
      .object({
        type: z.literal('Point').optional(),
        coordinates: z.array(z.number()).length(2),
      })
      .optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: 'At least one venue field must be provided for update',
  });

export default {
  createEventSchema,
  updateEventSchema,
  approveRejectSchema,
  assignStaffSchema,
  setBudgetSchema,
  addExpenseSchema,
  createVenueSchema,
  updateVenueSchema,
};
