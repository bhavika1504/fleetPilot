const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  vehicle: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  category: {
    type: String,
    enum: ['toll', 'parking', 'repair', 'insurance', 'other'],
    default: 'other'
  },
  amount: { type: Number, required: true, min: 0 },
  date: { type: Date, required: true, default: Date.now },
  notes: { type: String, trim: true }
}, { timestamps: true });

module.exports = mongoose.models.Expense || mongoose.model('Expense', schema);
