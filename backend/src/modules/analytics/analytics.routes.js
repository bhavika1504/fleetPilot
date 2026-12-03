const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const controller = require('./analytics.controller');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use(requireAuth);
router.get('/overview', asyncHandler(controller.overview));
router.get('/reports', asyncHandler(controller.overview));
router.get('/fuel-efficiency', asyncHandler(controller.fuelEfficiency));
router.get('/cost-per-km', asyncHandler(controller.costPerKm));
router.get('/ai-insights', asyncHandler(controller.aiInsights));
router.post('/ai-ask', asyncHandler(controller.aiAsk));

module.exports = router;
