const Trip = require('./trip.model');
const Driver = require('../drivers/driver.model');
const Vehicle = require('../vehicles/vehicle.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

const VALID_STATUSES = ['scheduled', 'in_progress', 'completed', 'cancelled'];
const FINISHED_STATUSES = new Set(['completed', 'cancelled']);

async function assertAvailableDriver(driverId) {
  const driver = await Driver.findById(driverId);
  if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 });
  if (driver.status !== 'available') {
    throw Object.assign(new Error('Only drivers with status "available" can be assigned to a trip'), { status: 409 });
  }
  return driver;
}

async function assertAvailableVehicle(vehicleId) {
  const vehicle = await Vehicle.findById(vehicleId);
  if (!vehicle) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
  if (vehicle.status !== 'available') {
    throw Object.assign(new Error('Only vehicles with status "available" can be assigned to a trip'), { status: 409 });
  }
  return vehicle;
}

async function syncResourcesForStatus(trip, status) {
  if (status === 'in_progress') {
    await Promise.all([
      Driver.findByIdAndUpdate(trip.driver, { status: 'on_duty' }),
      Vehicle.findByIdAndUpdate(trip.vehicle, { status: 'in_use' })
    ]);
  } else if (FINISHED_STATUSES.has(status)) {
    await Promise.all([
      Driver.findByIdAndUpdate(trip.driver, { status: 'available' }),
      Vehicle.findByIdAndUpdate(trip.vehicle, { status: 'available' })
    ]);
  }
}

function populateTrip(query) {
  return query
    .populate('driver', 'name licenseNumber phone status')
    .populate('vehicle', 'registrationNumber plateNumber make model status');
}

async function list(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && !scope.driverId) {
    return sendSuccess(res, [], 'Trips loaded');
  }

  const query = {};
  if (scope.isDriver) query.driver = scope.driverId;
  if (req.query.status) query.status = req.query.status;
  const search = String(req.query.search || '').trim();
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = ['origin', 'destination', 'notes'].map(field => ({ [field]: regex }));
  }
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await populateTrip(Trip.find(query))
    .sort({ scheduledStart: -1, updatedAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Trips loaded');
}

async function create(req, res) {
  const { driver: driverId, vehicle: vehicleId } = req.body;
  if (!driverId || !vehicleId) {
    throw Object.assign(new Error('Driver and vehicle are required'), { status: 422 });
  }
  await assertAvailableDriver(driverId);
  await assertAvailableVehicle(vehicleId);

  const payload = { ...req.body };
  if (payload.status === 'in_progress' && !payload.actualStart) {
    payload.actualStart = new Date();
  }
  const trip = await Trip.create(payload);
  if (trip.status === 'in_progress') {
    await syncResourcesForStatus(trip, 'in_progress');
  }
  const populated = await populateTrip(Trip.findById(trip._id));
  return sendSuccess(res, populated, 'Trip created', 201);
}

async function get(req, res) {
  const scope = await getDriverScope(req.user);
  const trip = await populateTrip(Trip.findById(req.params.id));
  if (!trip) throw Object.assign(new Error('Trip not found'), { status: 404 });
  if (scope.isDriver && String(trip.driver?._id || trip.driver) !== String(scope.driverId || '')) {
    throw Object.assign(new Error('Access denied: drivers can only view their own trips'), { status: 403 });
  }
  return sendSuccess(res, trip);
}

async function update(req, res) {
  const trip = await Trip.findById(req.params.id);
  if (!trip) throw Object.assign(new Error('Trip not found'), { status: 404 });

  const scope = await getDriverScope(req.user);
  if (scope.isDriver && String(trip.driver) !== String(scope.driverId || '')) {
    throw Object.assign(new Error('Access denied: drivers can only update their own trips'), { status: 403 });
  }

  if (req.body.driver && String(req.body.driver) !== String(trip.driver)) {
    await assertAvailableDriver(req.body.driver);
  }
  if (req.body.vehicle && String(req.body.vehicle) !== String(trip.vehicle)) {
    await assertAvailableVehicle(req.body.vehicle);
  }

  const editableFields = ['origin', 'destination', 'driver', 'vehicle', 'scheduledStart', 'scheduledEnd', 'distanceKm', 'notes'];
  for (const field of editableFields) {
    if (req.body[field] !== undefined) {
      trip[field] = req.body[field];
    }
  }
  await trip.save();
  const populated = await populateTrip(Trip.findById(trip._id));
  return sendSuccess(res, populated, 'Trip updated');
}

async function updateStatus(req, res) {
  const nextStatus = req.body?.status;
  if (!VALID_STATUSES.includes(nextStatus)) {
    throw Object.assign(new Error(`Invalid status. Must be one of: ${VALID_STATUSES.join(', ')}`), { status: 422 });
  }

  const trip = await Trip.findById(req.params.id);
  if (!trip) throw Object.assign(new Error('Trip not found'), { status: 404 });

  const scope = await getDriverScope(req.user);
  if (scope.isDriver && String(trip.driver) !== String(scope.driverId || '')) {
    throw Object.assign(new Error('Access denied: drivers can only update their own trips'), { status: 403 });
  }

  if (FINISHED_STATUSES.has(trip.status) && nextStatus !== trip.status) {
    throw Object.assign(new Error(`Cannot change status of a ${trip.status} trip`), { status: 409 });
  }

  if (nextStatus === 'in_progress' && trip.status === 'scheduled') {
    trip.actualStart = trip.actualStart || new Date();
  } else if (nextStatus === 'completed' && !trip.actualEnd) {
    trip.actualEnd = new Date();
  }

  trip.status = nextStatus;
  await trip.save();
  await syncResourcesForStatus(trip, nextStatus);

  const populated = await populateTrip(Trip.findById(trip._id));
  return sendSuccess(res, populated, 'Trip status updated');
}

async function remove(req, res) {
  const trip = await Trip.findByIdAndDelete(req.params.id);
  if (!trip) throw Object.assign(new Error('Trip not found'), { status: 404 });
  if (trip.status === 'in_progress') {
    await syncResourcesForStatus(trip, 'cancelled');
  }
  return sendSuccess(res, null, 'Trip deleted');
}

module.exports = { list, create, get, update, updateStatus, remove };
