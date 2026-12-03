import { Router } from 'express';
import {
  createTender,
  updateTender,
  publishTender,
  closeBidding,
  cancelTender,
  getHostTenders,
  getOpenTenders,
  getTenderById,
  askQuestion,
  answerQuestion,
  getTenderQuestions,
} from '../controllers/tenderController.js';
import {
  submitOrUpdateBid,
  getMyBidForTender,
  getTenderBidsForHost,
  awardBid,
  completeTender,
  rateAwardedVendor,
} from '../controllers/bidController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import {
  createTenderSchema,
  updateTenderSchema,
  tenderQuestionSchema,
  tenderAnswerSchema,
  submitBidSchema,
  vendorReviewSchema,
} from '../validators/tenderValidator.js';

const router = Router();

// Host's own tenders (must precede /:id)
router.get('/my', protect, requireRoles('organizer'), getHostTenders);

// Marketplace feed & single tender discovery
router.get('/', optionalProtect, getOpenTenders);
router.get('/:id', optionalProtect, getTenderById);

// Host tender creation & lifecycle management
router.post('/', protect, requireRoles('organizer'), validate(createTenderSchema), createTender);
router.put('/:id', protect, requireRoles('organizer'), validate(updateTenderSchema), updateTender);
router.patch('/:id/publish', protect, requireRoles('organizer'), publishTender);
router.patch('/:id/close', protect, requireRoles('organizer'), closeBidding);
router.patch('/:id/cancel', protect, requireRoles('organizer'), cancelTender);

// Pre-bid clarification Q&A
router.get('/:id/questions', optionalProtect, getTenderQuestions);
router.post(
  '/:id/questions',
  protect,
  requireRoles('vendor'),
  validate(tenderQuestionSchema),
  askQuestion
);
router.patch(
  '/:id/questions/:qId/answer',
  protect,
  requireRoles('organizer'),
  validate(tenderAnswerSchema),
  answerQuestion
);

// Tender-scoped bidding, award, completion & vendor rating
router.get('/:id/my-bid', protect, requireRoles('vendor'), getMyBidForTender);
router.get('/:id/bids', protect, requireRoles('organizer'), getTenderBidsForHost);
router.post(
  '/:id/bids',
  protect,
  requireRoles('vendor'),
  validate(submitBidSchema),
  submitOrUpdateBid
);
router.post('/:id/award/:bidId', protect, requireRoles('organizer'), awardBid);
router.patch('/:id/complete', protect, requireRoles('organizer'), completeTender);
router.post(
  '/:id/rate',
  protect,
  requireRoles('organizer'),
  validate(vendorReviewSchema),
  rateAwardedVendor
);

export default router;
