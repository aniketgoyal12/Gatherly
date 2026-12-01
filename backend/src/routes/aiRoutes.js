import { Router } from 'express';
import {
  generateEventPlan,
  approveAiPlan,
  predictTurnout,
} from '../controllers/aiController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';

const router = Router();

// Plan uses /ai/event-plan; support both /event-plan and legacy /generate-plan
router.post('/event-plan', protect, requireRoles('organizer'), generateEventPlan);
router.post('/generate-plan', protect, requireRoles('organizer'), generateEventPlan);

router.post('/approve-plan', protect, requireRoles('organizer'), approveAiPlan);
router.post('/predict-turnout', protect, requireRoles('organizer'), predictTurnout);

export default router;
