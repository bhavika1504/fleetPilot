function requireRole(...roles) {
  return (req, res, next) => req.user && roles.includes(req.user.role)
    ? next()
    : res.status(req.user ? 403 : 401).json({ success: false, message: 'You do not have permission to perform this action' });
}
module.exports = { requireRole, authorize: requireRole };
