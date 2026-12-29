import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.originalUrl} does not exist.`,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON',
      message: 'Request body contains invalid JSON.',
    });
  }

  if (err?.name === 'ValidationError') {
    const details = Object.values(err.errors || {}).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: 'Validation failed',
      message: details[0]?.message || 'Database validation failed.',
      details,
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      error: 'Conflict',
      message: 'A record with this unique identifier already exists.',
    });
  }

  const status = err?.status || err?.statusCode || 500;
  const isProd = env.isProduction;

  if (!env.isTest && status >= 500) {
    console.error('[EDMO360 API Error]', err);
  }

  return res.status(status).json({
    error: status >= 500 ? 'Internal server error' : err.name || 'Request error',
    message: isProd && status >= 500 ? 'An unexpected error occurred.' : err.message || 'Request failed.',
  });
}
