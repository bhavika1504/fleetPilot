const jwt = require('jsonwebtoken');
const { loadEnv } = require('../config/env');
function requireAuth(req, res, next) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ success: false, message: 'Authentication required' });
  try { req.user = jwt.verify(token, loadEnv().jwtSecret); next(); }
  catch { return res.status(401).json({ success: false, message: 'Invalid or expired token' }); }
}
module.exports = { requireAuth, authMiddleware: requireAuth };
