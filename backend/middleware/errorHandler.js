// A JSON 404 response keeps API consumers safe from HTML error pages.
function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Route not found' });
}

// The global error handler is the last safety layer for unexpected failures.
function errorHandler(err, req, res, next) {
  const safeStatus =
    Number(err && err.status) >= 400 && Number(err && err.status) < 600
      ? Number(err.status)
      : 500;

  console.error(err && err.message ? err.message : 'Unknown server error');

  if (res.headersSent) {
    return next(err);
  }

  return res.status(safeStatus).json({
    error: safeStatus === 500 ? 'Something went wrong' : err.message || 'Request failed',
  });
}

module.exports = {
  errorHandler,
  notFoundHandler,
};
