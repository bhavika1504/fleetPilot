const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const controller = require('./admin.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth, requireRole('admin'));
router.get('/overview', asyncHandler(controller.overview));
router.get('/users', asyncHandler(controller.listUsers));
router.post('/users', asyncHandler(controller.createUser));
router.patch('/users/:id', asyncHandler(controller.updateUser));
router.delete('/users/:id', asyncHandler(controller.deleteUser));
router.get('/activity', asyncHandler(controller.activityLog));

module.exports = router;
