const Notification = require('./notification.model');
const Maintenance = require('../maintenance/maintenance.model');
const Driver = require('../drivers/driver.model');
const Trip = require('../trips/trip.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');

async function syncAutoAlerts(reqUser) {
  const userId = reqUser.sub;
  const scope = await getDriverScope(reqUser);
  const now = Date.now();
  const sevenDaysAhead = new Date(now + 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAhead = new Date(now + 30 * 24 * 60 * 60 * 1000);

  const maintQuery = { status: { $in: ['scheduled', 'in_progress'] }, scheduledDate: { $lte: sevenDaysAhead } };
  const driverQuery = { licenseExpiry: { $lte: thirtyDaysAhead } };
  const tripQuery = { status: 'in_progress' };

  if (scope.isDriver) {
    maintQuery.vehicle = { $in: scope.vehicleIds };
    driverQuery._id = scope.driverId || null;
    tripQuery.driver = scope.driverId || null;
  }

  const [maintRows, driverRows, tripRows] = await Promise.all([
    scope.isDriver && scope.vehicleIds.length === 0
      ? Promise.resolve([])
      : Maintenance.find(maintQuery).populate('vehicle', 'registrationNumber plateNumber').lean(),
    scope.isDriver && !scope.driverId
      ? Promise.resolve([])
      : Driver.find(driverQuery).lean(),
    scope.isDriver && !scope.driverId
      ? Promise.resolve([])
      : Trip.find(tripQuery).lean()
  ]);

  const candidates = [];

  for (const m of maintRows) {
    const ts = new Date(m.scheduledDate).getTime();
    const plate = m.vehicle?.registrationNumber || m.vehicle?.plateNumber || 'Vehicle';
    const overdue = ts < now;
    candidates.push({
      refKey: `maintenance-${m._id}`,
      type: 'maintenance_due',
      title: overdue ? `Overdue Maintenance: ${plate}` : `Maintenance Due Soon: ${plate}`,
      message: `${String(m.type || 'service').replace(/_/g, ' ')} scheduled for ${new Date(m.scheduledDate).toLocaleDateString()}.`,
      severity: overdue ? 'danger' : 'warning',
      route: '/maintenance',
      createdAt: m.scheduledDate || new Date()
    });
  }

  for (const d of driverRows) {
    const ts = new Date(d.licenseExpiry).getTime();
    const expired = ts < now;
    candidates.push({
      refKey: `license-${d._id}`,
      type: 'license_expiry',
      title: expired ? `Expired License: ${d.name}` : `License Expiring Soon: ${d.name}`,
      message: `License ${d.licenseNumber} ${expired ? 'expired' : 'expires'} on ${new Date(d.licenseExpiry).toLocaleDateString()}.`,
      severity: expired ? 'danger' : 'warning',
      route: '/drivers',
      createdAt: d.licenseExpiry || new Date()
    });
  }

  for (const t of tripRows) {
    candidates.push({
      refKey: `trip-${t._id}`,
      type: 'trip_update',
      title: `Active Trip: ${t.origin} → ${t.destination}`,
      message: 'Trip is currently in progress.',
      severity: 'info',
      route: `/trips/${t._id}`,
      createdAt: t.actualStart || t.scheduledStart || new Date()
    });
  }

  candidates.push({
    refKey: 'system-ready',
    type: 'system',
    title: 'FleetPilot Monitoring Active',
    message: 'Automated checks for maintenance due and driver license expiry are up to date.',
    severity: 'info',
    route: '/dashboard',
    createdAt: new Date()
  });

  if (candidates.length > 0) {
    await Notification.bulkWrite(
      candidates.map(c => ({
        updateOne: {
          filter: { userId, refKey: c.refKey },
          update: {
            $setOnInsert: {
              userId,
              refKey: c.refKey,
              type: c.type,
              title: c.title,
              message: c.message,
              severity: c.severity,
              route: c.route,
              read: false,
              dismissed: false,
              createdAt: c.createdAt
            }
          },
          upsert: true
        }
      }))
    );
  }
}

async function list(req, res) {
  await syncAutoAlerts(req.user);
  const rows = await Notification.find({ userId: req.user.sub, dismissed: false })
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, rows, 'Notifications loaded');
}

async function markRead(req, res) {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.sub },
    { read: true },
    { new: true }
  );
  if (!doc) throw Object.assign(new Error('Notification not found'), { status: 404 });
  return sendSuccess(res, doc, 'Notification marked as read');
}

async function markAllRead(req, res) {
  await Notification.updateMany(
    { userId: req.user.sub, dismissed: false, read: false },
    { read: true }
  );
  return sendSuccess(res, null, 'All notifications marked as read');
}

async function remove(req, res) {
  const doc = await Notification.findOneAndUpdate(
    { _id: req.params.id, userId: req.user.sub },
    { dismissed: true, read: true },
    { new: true }
  );
  if (!doc) throw Object.assign(new Error('Notification not found'), { status: 404 });
  return sendSuccess(res, null, 'Notification dismissed');
}

module.exports = { list, markRead, markAllRead, remove };
