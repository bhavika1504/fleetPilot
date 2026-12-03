const Driver = require('./driver.model');
const Vehicle = require('../vehicles/vehicle.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

async function list(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && !scope.driverId) {
    return sendSuccess(res, [], 'Drivers loaded');
  }

  const query = {};
  if (scope.isDriver) query._id = scope.driverId;
  if (req.query.status) query.status = req.query.status;
  const search = String(req.query.search || '').trim();
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = ['name', 'licenseNumber', 'phone'].map(field => ({ [field]: regex }));
  }
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await Driver.find(query)
    .populate('assignedVehicle', 'registrationNumber plateNumber make model status')
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Drivers loaded');
}

async function create(req, res) {
  try {
    const driver = await Driver.create(req.body);
    return sendSuccess(res, driver, 'Driver created', 201);
  } catch (err) {
    if (err.code === 11000) {
      throw Object.assign(new Error('Driver with this license number already exists'), { status: 409 });
    }
    throw err;
  }
}

async function get(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && String(req.params.id) !== String(scope.driverId || '')) {
    throw Object.assign(new Error('Access denied: drivers can only view their own profile'), { status: 403 });
  }
  const driver = await Driver.findById(req.params.id).populate('assignedVehicle', 'registrationNumber plateNumber make model year status');
  if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 });
  return sendSuccess(res, driver);
}

async function update(req, res) {
  try {
    const driver = await Driver.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('assignedVehicle', 'registrationNumber plateNumber make model status');
    if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 });
    return sendSuccess(res, driver, 'Driver updated');
  } catch (err) {
    if (err.code === 11000) {
      throw Object.assign(new Error('Driver with this license number already exists'), { status: 409 });
    }
    throw err;
  }
}

async function assign(req, res) {
  const vehicleId = req.body.vehicleId !== undefined ? req.body.vehicleId : req.body.assignedVehicle;
  const driver = await Driver.findById(req.params.id);
  if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 });

  if (vehicleId) {
    const vehicle = await Vehicle.findById(vehicleId);
    if (!vehicle) throw Object.assign(new Error('Vehicle not found'), { status: 404 });
    if (vehicle.driver && String(vehicle.driver) !== String(driver._id)) {
      throw Object.assign(new Error('Vehicle is already assigned to another driver'), { status: 409 });
    }
    if (driver.assignedVehicle && String(driver.assignedVehicle) !== String(vehicle._id)) {
      await Vehicle.findByIdAndUpdate(driver.assignedVehicle, { driver: null });
    }
    driver.assignedVehicle = vehicle._id;
    await driver.save();
    vehicle.driver = driver._id;
    await vehicle.save();
  } else {
    if (driver.assignedVehicle) {
      await Vehicle.findByIdAndUpdate(driver.assignedVehicle, { driver: null });
    }
    driver.assignedVehicle = null;
    await driver.save();
  }

  const populated = await Driver.findById(driver._id).populate('assignedVehicle', 'registrationNumber plateNumber make model status');
  return sendSuccess(res, populated, vehicleId ? 'Vehicle assigned to driver' : 'Vehicle unassigned from driver');
}

async function remove(req, res) {
  const driver = await Driver.findByIdAndDelete(req.params.id);
  if (!driver) throw Object.assign(new Error('Driver not found'), { status: 404 });
  if (driver.assignedVehicle) {
    await Vehicle.findByIdAndUpdate(driver.assignedVehicle, { driver: null });
  }
  return sendSuccess(res, null, 'Driver deleted');
}

module.exports = { list, create, get, update, assign, remove };
