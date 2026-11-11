const router = require('express').Router();
const { requireAuth } = require('../../middleware/auth.middleware');
const { sendSuccess } = require('../../utils/apiResponse');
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
