import ApiError from '../utils/apiError.js';
import { isProduction } from '../utils/envGuard.js';

export const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle malformed JSON bodies cleanly as 400 Bad Request
  if (err?.type === 'entity.parse.failed' || (err instanceof SyntaxError && err?.status === 400)) {
    error = new ApiError(400, 'Invalid JSON request payload');
  }

  // Handle Mongoose CastError (invalid ObjectId)
  if (err.name === 'CastError') {
    error = new ApiError(400, `Invalid ${err.path}: ${err.value}`);
  }

  // Handle Mongoose duplicate key error (code 11000)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    error = new ApiError(409, `Duplicate value entered for ${field}. Please use another value.`);
  }

  // Handle Mongoose validation errors
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((val) => val.message);
    error = new ApiError(400, 'Validation Error', messages);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = new ApiError(401, 'Invalid authentication token');
  }
  if (err.name === 'TokenExpiredError') {
    error = new ApiError(401, 'Authentication token expired');
  }

  const statusCode = error.statusCode || 500;
  const prod = isProduction();

  if (statusCode >= 500) {
    console.error('[API Error]', {
      method: req?.method,
      path: req?.originalUrl,
      statusCode,
      name: err?.name,
      message: err?.message,
      stack: err?.stack,
    });
  }

  const message =
    statusCode >= 500 && prod
      ? 'Internal Server Error'
      : error.message || 'Internal Server Error';
  const details =
    statusCode >= 500 && prod ? [] : error.error?.details || [];

  res.status(statusCode).json({
    success: false,
    message,
    data: null,
    error: {
      code: error.error?.code || 'INTERNAL_SERVER_ERROR',
      details,
    },
  });
};

export const notFound = (req, res, next) => {
  next(new ApiError(404, `Endpoint not found: ${req.method} ${req.originalUrl}`));
};

export default {
  errorHandler,
  notFound,
};
