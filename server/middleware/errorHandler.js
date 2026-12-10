/**
 * Wraps an async Express route handler so rejected promises forward to errorHandler.
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

export function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  }
  return next();
}

export function errorHandler(err, req, res, _next) {
  const status = err.statusCode || 500;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd && status >= 500) {
    console.error('[Error]', err);
  }

  // Handle malformed JSON request bodies cleanly
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      error: 'Malformed JSON request body.',
    });
  }

  return res.status(status).json({
    success: false,
    error: status >= 500 && isProd ? 'Internal server error' : err.message || 'Unexpected error',
  });
}
