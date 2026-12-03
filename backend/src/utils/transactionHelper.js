import mongoose from 'mongoose';

/**
 * Executes a multi-document callback inside a MongoDB ACID transaction when supported
 * (replica sets / MongoDB Atlas). Falls back gracefully to non-session execution on
 * standalone local development mongod servers.
 */
export const runInTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isStandaloneUnsupported =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('sessions are not supported');

    if (isStandaloneUnsupported) {
      return await work(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
};

export default {
  runInTransaction,
};
