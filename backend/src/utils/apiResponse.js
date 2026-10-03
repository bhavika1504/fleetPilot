function sendSuccess(res, data, message = 'OK', status = 200) {
  return res.status(status).json({ success: true, data, message });
}
function sendError(res, message, status = 400, details) {
  return res.status(status).json({ success: false, message, ...(details ? { details } : {}) });
}
module.exports = { sendSuccess, sendError };
