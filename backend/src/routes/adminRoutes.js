import { Router } from 'express';
import {
  getAllUsers,
  toggleUserStatus,
  getPendingEvents,
  getAuditLogs,
} from '../controllers/adminController.js';
import { verifyVendor } from '../controllers/vendorController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { verifyVendorSchema } from '../validators/tenderValidator.js';

const router = Router();

router.get('/users', protect, requireRoles('super_admin'), getAllUsers);
router.patch('/users/:id/status', protect, requireRoles('super_admin'), toggleUserStatus);
router.get('/pending-events', protect, requireRoles('super_admin'), getPendingEvents);
router.get('/audit-logs', protect, requireRoles('super_admin'), getAuditLogs);
router.patch('/vendors/:id/verify', protect, requireRoles('super_admin'), validate(verifyVendorSchema), verifyVendor);

export default router;
