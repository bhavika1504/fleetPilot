const mongoose = require('mongoose');
const schema = new mongoose.Schema({ vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true, unique: true }, latitude: { type: Number, required: true }, longitude: { type: Number, required: true }, speed: { type: Number, default: 0 }, heading: { type: Number, default: 0 }, status: { type: String, enum: ['moving', 'idle', 'stopped'], default: 'stopped' }, recordedAt: { type: Date, default: Date.now } }, { timestamps: true });
schema.index({ recordedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });
module.exports = mongoose.models.Location || mongoose.model('Location', schema);
