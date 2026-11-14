const Expense = require('./expense.model');
const { sendSuccess } = require('../../utils/apiResponse');

function buildQuery(req) {
  const query = {};
  if (req.query.vehicle) query.vehicle = req.query.vehicle;
  if (req.query.category) query.category = req.query.category;
  if (req.query.from || req.query.to) {
    query.date = {};
    if (req.query.from) query.date.$gte = new Date(req.query.from);
    if (req.query.to) {
      const end = new Date(req.query.to);
      end.setHours(23, 59, 59, 999);
      query.date.$lte = end;
    }
  }
  return query;
}

async function list(req, res) {
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
  const rows = await Expense.find(buildQuery(req))
    .populate('vehicle', 'registrationNumber plateNumber make model')
    .sort({ date: -1, createdAt: -1 })
    .limit(limit)
    .lean();
  return sendSuccess(res, rows, 'Expenses loaded');
}

async function create(req, res) {
  const row = await Expense.create(req.body);
  const populated = await Expense.findById(row._id).populate('vehicle', 'registrationNumber plateNumber make model');
  return sendSuccess(res, populated, 'Expense created', 201);
}

async function get(req, res) {
  const row = await Expense.findById(req.params.id).populate('vehicle', 'registrationNumber plateNumber make model');
  if (!row) throw Object.assign(new Error('Expense not found'), { status: 404 });
  return sendSuccess(res, row);
}

async function update(req, res) {
  const row = await Expense.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
    .populate('vehicle', 'registrationNumber plateNumber make model');
  if (!row) throw Object.assign(new Error('Expense not found'), { status: 404 });
  return sendSuccess(res, row, 'Expense updated');
}

async function remove(req, res) {
  const row = await Expense.findByIdAndDelete(req.params.id);
  if (!row) throw Object.assign(new Error('Expense not found'), { status: 404 });
  return sendSuccess(res, null, 'Expense deleted');
}

module.exports = { list, create, get, update, remove };
