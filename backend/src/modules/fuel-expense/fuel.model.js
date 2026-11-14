const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  date: { type: Date, required: true, default: Date.now },
  liters: { type: Number, required: true, min: 0 },
  pricePerLiter: { type: Number, required: true, min: 0 },
  totalCost: { type: Number, min: 0 },
  odometer: { type: Number, min: 0, default: 0 },
  notes: { type: String, trim: true }
}, { timestamps: true });

schema.pre('validate', function computeTotal(next) {
  if (this.liters != null && this.pricePerLiter != null) {
    this.totalCost = Number((Number(this.liters) * Number(this.pricePerLiter)).toFixed(2));
  }
  next();
});

module.exports = mongoose.models.FuelLog || mongoose.model('FuelLog', schema);
