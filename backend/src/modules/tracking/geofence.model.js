const mongoose = require('mongoose');
const schema = new mongoose.Schema({ name: { type: String, required: true, trim: true }, type: { type: String, enum: ['circle', 'rectangle'], required: true }, coordinates: { type: mongoose.Schema.Types.Mixed, required: true }, alertType: { type: String, enum: ['enter', 'exit', 'both'], default: 'exit' }, active: { type: Boolean, default: true }, createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } }, { timestamps: true });
module.exports = mongoose.models.Geofence || mongoose.model('Geofence', schema);
