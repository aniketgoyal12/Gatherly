import { Router } from 'express';
import {
  createPaymentOrder,
  verifyPayment,
  handleWebhook,
  requestRefund,
  getMyPayments,
} from '../controllers/paymentController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createOrderSchema,
  verifyPaymentSchema,
  refundRequestSchema,
} from '../validators/paymentValidator.js';

const router = Router();

router.get('/my', protect, getMyPayments);
router.post('/create-order', protect, requireRoles('attendee'), validate(createOrderSchema), createPaymentOrder);
router.post('/verify', protect, requireRoles('attendee'), validate(verifyPaymentSchema), verifyPayment);
router.post('/webhook', handleWebhook);
router.post('/refund', protect, requireRoles('attendee'), validate(refundRequestSchema), requestRefund);

export default router;
