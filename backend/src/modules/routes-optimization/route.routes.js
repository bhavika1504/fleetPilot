const router = require('express').Router();
const { optimize } = require('./route.controller');
router.post('/optimize', (req, res, next) => { try { optimize(req, res); } catch (err) { next(err); } });
module.exports = router;
