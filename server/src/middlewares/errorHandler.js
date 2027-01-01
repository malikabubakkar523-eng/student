export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || (err.code === 11000 ? 409 : 500);
  const message =
    err.code === 11000
      ? 'A record with this unique identifier or email already exists.'
      : err.message || 'Internal server error';

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[server-error]', err);
  }

  res.status(statusCode).json({
    ok: false,
    error: message,
  });
}
