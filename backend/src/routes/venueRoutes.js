import { Router } from 'express';
import { getVenues, getVenueById, createVenue, updateVenue, deleteVenue } from '../controllers/venueController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { createVenueSchema, updateVenueSchema } from '../validators/eventValidator.js';

const router = Router();

router.get('/', getVenues);
router.get('/:id', getVenueById);
router.post('/', protect, requireRoles('organizer'), validate(createVenueSchema), createVenue);
router.put('/:id', protect, requireRoles('organizer', 'super_admin'), validate(updateVenueSchema), updateVenue);
router.delete('/:id', protect, requireRoles('organizer', 'super_admin'), deleteVenue);

export default router;
