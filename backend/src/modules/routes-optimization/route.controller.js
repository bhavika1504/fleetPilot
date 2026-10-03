const { optimizeRoute } = require('./optimizer.service');
const { sendSuccess } = require('../../utils/apiResponse');
function optimize(req, res) { return sendSuccess(res, optimizeRoute(req.body.stops, req.body.options), 'Route optimized'); }
module.exports = { optimize };
