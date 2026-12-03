const Location = require('./location.model');
const Geofence = require('./geofence.model');
const { sendSuccess } = require('../../utils/apiResponse');
const { getDriverScope } = require('../../utils/driverScope');
const asyncHandler = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

async function listLocations(req, res) {
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && scope.vehicleIds.length === 0) {
    return sendSuccess(res, []);
  }
  const query = scope.isDriver ? { vehicle: { $in: scope.vehicleIds } } : {};
  const rows = await Location.find(query).populate('vehicle', 'registrationNumber plateNumber make model').lean();
  const data = rows.map(x => {
    const plate = x.vehicle?.registrationNumber || x.vehicle?.plateNumber;
    return { vehicleId: String(x.vehicle?._id || x.vehicle), plate, plateNumber: plate, lat: x.latitude, lng: x.longitude, speed: x.speed, heading: x.heading, status: x.status, lastUpdated: x.recordedAt };
  });
  return sendSuccess(res, data);
}

async function updateLocation(req, res) {
  const { vehicleId, latitude, longitude, speed = 0, heading = 0 } = req.body;
  if (!vehicleId || !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw Object.assign(new Error('vehicleId and valid latitude/longitude are required'), { status: 422 });
  }
  const scope = await getDriverScope(req.user);
  if (scope.isDriver && !scope.vehicleIds.includes(String(vehicleId))) {
    throw Object.assign(new Error('Access denied: drivers can only update their own assigned vehicle location'), { status: 403 });
  }
  const status = speed > 2 ? 'moving' : speed > 0 ? 'idle' : 'stopped';
  const location = await Location.findOneAndUpdate(
    { vehicle: vehicleId },
    { vehicle: vehicleId, latitude, longitude, speed, heading, status, recordedAt: new Date() },
    { new: true, upsert: true, runValidators: true }
  );
  const payload = { vehicleId: String(vehicleId), lat: location.latitude, lng: location.longitude, speed: location.speed, heading: location.heading, status, lastUpdated: location.recordedAt };
  req.app.get('io')?.emit('vehicle:location', payload);
  return sendSuccess(res, payload, 'Location updated');
}

async function listGeofences(req, res) {
  const rows = await Geofence.find().sort({ createdAt: -1 }).lean();
  return sendSuccess(res, rows.map(row => ({ ...row, id: String(row._id) })));
}
async function createGeofence(req, res) {
  const row = await Geofence.create({ ...req.body, createdBy: req.user.sub });
  return sendSuccess(res, { ...row.toObject(), id: String(row._id) }, 'Geofence created', 201);
}
async function updateGeofence(req, res) {
  const row = await Geofence.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!row) throw Object.assign(new Error('Geofence not found'), { status: 404 });
  return sendSuccess(res, row);
}
async function deleteGeofence(req, res) {
  const row = await Geofence.findByIdAndDelete(req.params.id);
  if (!row) throw Object.assign(new Error('Geofence not found'), { status: 404 });
  return sendSuccess(res, null, 'Geofence deleted');
}

module.exports = {
  listLocations: asyncHandler(listLocations),
  updateLocation: asyncHandler(updateLocation),
  listGeofences: asyncHandler(listGeofences),
  createGeofence: asyncHandler(createGeofence),
  updateGeofence: asyncHandler(updateGeofence),
  deleteGeofence: asyncHandler(deleteGeofence)
};
