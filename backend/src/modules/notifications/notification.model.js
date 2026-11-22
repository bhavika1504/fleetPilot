const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['maintenance_due', 'trip_update', 'license_expiry', 'system'],
    default: 'system'
  },
  title: { type: String, required: true, trim: true },
  message: { type: String, required: true, trim: true },
  severity: { type: String, enum: ['danger', 'warning', 'info'], default: 'info' },
  route: { type: String, default: '/dashboard' },
  refKey: { type: String, required: true, trim: true },
  read: { type: Boolean, default: false },
  dismissed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

schema.index({ userId: 1, refKey: 1 }, { unique: true });

module.exports = mongoose.models.Notification || mongoose.model('Notification', schema);
