const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const controller = require('./notification.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.get('/', asyncHandler(controller.list));
router.patch('/read-all', asyncHandler(controller.markAllRead));
router.patch('/:id/read', asyncHandler(controller.markRead));
router.delete('/:id', asyncHandler(controller.remove));

module.exports = router;
