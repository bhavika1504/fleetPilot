const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { requireRole } = require('../../middleware/role.middleware');
const controller = require('./driver.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.get('/', asyncHandler(controller.list));
router.get('/:id', asyncHandler(controller.get));
router.post('/', requireRole('admin', 'manager'), asyncHandler(controller.create));
router.put('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id', requireRole('admin', 'manager'), asyncHandler(controller.update));
router.patch('/:id/assign', requireRole('admin', 'manager'), asyncHandler(controller.assign));
router.delete('/:id', requireRole('admin', 'manager'), asyncHandler(controller.remove));

module.exports = router;
