const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  origin: { type: String, required: true, trim: true },
  destination: { type: String, required: true, trim: true },
  driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', required: true },
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  scheduledStart: { type: Date, required: true },
  scheduledEnd: { type: Date, default: null },
  actualStart: { type: Date, default: null },
  actualEnd: { type: Date, default: null },
  distanceKm: { type: Number, min: 0, default: 0 },
  status: {
    type: String,
    enum: ['scheduled', 'in_progress', 'completed', 'cancelled'],
    default: 'scheduled'
  },
  notes: { type: String, trim: true }
}, { timestamps: true });

module.exports = mongoose.models.Trip || mongoose.model('Trip', schema);
