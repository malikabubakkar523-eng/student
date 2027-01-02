export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  const errName = err?.name || '';
  const errMsg = String(err?.message || '');
  const isDbOffline =
    errName === 'MongooseError' ||
    errName === 'MongoNetworkError' ||
    errName === 'MongoServerSelectionError' ||
    errMsg.includes('buffering timed out') ||
    errMsg.includes('before initial connection is complete') ||
    errMsg.includes('Client must be connected');

  if (isDbOffline) {
    console.warn('[server] Database offline:', errMsg);
    return res.status(503).json({
      ok: false,
      error: 'Database is not connected. Configure MONGODB_URI to enable live backend storage.',
    });
  }

  const statusCode = err.statusCode || (err.code === 11000 ? 409 : 500);
  const message =
    err.code === 11000
      ? 'A record with this unique identifier or email already exists.'
      : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error('[server-error]', err?.message || err);
  }

  return res.status(statusCode).json({
    ok: false,
    error: message,
  });
}
