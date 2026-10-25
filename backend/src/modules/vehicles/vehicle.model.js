const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  registrationNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
  plateNumber: { type: String, uppercase: true, trim: true },
  make: { type: String, required: true, trim: true },
  model: { type: String, required: true, trim: true },
  year: { type: Number, min: 1950, max: 2100 },
  type: { type: String, default: 'truck', trim: true },
  fuelType: { type: String, enum: ['diesel', 'petrol', 'electric', 'hybrid', 'cng'], default: 'diesel', trim: true },
  status: { type: String, enum: ['available', 'in_use', 'maintenance', 'inactive'], default: 'available' },
  capacity: Number,
  currentOdometer: { type: Number, default: 0, min: 0 },
  driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
  documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }]
}, { timestamps: true });

schema.pre('validate', function syncRegistrationAndPlate(next) {
  if (this.registrationNumber && !this.plateNumber) {
    this.plateNumber = this.registrationNumber;
  } else if (this.plateNumber && !this.registrationNumber) {
    this.registrationNumber = this.plateNumber;
  }
  next();
});

module.exports = mongoose.models.Vehicle || mongoose.model('Vehicle', schema);
