const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  type: {
    type: String,
    enum: ['oil_change', 'tyre', 'brake', 'inspection', 'repair', 'other'],
    default: 'oil_change'
  },
  description: { type: String, trim: true },
  scheduledDate: { type: Date, required: true },
  completedDate: { type: Date, default: null },
  cost: { type: Number, min: 0, default: 0 },
  status: {
    type: String,
    enum: ['scheduled', 'in_progress', 'completed'],
    default: 'scheduled'
  },
  notes: { type: String, trim: true }
}, { timestamps: true });

module.exports = mongoose.models.Maintenance || mongoose.model('Maintenance', schema);
