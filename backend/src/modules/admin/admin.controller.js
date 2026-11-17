const bcrypt = require('bcryptjs');
const User = require('../auth/user.model');
const Vehicle = require('../vehicles/vehicle.model');
const Driver = require('../drivers/driver.model');
const Trip = require('../trips/trip.model');
const Maintenance = require('../maintenance/maintenance.model');
const { sendSuccess } = require('../../utils/apiResponse');

const VALID_ROLES = ['admin', 'manager', 'driver'];

function publicUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };
}

async function overview(req, res) {
  const [totalUsers, activeUsers, totalVehicles, totalDrivers] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ active: true }),
    Vehicle.countDocuments(),
    Driver.countDocuments()
  ]);
  return sendSuccess(res, { totalUsers, activeUsers, totalVehicles, totalDrivers }, 'Admin overview loaded');
}

async function listUsers(req, res) {
  const users = await User.find().select('-passwordHash -refreshTokenHash').sort({ createdAt: -1 }).lean();
  return sendSuccess(res, users, 'Users loaded');
}

async function createUser(req, res) {
  const { name, email, password, phone, role } = req.body;
  if (!name || !email || !password || String(password).length < 8) {
    throw Object.assign(new Error('Name, valid email, and password (at least 8 characters) are required'), { status: 422 });
  }
  const normalizedRole = role || 'manager';
  if (!VALID_ROLES.includes(normalizedRole)) {
    throw Object.assign(new Error('Invalid role'), { status: 422 });
  }
  try {
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      phone: phone ? String(phone).trim() : undefined,
      role: normalizedRole,
      passwordHash: await bcrypt.hash(password, 12),
      active: true
    });
    return sendSuccess(res, publicUser(user), 'User created', 201);
  } catch (err) {
    if (err.code === 11000) {
      throw Object.assign(new Error('A user with this email already exists'), { status: 409 });
    }
    throw err;
  }
}

async function updateUser(req, res) {
  const targetId = String(req.params.id);
  const currentUserId = String(req.user.sub);
  const { role, active, name, phone } = req.body;

  if (role !== undefined && !VALID_ROLES.includes(role)) {
    throw Object.assign(new Error('Invalid role'), { status: 422 });
  }
  if (targetId === currentUserId) {
    if (role !== undefined && role !== 'admin') {
      throw Object.assign(new Error('You cannot demote your own admin role'), { status: 400 });
    }
    if (active === false) {
      throw Object.assign(new Error('You cannot deactivate your own account'), { status: 400 });
    }
  }

  const updates = {};
  if (role !== undefined) updates.role = role;
  if (active !== undefined) updates.active = Boolean(active);
  if (name !== undefined) updates.name = String(name).trim();
  if (phone !== undefined) updates.phone = String(phone).trim();

  const user = await User.findByIdAndUpdate(targetId, updates, { new: true, runValidators: true })
    .select('-passwordHash -refreshTokenHash');
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return sendSuccess(res, user, 'User updated');
}

async function deleteUser(req, res) {
  if (String(req.params.id) === String(req.user.sub)) {
    throw Object.assign(new Error('You cannot delete your own account'), { status: 400 });
  }
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw Object.assign(new Error('User not found'), { status: 404 });
  return sendSuccess(res, null, 'User deleted');
}

async function activityLog(req, res) {
  const [users, vehicles, drivers, trips, maint] = await Promise.all([
    User.find().select('name email role createdAt updatedAt').sort({ updatedAt: -1 }).limit(15).lean(),
    Vehicle.find().select('registrationNumber plateNumber make model createdAt updatedAt').sort({ updatedAt: -1 }).limit(15).lean(),
    Driver.find().select('name licenseNumber status createdAt updatedAt').sort({ updatedAt: -1 }).limit(15).lean(),
    Trip.find().select('origin destination status createdAt updatedAt').sort({ updatedAt: -1 }).limit(15).lean(),
    Maintenance.find().select('type status createdAt updatedAt').sort({ updatedAt: -1 }).limit(15).lean()
  ]);

  const entries = [
    ...users.map(u => ({
      id: `user-${u._id}`,
      actor: u.name,
      action: u.updatedAt && u.createdAt && new Date(u.updatedAt).getTime() > new Date(u.createdAt).getTime() + 1000 ? 'Updated user' : 'Created user',
      target: `${u.email} (${u.role})`,
      timestamp: u.updatedAt || u.createdAt
    })),
    ...vehicles.map(v => ({
      id: `vehicle-${v._id}`,
      actor: 'System / Fleet',
      action: 'Vehicle record updated',
      target: `${v.registrationNumber || v.plateNumber} (${v.make} ${v.model})`,
      timestamp: v.updatedAt || v.createdAt
    })),
    ...drivers.map(d => ({
      id: `driver-${d._id}`,
      actor: d.name,
      action: 'Driver profile updated',
      target: `${d.licenseNumber} (${d.status})`,
      timestamp: d.updatedAt || d.createdAt
    })),
    ...trips.map(t => ({
      id: `trip-${t._id}`,
      actor: 'Dispatch',
      action: `Trip ${t.status}`,
      target: `${t.origin} → ${t.destination}`,
      timestamp: t.updatedAt || t.createdAt
    })),
    ...maint.map(m => ({
      id: `maint-${m._id}`,
      actor: 'Maintenance',
      action: `Service ${m.status}`,
      target: String(m.type || '').replace(/_/g, ' '),
      timestamp: m.updatedAt || m.createdAt
    }))
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const userFilter = String(req.query.user || '').trim().toLowerCase();
  const dateFilter = String(req.query.date || '').trim();

  const filtered = entries.filter(e => {
    if (userFilter && !e.actor.toLowerCase().includes(userFilter) && !e.target.toLowerCase().includes(userFilter)) {
      return false;
    }
    if (dateFilter && e.timestamp) {
      const isoDay = new Date(e.timestamp).toISOString().slice(0, 10);
      if (isoDay !== dateFilter) return false;
    }
    return true;
  }).slice(0, 50);

  return sendSuccess(res, filtered, 'Activity log loaded');
}

module.exports = { overview, listUsers, createUser, updateUser, deleteUser, activityLog };
