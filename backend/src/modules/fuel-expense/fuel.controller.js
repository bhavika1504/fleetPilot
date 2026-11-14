const FuelLog = require('./fuel.model');
const { sendSuccess } = require('../../utils/apiResponse');

function buildQuery(req) {
  const query = {};
  if (req.query.vehicle) query.vehicle = req.query.vehicle;
  if (req.query.from || req.query.to) {
    query.date = {};
    if (req.query.from) query.date.$gte = new Date(req.query.from);
    if (req.query.to) {
      const end = new Date(req.query.to);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }
  return query;
}

async function list(req, res) {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await FuelLog.find(buildQuery(req))
    .populate('vehicle', 'registrationNumber plateNumber make model')
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Fuel logs loaded');
}

async function create(req, res) {
  const row = await FuelLog.create(req.body);
  const populated = await FuelLog.findById(row._id).populate('vehicle', 'registrationNumber plateNumber make model');
  return sendSuccess(res, populated, 'Fuel log created', 201);
}

async function get(req, res) {
  const row = await FuelLog.findById(req.params.id).populate('vehicle', 'registrationNumber plateNumber make model');
  if (!row) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
  return sendSuccess(res, row);
}

async function update(req, res) {
  const payload = { ...req.body };
  if (payload.liters !== undefined && payload.pricePerLiter !== undefined) {
    payload.totalCost = Number((Number(payload.liters) * Number(payload.pricePerLiter)).toFixed(2));
  }
  const row = await FuelLog.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true })
    .populate('vehicle', 'registrationNumber plateNumber make model');
  if (!row) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
  return sendSuccess(res, row, 'Fuel log updated');
}

async function remove(req, res) {
  const row = await FuelLog.findByIdAndDelete(req.params.id);
  if (!row) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
  return sendSuccess(res, null, 'Fuel log deleted');
}

module.exports = { list, create, get, update, remove };
