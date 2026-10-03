const Vehicle = require('./vehicle.model');
const { sendSuccess } = require('../../utils/apiResponse');
async function list(req, res) {
  const query = {};
  if (req.query.status) query.status = req.query.status;
  const search = String(req.query.search || '').trim();
  if (search) query.$or = ['plateNumber', 'make', 'model'].map(field => ({ [field]: new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await Vehicle.find(query).sort({ updatedAt: -1 }).limit(limit).lean();
  return sendSuccess(res, rows, 'Vehicles loaded');
}
async function create(req, res) { const vehicle = await Vehicle.create(req.body); return sendSuccess(res, vehicle, 'Vehicle created', 201); }
async function get(req, res) { const v = await Vehicle.findById(req.params.id).populate('driver documents'); if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 }); return sendSuccess(res, v); }
async function update(req, res) { const v = await Vehicle.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }); if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 }); return sendSuccess(res, v, 'Vehicle updated'); }
async function remove(req, res) { const v = await Vehicle.findByIdAndDelete(req.params.id); if (!v) throw Object.assign(new Error('Vehicle not found'), { status: 404 }); return sendSuccess(res, null, 'Vehicle deleted'); }
module.exports = { list, create, get, update, remove };
