import { Router } from 'express';
import mongoose from 'mongoose';
import { isRedisReady } from '../config/redis.js';
import authRoutes from './authRoutes.js';
import eventRoutes from './eventRoutes.js';
import venueRoutes from './venueRoutes.js';
import registrationRoutes from './registrationRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import ticketRoutes from './ticketRoutes.js';
import taskRoutes from './taskRoutes.js';
import feedbackRoutes from './feedbackRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import vendorRoutes from './vendorRoutes.js';
import tenderRoutes from './tenderRoutes.js';
import bidRoutes from './bidRoutes.js';
import adminRoutes from './adminRoutes.js';
import aiRoutes from './aiRoutes.js';
import { joinWaitlist } from '../controllers/registrationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { requireRoles } from '../middleware/roleMiddleware.js';
import { validate } from '../middleware/validateMiddleware.js';
import { joinWaitlistSchema } from '../validators/registrationValidator.js';

const router = Router();

// Mount all modules at /api/v1/*
router.use('/auth', authRoutes);
router.use('/events', eventRoutes);
router.use('/venues', venueRoutes);
router.use('/registrations', registrationRoutes);
router.use('/payments', paymentRoutes);
router.use('/tickets', ticketRoutes);
router.use('/tasks', taskRoutes);
router.use('/feedback', feedbackRoutes);
router.use('/notifications', notificationRoutes);
router.use('/vendors', vendorRoutes);
router.use('/tenders', tenderRoutes);
router.use('/bids', bidRoutes);
router.use('/admin', adminRoutes);
router.use('/ai', aiRoutes);

// Plan specifies /api/v1/waitlist top-level endpoint
router.post('/waitlist', protect, requireRoles('attendee'), validate(joinWaitlistSchema), joinWaitlist);

// Health check endpoint (readiness check for MongoDB and Redis)
router.get('/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const redisReady = isRedisReady();
  const statusCode = dbReady ? 200 : 503;

  res.status(statusCode).json({
    success: dbReady,
    message: dbReady
      ? 'Gatherly API v1 gateway is healthy and operational.'
      : 'Gatherly API v1 gateway is degraded: MongoDB disconnected.',
    uptimeSeconds: Math.round(process.uptime()),
    checks: {
      mongodb: dbReady ? 'connected' : 'disconnected',
      redis: redisReady ? 'connected' : 'in_memory_fallback',
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
