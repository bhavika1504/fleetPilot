const FuelLog = require('./fuel.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

function buildQuery(req, scope) {
  const query = {};
  if (scope.isDriver) {
    if (req.query.vehicle) {
      query.vehicle = scope.vehicleIds.includes(String(req.query.vehicle)) ? req.query.vehicle : null;
    } else {
      query.vehicle = { $in: scope.vehicleIds };
    }
  } else if (req.query.vehicle) {
    query.vehicle = req.query.vehicle;
  }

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
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && scope.vehicleIds.length === 0) {
    return sendSuccess(res, [], 'Fuel logs loaded');
  }
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await FuelLog.find(buildQuery(req, scope))
    .populate('vehicle', 'registrationNumber plateNumber make model')
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Fuel logs loaded');
}

async function create(req, res) {
  const scope = await getDriverScope(req.user);
  const payload = { ...req.body };
  if (scope.isDriver) {
    if (!payload.vehicle && scope.vehicleIds.length > 0) payload.vehicle = scope.vehicleIds[0];
    if (!payload.vehicle || !scope.vehicleIds.includes(String(payload.vehicle))) {
      throw Object.assign(new Error('Access denied: drivers can only log fuel for their own assigned vehicle'), { status: 403 });
    }
  }
  const row = await FuelLog.create(payload);
  const populated = await FuelLog.findById(row._id).populate('vehicle', 'registrationNumber plateNumber make model');
  return sendSuccess(res, populated, 'Fuel log created', 201);
}

async function get(req, res) {
  const scope = await getDriverScope(req.user);
  const row = await FuelLog.findById(req.params.id).populate('vehicle', 'registrationNumber plateNumber make model');
  if (!row) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
  if (scope.isDriver && !scope.vehicleIds.includes(String(row.vehicle?._id || row.vehicle))) {
    throw Object.assign(new Error('Access denied: drivers can only view their own fuel logs'), { status: 403 });
  }
  return sendSuccess(res, row);
}

async function update(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver) {
    const existing = await FuelLog.findById(req.params.id).lean();
    if (!existing) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
    if (!scope.vehicleIds.includes(String(existing.vehicle))) {
      throw Object.assign(new Error('Access denied: drivers can only update their own fuel logs'), { status: 403 });
    }
    if (req.body.vehicle && !scope.vehicleIds.includes(String(req.body.vehicle))) {
      throw Object.assign(new Error('Access denied: cannot reassign fuel log to another vehicle'), { status: 403 });
    }
  }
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
  const scope = await getDriverScope(req.user);
  if (scope.isDriver) {
    const existing = await FuelLog.findById(req.params.id).lean();
    if (!existing) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
    if (!scope.vehicleIds.includes(String(existing.vehicle))) {
      throw Object.assign(new Error('Access denied: drivers can only delete their own fuel logs'), { status: 403 });
    }
  }
  const row = await FuelLog.findByIdAndDelete(req.params.id);
  if (!row) throw Object.assign(new Error('Fuel log not found'), { status: 404 });
  return sendSuccess(res, null, 'Fuel log deleted');
}

module.exports = { list, create, get, update, remove };
