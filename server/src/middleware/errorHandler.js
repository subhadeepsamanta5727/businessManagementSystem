export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || (err.name === 'ValidationError' ? 400 : err.code === 11000 ? 409 : 500);
  const message =
    err.code === 11000
      ? `Duplicate value for ${Object.keys(err.keyPattern || {}).join(', ') || 'unique field'}`
      : err.message || 'Internal server error';

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    message,
    ...(process.env.NODE_ENV === 'development' && status >= 500 ? { stack: err.stack } : {}),
  });
}
