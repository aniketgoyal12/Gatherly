import Tender from '../models/Tender.js';
import Notification from '../models/Notification.js';
import { emitToRoom } from '../config/socket.js';
import { recordAuditLog } from '../utils/auditLogger.js';

let timer = null;

/**
 * Scans for published/open tenders whose bidDeadline has passed and
 * automatically closes bidding into 'under_review' so hosts can unseal quotes.
 */
export const runTenderDeadlineScan = async (now = new Date()) => {
  try {
    const expiredTenders = await Tender.find({
      status: 'open',
      bidDeadline: { $lte: now },
    }).select('_id');

    if (expiredTenders.length === 0) {
      return { closedCount: 0 };
    }

    let closedCount = 0;

    for (const candidate of expiredTenders) {
      const closedTender = await Tender.findOneAndUpdate(
        { _id: candidate._id, status: 'open' },
        {
          $set: {
            status: 'under_review',
            closedAt: now,
          },
        },
        { new: true }
      );

      if (!closedTender) continue;
      closedCount++;

      await Notification.create({
        userId: closedTender.hostId,
        title: 'Tender Bidding Window Closed',
        message: `Bidding deadline passed for "${closedTender.title || 'your tender'}". Quotes are now ready for review.`,
        type: 'system',
      });

      emitToRoom(`user_${closedTender.hostId}`, 'notification', {
        title: 'Tender Bidding Window Closed',
        tenderId: closedTender._id,
        status: 'under_review',
      });

      await recordAuditLog({
        userId: closedTender.hostId,
        action: 'TENDER_AUTO_CLOSED',
        entityType: 'Tender',
        entityId: closedTender._id,
      });
    }

    if (closedCount > 0) {
      console.log(`[Tender Deadline Queue] Auto-closed ${closedCount} tender(s) into under_review`);
    }

    return { closedCount };
  } catch (error) {
    console.error('[Tender Deadline Queue] Execution error:', error.message);
    return { error: error.message };
  }
};

export const startTenderDeadlineJob = ({ intervalMs = 60000 } = {}) => {
  if (timer) {
    clearInterval(timer);
  }

  console.log(`[Tender Deadline Queue] Background job scheduled (interval: ${intervalMs / 1000}s)`);
  runTenderDeadlineScan();

  timer = setInterval(() => {
    runTenderDeadlineScan();
  }, intervalMs);

  return timer;
};

export const stopTenderDeadlineJob = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
    console.log('[Tender Deadline Queue] Background job stopped.');
  }
};

export default {
  runTenderDeadlineScan,
  startTenderDeadlineJob,
  stopTenderDeadlineJob,
};
