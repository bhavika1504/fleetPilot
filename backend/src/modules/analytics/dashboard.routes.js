const mongoose = require('mongoose');
const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');
const Vehicle = require('../vehicles/vehicle.model');
const Driver = require('../drivers/driver.model');
const Trip = require('../trips/trip.model');
const Maintenance = require('../maintenance/maintenance.model');

const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function toStatusCounts(rows, keys) {
  const counts = { total: 0 };
  for (const key of keys) counts[key] = 0;
  for (const row of rows) {
    const count = Number(row.count) || 0;
    counts.total += count;
    if (row._id) counts[row._id] = count;
  }
  return counts;
}

router.get('/summary', requireAuth, asyncHandler(async (req, res) => {
  const scope = await getDriverScope(req.user);

  if (scope.isDriver) {
    const vehicleObjectIds = scope.vehicleIds.map(id => new mongoose.Types.ObjectId(id));
    const driverObjectId = scope.driverId ? new mongoose.Types.ObjectId(scope.driverId) : null;

    const [vehicleRows, driverRows, tripRows, upcomingMaintenance] = await Promise.all([
      vehicleObjectIds.length
        ? Vehicle.aggregate([{ $match: { _id: { $in: vehicleObjectIds } } }, { $group: { _id: '$status', count: { $sum: 1 } } }])
        : Promise.resolve([]),
      driverObjectId
        ? Driver.aggregate([{ $match: { _id: driverObjectId } }, { $group: { _id: '$status', count: { $sum: 1 } } }])
        : Promise.resolve([]),
      driverObjectId
        ? Trip.aggregate([{ $match: { driver: driverObjectId } }, { $group: { _id: '$status', count: { $sum: 1 } } }])
        : Promise.resolve([]),
      vehicleObjectIds.length
        ? Maintenance.find({ vehicle: { $in: vehicleObjectIds }, status: { $in: ['scheduled', 'in_progress'] } })
            .populate('vehicle', 'registrationNumber plateNumber make model status')
            .sort({ scheduledDate: 1 })
            .limit(5)
            .lean()
        : Promise.resolve([])
    ]);

    return sendSuccess(res, {
      vehicles: toStatusCounts(vehicleRows, ['available', 'in_use', 'maintenance', 'inactive']),
      drivers: toStatusCounts(driverRows, ['available', 'on_duty', 'off_duty', 'inactive']),
      trips: toStatusCounts(tripRows, ['scheduled', 'in_progress', 'completed', 'cancelled']),
      upcomingMaintenance
    }, 'Dashboard summary loaded');
  }

  const [vehicleRows, driverRows, tripRows, upcomingMaintenance] = await Promise.all([
    Vehicle.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Driver.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Trip.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Maintenance.find({ status: { $in: ['scheduled', 'in_progress'] } })
      .populate('vehicle', 'registrationNumber plateNumber make model status')
      .sort({ scheduledDate: 1 })
      .limit(5)
      .lean()
  ]);

  return sendSuccess(res, {
    vehicles: toStatusCounts(vehicleRows, ['available', 'in_use', 'maintenance', 'inactive']),
    drivers: toStatusCounts(driverRows, ['available', 'on_duty', 'off_duty', 'inactive']),
    trips: toStatusCounts(tripRows, ['scheduled', 'in_progress', 'completed', 'cancelled']),
    upcomingMaintenance
  }, 'Dashboard summary loaded');
}));

module.exports = router;
