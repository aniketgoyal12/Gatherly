import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import routes from './routes/index.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import { apiLimiter } from './middleware/rateLimiter.js';

export const parseAllowedOrigins = (rawOrigins = process.env.CLIENT_URL) => {
  const value = (rawOrigins || 'http://localhost:5173').trim();
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

export const createCorsOriginValidator = (rawOrigins) => {
  return (origin, callback) => {
    // Allow non-browser / server-to-server requests (Razorpay webhooks, curl, health probes)
    if (!origin) {
      return callback(null, true);
    }

    const allowed = parseAllowedOrigins(rawOrigins ?? process.env.CLIENT_URL);
    const normalizedOrigin = origin.trim().replace(/\/+$/, '');
    if (allowed.includes(normalizedOrigin) || allowed.includes('*')) {
      return callback(null, true);
    }

    return callback(new Error(`Origin '${origin}' not allowed by CORS`));
  };
};

const app = express();

// Trust first reverse-proxy hop (Render / Railway / Nginx) for accurate rate-limit client IPs
app.set('trust proxy', 1);

// Security HTTP headers (allow cross-origin image rendering for uploaded banners)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// Multi-origin CORS allowlist for React frontend deployments
app.use(
  cors({
    origin: createCorsOriginValidator(),
    credentials: true,
  })
);

// Request loggers & parsers (preserve raw JSON bytes for webhook HMAC verification)
app.use(morgan('dev'));
app.use(
  express.json({
    limit: '16kb',
    verify: (req, _res, buf) => {
      if (buf && buf.length > 0) {
        req.rawBody = buf.toString('utf8');
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '16kb' }));
app.use(cookieParser());

// Serve locally stored fallback uploads when Cloudinary is not configured
app.use('/uploads', express.static(path.resolve('uploads')));

// Global API Rate Limiter
app.use('/api', apiLimiter);

// Mount central API router
app.use('/api/v1', routes);

// 404 & Centralized Error Handlers
app.use(notFound);
app.use(errorHandler);

export default app;
