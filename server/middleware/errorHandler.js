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

  if (!isProd) {
    console.error('[Error]', err);
  }

  res.status(status).json({
    success: false,
    error: status >= 500 && isProd ? 'Internal server error' : err.message || 'Unexpected error',
  });
}
