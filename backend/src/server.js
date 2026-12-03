import http from 'http';
import mongoose from 'mongoose';
import app from './app.js';
import connectDB from './config/db.js';
import { initSocket, getIO } from './config/socket.js';
import { initRedis, getRedisClient } from './config/redis.js';
import { assertProductionEnv } from './utils/envGuard.js';
import { startReservationCleanupJob, stopReservationCleanupJob } from './jobs/reservationCleanupQueue.js';
import { startEventReminderJob, stopEventReminderJob } from './jobs/eventReminderQueue.js';
import { startTenderDeadlineJob, stopTenderDeadlineJob } from './jobs/tenderDeadlineQueue.js';

assertProductionEnv();

const PORT = process.env.PORT || 5000;

// Create HTTP server wrapping Express app
const server = http.createServer(app);

// Initialize Socket.IO gateway
initSocket(server);

let isShuttingDown = false;

export const gracefulShutdown = async (signal = 'SIGTERM') => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`[Gatherly Backend] ${signal} received. Starting graceful shutdown...`);

  stopReservationCleanupJob();
  stopEventReminderJob();
  stopTenderDeadlineJob();

  const forceExitTimer = setTimeout(() => {
    console.error('[Gatherly Backend] Forced exit after shutdown timeout');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  try {
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }

    const io = getIO();
    if (io && typeof io.close === 'function') {
      await new Promise((resolve) => io.close(resolve));
    }

    const redisClient = getRedisClient();
    if (redisClient && typeof redisClient.quit === 'function') {
      await redisClient.quit().catch(() => {});
    }

    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close(false);
    }

    clearTimeout(forceExitTimer);
    console.log('[Gatherly Backend] Clean shutdown complete.');
    if (process.env.NODE_ENV !== 'test') {
      process.exit(0);
    }
  } catch (err) {
    clearTimeout(forceExitTimer);
    console.error('[Gatherly Backend] Shutdown error:', err.message);
    if (process.env.NODE_ENV !== 'test') {
      process.exit(1);
    }
  }
};

// Start server after connecting to database and initiating background jobs
const startServer = async () => {
  await connectDB();
  await initRedis();

  // Launch background queues & scheduled workers (ADR-005)
  startReservationCleanupJob();
  startEventReminderJob();
  startTenderDeadlineJob();

  server.listen(PORT, () => {
    console.log(`[Gatherly Backend] Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    console.log(`[Gatherly Backend] Base API endpoint: http://localhost:${PORT}/api/v1`);
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();

export default server;
