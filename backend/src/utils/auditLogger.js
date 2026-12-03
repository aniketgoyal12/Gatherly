import mongoose from 'mongoose';
import AuditLog from '../models/AuditLog.js';

/**
 * Safely appends an audit entry without aborting caller requests if telemetry logging fails.
 */
export const recordAuditLog = async ({ userId = null, action, entityType, entityId }) => {
  try {
    if (!action || !entityType || !entityId || !mongoose.Types.ObjectId.isValid(entityId)) {
      return null;
    }
    return await AuditLog.create({
      userId: userId && mongoose.Types.ObjectId.isValid(userId) ? userId : null,
      action,
      entityType,
      entityId,
    });
  } catch (err) {
    console.warn('[AuditLog] Failed to record audit entry:', err.message);
    return null;
  }
};

export default {
  recordAuditLog,
};
