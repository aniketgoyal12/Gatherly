import { Router } from 'express';
import {
  getMyVendorProfile,
  upsertMyVendorProfile,
  uploadVendorMedia,
  getVendors,
  getVendorById,
  verifyVendor,
} from '../controllers/vendorController.js';
import {
  getSponsorsByEvent,
  addSponsor,
  updateSponsor,
  deleteSponsor,
} from '../controllers/sponsorController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { uploadDocumentOrImage } from '../middleware/uploadMiddleware.js';
import {
  upsertVendorProfileSchema,
  verifyVendorSchema,
  addSponsorSchema,
  updateSponsorSchema,
} from '../validators/tenderValidator.js';

const router = Router();

// Authenticated Vendor Onboarding / Profile (must come before /:id)
router.get('/me', protect, requireRoles('vendor'), getMyVendorProfile);
router.put(
  '/me',
  protect,
  requireRoles('vendor'),
  validate(upsertVendorProfileSchema),
  upsertMyVendorProfile
);
router.post(
  '/me/media',
  protect,
  requireRoles('vendor'),
  uploadDocumentOrImage('file'),
  uploadVendorMedia
);

// Sponsors (with Zod validation + event organizer ownership verification)
router.get('/sponsors/:eventId', getSponsorsByEvent);
router.post('/sponsors', protect, requireRoles('organizer'), validate(addSponsorSchema), addSponsor);
router.patch(
  '/sponsors/:sponsorId',
  protect,
  requireRoles('organizer'),
  validate(updateSponsorSchema),
  updateSponsor
);
router.delete('/sponsors/:sponsorId', protect, requireRoles('organizer'), deleteSponsor);

// Directory & Admin Verification
router.get('/', getVendors);
router.get('/:id', getVendorById);
router.patch(
  '/:id/verify',
  protect,
  requireRoles('super_admin'),
  validate(verifyVendorSchema),
  verifyVendor
);

export default router;
