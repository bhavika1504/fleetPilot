const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('./user.model');
const Driver = require('../drivers/driver.model');
const Vehicle = require('../vehicles/vehicle.model');
const { loadEnv } = require('../../config/env');
const { sendSuccess } = require('../../utils/apiResponse');

const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
function publicUser(user) { return { _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role }; }
function issueTokens(user) {
  const secret = loadEnv().jwtSecret;
  const accessToken = jwt.sign({ sub: String(user._id), role: user.role, email: user.email }, secret, { expiresIn: '15m' });
  const refreshToken = jwt.sign({ sub: String(user._id), type: 'refresh' }, secret, { expiresIn: '7d' });
  return { accessToken, refreshToken };
}

async function register(req, res) {
  const { name, email, password, phone, role, licenseNumber, licenseExpiry, vehicle } = req.body;
  if (!name || !email || !password || password.length < 8) {
    const e = new Error('Name, valid email, and password (at least 8 characters) are required');
    e.status = 422;
    throw e;
  }

  const normalizedRole = role || 'driver';
  if (!['driver', 'manager'].includes(normalizedRole)) {
    const e = new Error('Invalid role');
    e.status = 422;
    throw e;
  }

  const hasVehiclePayload = Boolean(
    vehicle && (vehicle.registrationNumber || vehicle.plateNumber || vehicle.make || vehicle.model || vehicle.type)
  );
  const hasDriverProfilePayload = Boolean(licenseNumber || licenseExpiry || hasVehiclePayload);

  if (normalizedRole === 'driver' && hasDriverProfilePayload) {
    const regNo = String(vehicle?.registrationNumber || vehicle?.plateNumber || '').trim();
    const make = String(vehicle?.make || '').trim();
    const model = String(vehicle?.model || '').trim();
    if (!licenseNumber || !licenseExpiry || !regNo || !make || !model) {
      const e = new Error('Driver registration requires license number, license expiry, vehicle registration number, make, and model');
      e.status = 422;
      throw e;
    }
  }

  let user;
  let createdDriver = null;
  let createdVehicle = null;

  try {
    user = new User({
      name,
      email,
      phone,
      role: normalizedRole,
      passwordHash: await bcrypt.hash(password, 12)
    });
    await user.save();

    if (normalizedRole === 'driver' && hasDriverProfilePayload) {
      const regNo = String(vehicle.registrationNumber || vehicle.plateNumber).trim().toUpperCase();
      createdDriver = await Driver.create({
        user: user._id,
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        phone: phone ? String(phone).trim() : undefined,
        licenseNumber: String(licenseNumber).trim().toUpperCase(),
        licenseExpiry: new Date(licenseExpiry),
        status: 'available'
      });

      createdVehicle = await Vehicle.create({
        registrationNumber: regNo,
        plateNumber: regNo,
        make: String(vehicle.make).trim(),
        model: String(vehicle.model).trim(),
        year: vehicle.year ? Number(vehicle.year) : new Date().getFullYear(),
        type: String(vehicle.type || 'truck').trim().toLowerCase(),
        fuelType: String(vehicle.fuelType || 'diesel').trim().toLowerCase(),
        capacity: vehicle.capacity !== undefined && vehicle.capacity !== '' ? Number(vehicle.capacity) : undefined,
        currentOdometer: vehicle.currentOdometer !== undefined && vehicle.currentOdometer !== '' ? Number(vehicle.currentOdometer) : 0,
        status: 'available',
        driver: createdDriver._id
      });

      createdDriver.assignedVehicle = createdVehicle._id;
      await createdDriver.save();
    }

    const tokens = issueTokens(user);
    user.refreshTokenHash = hashToken(tokens.refreshToken);
    await user.save();

    return sendSuccess(
      res,
      {
        ...tokens,
        user: publicUser(user),
        ...(createdDriver ? { driver: createdDriver } : {}),
        ...(createdVehicle ? { vehicle: createdVehicle } : {})
      },
      'Account created',
      201
    );
  } catch (err) {
    // Roll back partial records if creating driver/vehicle fails
    if (createdVehicle?._id) await Vehicle.findByIdAndDelete(createdVehicle._id).catch(() => {});
    if (createdDriver?._id) await Driver.findByIdAndDelete(createdDriver._id).catch(() => {});
    if (user?._id && !user.isNew) await User.findByIdAndDelete(user._id).catch(() => {});

    if (err.code === 11000) {
      const key = Object.keys(err.keyPattern || {})[0] || '';
      let msg = 'An account with these details already exists';
      if (key === 'email') msg = 'An account with this email already exists';
      else if (key === 'licenseNumber') msg = 'A driver with this license number already exists';
      else if (key === 'registrationNumber' || key === 'plateNumber') msg = 'A vehicle with this registration number already exists';
      throw Object.assign(new Error(msg), { status: 409 });
    }
    throw err;
  }
}

async function login(req, res) {
  const user = await User.findOne({ email: String(req.body.email || '').toLowerCase(), active: true }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(req.body.password || '', user.passwordHash))) { const e = new Error('Email or password is incorrect'); e.status = 401; throw e; }
  const tokens = issueTokens(user);
  user.refreshTokenHash = hashToken(tokens.refreshToken);
  await user.save();
  return sendSuccess(res, { ...tokens, user: publicUser(user) }, 'Signed in');
}

async function refresh(req, res) {
  let payload;
  try { payload = jwt.verify(req.body.refreshToken, loadEnv().jwtSecret); } catch { const e = new Error('Invalid or expired refresh token'); e.status = 401; throw e; }
  if (payload.type !== 'refresh') { const e = new Error('Invalid refresh token'); e.status = 401; throw e; }
  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || user.refreshTokenHash !== hashToken(req.body.refreshToken)) { const e = new Error('Refresh token has been revoked'); e.status = 401; throw e; }
  const tokens = issueTokens(user);
  user.refreshTokenHash = hashToken(tokens.refreshToken);
  await user.save();
  return sendSuccess(res, { ...tokens, user: publicUser(user) }, 'Session refreshed');
}

async function logout(req, res) {
  const token = req.body.refreshToken;
  if (token) {
    try {
      const payload = jwt.verify(token, loadEnv().jwtSecret);
      const user = await User.findById(payload.sub).select('+refreshTokenHash');
      if (user && user.refreshTokenHash === hashToken(token)) { user.refreshTokenHash = undefined; await user.save(); }
    } catch { /* Logout is idempotent, including for expired tokens. */ }
  }
  return sendSuccess(res, null, 'Signed out');
}

module.exports = { register, login, refresh, logout };
