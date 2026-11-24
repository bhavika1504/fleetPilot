const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { optimize } = require('./route.controller');
router.post('/optimize', requireAuth, (req, res, next) => { try { optimize(req, res); } catch (err) { next(err); } });
module.exports = router;
