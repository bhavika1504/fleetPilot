const mongoose = require('mongoose');
const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  phone: { type: String, trim: true },
  role: { type: String, enum: ['admin', 'manager', 'driver'], default: 'manager' },
  refreshTokenHash: { type: String, select: false },
  active: { type: Boolean, default: true }
}, { timestamps: true });
module.exports = mongoose.models.User || mongoose.model('User', userSchema);

