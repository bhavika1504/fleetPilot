const Maintenance = require('./maintenance.model');
const Vehicle = require('../vehicles/vehicle.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

const VALID_STATUSES = ['scheduled', 'in_progress', 'completed'];

function populateMaintenance(query) {
  return query.populate('vehicle', 'registrationNumber plateNumber make model status');
}

async function syncVehicleStatus(vehicleId, status) {
  if (status === 'in_progress') {
    await Vehicle.findByIdAndUpdate(vehicleId, { status: 'maintenance' });
  } else if (status === 'completed') {
    await Vehicle.findByIdAndUpdate(vehicleId, { status: 'available' });
  }
}

async function list(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && scope.vehicleIds.length === 0) {
    return sendSuccess(res, [], 'Maintenance records loaded');
  }
  const query = {};
  if (scope.isDriver) query.vehicle = { $in: scope.vehicleIds };
  if (req.query.status) query.status = req.query.status;
  const search = String(req.query.search || '').trim();
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = ['type', 'description', 'notes'].map(field => ({ [field]: regex }));
  }
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await populateMaintenance(Maintenance.find(query))
    .sort({ scheduledDate: 1, updatedAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Maintenance records loaded');
}

async function upcoming(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && scope.vehicleIds.length === 0) {
    return sendSuccess(res, [], 'Upcoming maintenance loaded');
  }
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const query = {
    status: 'scheduled',
    scheduledDate: { $gte: now, $lte: nextWeek }
  };
  if (scope.isDriver) query.vehicle = { $in: scope.vehicleIds };
  const rows = await populateMaintenance(Maintenance.find(query))
    .sort({ scheduledDate: 1 })
    .lean();
  return sendSuccess(res, rows, 'Upcoming maintenance loaded');
}

async function create(req, res) {
  const vehicleId = req.body.vehicle;
  if (!vehicleId) throw Object.assign(new Error('Vehicle is required'), { status: 422 });
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
  if (vehicle.status === 'in_use') {
    throw Object.assign(new Error('Cannot schedule maintenance for a vehicle that is currently in_use'), { status: 409 });
  }

  const record = await Maintenance.create(req.body);
  if (record.status === 'in_progress') {
    await syncVehicleStatus(record.vehicle, 'in_progress');
  }
  const populated = await populateMaintenance(Maintenance.findById(record._id));
  return sendSuccess(res, populated, 'Maintenance scheduled', 201);
}

async function get(req, res) {
  const scope = await getDriverScope(req.user);
  const record = await populateMaintenance(Maintenance.findById(req.params.id));
  if (!record) throw Object.assign(new Error('Maintenance record not found'), { status: 404 });
  if (scope.isDriver && !scope.vehicleIds.includes(String(record.vehicle?._id || record.vehicle))) {
    throw Object.assign(new Error('Access denied: drivers can only view maintenance for their own vehicle'), { status: 403 });
  }
  return sendSuccess(res, record);
}

async function update(req, res) {
  const record = await Maintenance.findById(req.params.id);
  if (!record) throw Object.assign(new Error('Maintenance record not found'), { status: 404 });

  if (req.body.vehicle && String(req.body.vehicle) !== String(record.vehicle)) {
    const vehicle = await Vehicle.findById(req.body.vehicle);
    if (!vehicle) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
    if (vehicle.status === 'in_use') {
      throw Object.assign(new Error('Cannot schedule maintenance for a vehicle that is currently in_use'), { status: 409 });
    }
  }

  const editable = ['vehicle', 'type', 'description', 'scheduledDate', 'completedDate', 'cost', 'notes'];
  for (const field of editable) {
    if (req.body[field] !== undefined) record[field] = req.body[field];
  }
  await record.save();
  const populated = await populateMaintenance(Maintenance.findById(record._id));
  return sendSuccess(res, populated, 'Maintenance updated');
}

async function updateStatus(req, res) {
  const nextStatus = req.body?.status;
  if (!VALID_STATUSES.includes(nextStatus)) {
    throw Object.assign(new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`), { status: 422 });
  }
  const record = await Maintenance.findById(req.params.id);
  if (!record) throw Object.assign(new Error('Maintenance record not found'), { status: 404 });

  if (nextStatus === 'completed' && !record.completedDate) {
    record.completedDate = new Date();
  }
  record.status = nextStatus;
  await record.save();
  await syncVehicleStatus(record.vehicle, nextStatus);

  const populated = await populateMaintenance(Maintenance.findById(record._id));
  return sendSuccess(res, populated, 'Maintenance status updated');
}

async function remove(req, res) {
  const record = await Maintenance.findByIdAndDelete(req.params.id);
  if (!record) throw Object.assign(new Error('Maintenance record not found'), { status: 404 });
  if (record.status === 'in_progress') {
    await syncVehicleStatus(record.vehicle, 'completed');
  }
  return sendSuccess(res, null, 'Maintenance deleted');
}

module.exports = { list, upcoming, create, get, update, updateStatus, remove };
