import { Router } from 'express';
import {
  getMyBids,
  withdrawBid,
  updateBidStatus,
  sendCounterOffer,
  respondCounterOffer,
  uploadBidAttachment,
  submitMilestoneProof,
  approveMilestoneSettlement,
} from '../controllers/bidController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { uploadDocumentOrImage } from '../middleware/uploadMiddleware.js';
import {
  updateBidStatusSchema,
  counterOfferSchema,
  respondCounterSchema,
  submitMilestoneProofSchema,
  approveMilestoneSchema,
} from '../validators/tenderValidator.js';

const router = Router();

// Vendor's bid workspace (must precede /:bidId routes)
router.get('/my', protect, requireRoles('vendor'), getMyBids);
router.post(
  '/:bidId/attachments',
  protect,
  requireRoles('vendor'),
  uploadDocumentOrImage('file'),
  uploadBidAttachment
);
router.patch(
  '/:bidId/milestones/:index/submit',
  protect,
  requireRoles('vendor'),
  validate(submitMilestoneProofSchema),
  submitMilestoneProof
);
router.patch('/:bidId/withdraw', protect, requireRoles('vendor'), withdrawBid);
router.patch(
  '/:bidId/respond',
  protect,
  requireRoles('vendor'),
  validate(respondCounterSchema),
  respondCounterOffer
);

// Host bid evaluation, negotiation & milestone settlement actions
router.patch(
  '/:bidId/milestones/:index/approve',
  protect,
  requireRoles('organizer'),
  validate(approveMilestoneSchema),
  approveMilestoneSettlement
);
router.patch(
  '/:bidId/status',
  protect,
  requireRoles('organizer'),
  validate(updateBidStatusSchema),
  updateBidStatus
);
router.post(
  '/:bidId/counter',
  protect,
  requireRoles('organizer'),
  validate(counterOfferSchema),
  sendCounterOffer
);

export default router;
