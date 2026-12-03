const { sendSuccess } = require('../../utils/apiResponse');
const { buildFleetSnapshot, generateAiInsights } = require('./report.service');

async function overview(req, res) {
  const days = req.query.days || 30;
  const snapshot = await buildFleetSnapshot(req.user, days);
  return sendSuccess(res, snapshot, 'Analytics overview loaded');
}

async function fuelEfficiency(req, res) {
  const days = req.query.days || 30;
  const snapshot = await buildFleetSnapshot(req.user, days);
  return sendSuccess(res, {
    rangeDays: snapshot.rangeDays,
    avgEfficiencyKmPerL: snapshot.totals.avgEfficiencyKmPerL,
    vehicles: snapshot.perVehicle.map(v => ({
      vehicleId: v.vehicleId,
      label: v.label,
      distanceKm: v.distanceKm,
      fuelLiters: v.fuelLiters,
      kmPerLiter: v.kmPerLiter
    }))
  }, 'Fuel efficiency loaded');
}

async function costPerKm(req, res) {
  const days = req.query.days || 30;
  const snapshot = await buildFleetSnapshot(req.user, days);
  return sendSuccess(res, {
    rangeDays: snapshot.rangeDays,
    fleetCostPerKm: snapshot.totals.fleetCostPerKm,
    vehicles: snapshot.perVehicle.map(v => ({
      vehicleId: v.vehicleId,
      label: v.label,
      distanceKm: v.distanceKm,
      totalCost: v.totalCost,
      costPerKm: v.costPerKm
    }))
  }, 'Cost per km loaded');
}

async function aiInsights(req, res) {
  const days = req.query.days || 30;
  const snapshot = await buildFleetSnapshot(req.user, days);
  const ai = await generateAiInsights(snapshot);
  return sendSuccess(res, { snapshot, ai }, 'AI analytics insights generated');
}

async function aiAsk(req, res) {
  const question = String(req.body?.question || '').trim();
  if (!question) {
    throw Object.assign(new Error('Please enter a question for FleetPilot AI'), { status: 422 });
  }
  const days = req.body?.days || req.query.days || 30;
  const snapshot = await buildFleetSnapshot(req.user, days);
  const ai = await generateAiInsights(snapshot, question);
  return sendSuccess(res, { snapshot, ai }, 'AI answer generated');
}

module.exports = { overview, fuelEfficiency, costPerKm, aiInsights, aiAsk };
