const Vehicle = require('./vehicle.model');
const Driver = require('../drivers/driver.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

function normalizeVehiclePayload(body = {}) {
  const payload = { ...body };
  if (payload.registrationNumber && !payload.plateNumber) {
    payload.plateNumber = payload.registrationNumber;
  } else if (payload.plateNumber && !payload.registrationNumber) {
    payload.registrationNumber = payload.plateNumber;
  }
  return payload;
}

async function list(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && scope.vehicleIds.length === 0) {
    return sendSuccess(res, [], 'Vehicles loaded');
  }

  const query = {};
  if (scope.isDriver) query._id = { $in: scope.vehicleIds };
  if (req.query.status) query.status = req.query.status;
  const search = String(req.query.search || '').trim();
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = ['registrationNumber', 'plateNumber', 'make', 'model', 'type'].map(field => ({ [field]: regex }));
  }
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await Vehicle.find(query)
    .populate('driver', 'name licenseNumber status')
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Vehicles loaded');
}

async function create(req, res) {
  try {
    const vehicle = await Vehicle.create(normalizeVehiclePayload(req.body));
    return sendSuccess(res, vehicle, 'Vehicle created', 201);
  } catch (err) {
    if (err.code === 11000) {
      throw Object.assign(new Error('Vehicle with this registration number already exists'), { status: 409 });
    }
    throw err;
  }
}

async function get(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && !scope.vehicleIds.includes(String(req.params.id))) {
    throw Object.assign(new Error('Access denied: drivers can only view their own assigned vehicle'), { status: 403 });
  }
  const v = await Vehicle.findById(req.params.id).populate('driver', 'name licenseNumber phone status');
  if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
  return sendSuccess(res, v);
}

async function update(req, res) {
  try {
    const v = await Vehicle.findByIdAndUpdate(
      req.params.id,
      normalizeVehiclePayload(req.body),
      { new: true, runValidators: true }
    ).populate('driver', 'name licenseNumber status');
    if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
    return sendSuccess(res, v, 'Vehicle updated');
  } catch (err) {
    if (err.code === 11000) {
      throw Object.assign(new Error('Vehicle with this registration number already exists'), { status: 409 });
    }
    throw err;
  }
}

async function remove(req, res) {
  const v = await Vehicle.findByIdAndDelete(req.params.id);
  if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
  if (v.driver) {
    await Driver.findByIdAndUpdate(v.driver, { assignedVehicle: null });
  }
  return sendSuccess(res, null, 'Vehicle deleted');
}

module.exports = { list, create, get, update, remove };
