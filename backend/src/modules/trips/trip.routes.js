const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const controller = require('./trip.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.get('/', asyncHandler(controller.list));
router.post('/', requireRole('admin', 'manager'), asyncHandler(controller.create));
router.get('/:id', asyncHandler(controller.get));
router.put('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id/status', asyncHandler(controller.updateStatus));
router.delete('/:id', requireRole('admin', 'manager'), asyncHandler(controller.remove));

module.exports = router;
