import mongoose from 'mongoose';
import { verifyAccessToken } from '../utils/generateToken.js';
import User from '../models/User.js';
import Event from '../models/Event.js';
import EventStaff from '../models/EventStaff.js';

let io = null;

const extractCookieValue = (cookieHeader = '', key) => {
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === key) return decodeURIComponent(rest.join('='));
  }
  return null;
};

export const initSocket = (server) => {
  try {
    import('socket.io')
      .then(({ Server }) => {
        io = new Server(server, {
          cors: {
            origin: process.env.CLIENT_URL || 'http://localhost:5173',
            credentials: true,
          },
        });

        // Authenticate WebSocket connections with JWT access token
        io.use(async (socket, next) => {
          try {
            const authHeader = socket.handshake.headers?.authorization;
            const bearerToken =
              typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
                ? authHeader.split(' ')[1]
                : null;
            const rawToken =
              socket.handshake.auth?.token ||
              bearerToken ||
              extractCookieValue(socket.handshake.headers?.cookie, 'accessToken');

            if (!rawToken) {
              return next(new Error('Unauthorized: Authentication token required'));
            }

            const decoded = verifyAccessToken(rawToken);
            const user = await User.findById(decoded.id).select('_id role accountStatus tokenVersion');
            if (!user || user.accountStatus === 'suspended') {
              return next(new Error('Unauthorized: Invalid or suspended account'));
            }
            if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
              return next(new Error('Unauthorized: Token session revoked'));
            }

            socket.user = {
              id: user._id.toString(),
              role: user.role,
            };
            return next();
          } catch {
            return next(new Error('Unauthorized: Invalid or expired token'));
          }
        });

        io.on('connection', (socket) => {
          const authedUserId = socket.user.id;
          // Auto-join the authenticated user's own private notification room
          socket.join(`user_${authedUserId}`);
          console.log(`[Socket.IO] Connected authenticated client: ${socket.id} (user ${authedUserId})`);

          // Public event announcements room
          socket.on('join_event', (eventId) => {
            if (typeof eventId === 'string' && mongoose.Types.ObjectId.isValid(eventId)) {
              socket.join(`event_${eventId}`);
            }
          });

          // Staff gate telemetry room: restricted to assigned staff, event organizer, or super_admin
          socket.on('join_staff_event', async (eventId) => {
            try {
              if (typeof eventId !== 'string' || !mongoose.Types.ObjectId.isValid(eventId)) return;

              if (socket.user.role === 'super_admin') {
                socket.join(`event_${eventId}_staff`);
                return;
              }
              if (socket.user.role === 'organizer') {
                const ownsEvent = await Event.exists({ _id: eventId, organizerId: authedUserId });
                if (ownsEvent) socket.join(`event_${eventId}_staff`);
                return;
              }
              if (socket.user.role === 'staff') {
                const isAssigned = await EventStaff.exists({ eventId, userId: authedUserId });
                if (isAssigned) socket.join(`event_${eventId}_staff`);
              }
            } catch {
              // Ignore invalid ACL probes safely
            }
          });

          // Only permit self-room joins (prevents snooping on other users' private notifications)
          socket.on('join_user', (requestedUserId) => {
            if (String(requestedUserId) === authedUserId) {
              socket.join(`user_${authedUserId}`);
            }
          });

          socket.on('disconnect', () => {
            console.log(`[Socket.IO] Disconnected client: ${socket.id}`);
          });
        });

        console.log('[Socket.IO] Gateway initialized with JWT authentication & room ACL');
      })
      .catch(() => {
        console.warn('[Socket.IO] socket.io package not installed yet. Running in fallback mode.');
      });
  } catch (err) {
    console.warn(`[Socket.IO] Initialization skipped: ${err.message}`);
  }
};

export const getIO = () => io;

/**
 * Emit an event to a specific room or client safely
 */
export const emitToRoom = (room, eventName, data) => {
  if (io) {
    io.to(room).emit(eventName, data);
  } else {
    console.log(`[Socket.IO Fallback] Emit to [${room}] - ${eventName}:`, data);
  }
};

export default {
  initSocket,
  getIO,
  emitToRoom,
};
