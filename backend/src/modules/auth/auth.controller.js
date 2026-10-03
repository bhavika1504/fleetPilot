const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('./user.model');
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
  const { name, email, password, phone, role } = req.body;
  if (!name || !email || !password || password.length < 8) { const e = new Error('Name, valid email, and password (at least 8 characters) are required'); e.status = 422; throw e; }
  if (role && !['manager', 'driver'].includes(role)) { const e = new Error('Invalid role'); e.status = 422; throw e; }
  const user = new User({ name, email, phone, role: role || 'manager', passwordHash: await bcrypt.hash(password, 12) });
  await user.save();
  const tokens = issueTokens(user);
  user.refreshTokenHash = hashToken(tokens.refreshToken);
  await user.save();
  return sendSuccess(res, { ...tokens, user: publicUser(user) }, 'Account created', 201);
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


