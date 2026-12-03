const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  licenseNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
  licenseExpiry: { type: Date, required: true },
  phone: { type: String, trim: true },
  status: {
    type: String,
    enum: ['available', 'on_duty', 'off_duty', 'inactive'],
    default: 'available'
  },
  assignedVehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', default: null }
}, { timestamps: true });

module.exports = mongoose.models.Driver || mongoose.model('Driver', schema);
