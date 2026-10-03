function notFound(req, res) {
  res.status(404).json({ success: false, message: `No route for ${req.method} ${req.originalUrl}` });
}
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  const status = err.status || (err.name === 'ValidationError' ? 422 : err.name === 'CastError' ? 400 : 500);
  const message = status >= 500 ? 'An unexpected server error occurred' : err.message;
  if (process.env.NODE_ENV !== 'production') console.error(err);
  res.status(status).json({ success: false, message });
}
module.exports = { notFound, errorHandler };
