const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const controller = require('./maintenance.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.get('/upcoming', asyncHandler(controller.upcoming));
router.get('/', asyncHandler(controller.list));
router.get('/:id', asyncHandler(controller.get));
router.post('/', requireRole('admin', 'manager'), asyncHandler(controller.create));
router.put('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id/status', requireRole('admin', 'manager'), asyncHandler(controller.updateStatus));
router.delete('/:id', requireRole('admin', 'manager'), asyncHandler(controller.remove));

module.exports = router;
