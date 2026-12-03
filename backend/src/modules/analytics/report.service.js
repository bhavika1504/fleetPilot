const Vehicle = require('../vehicles/vehicle.model');
const Driver = require('../drivers/driver.model');
const Trip = require('../trips/trip.model');
const Maintenance = require('../maintenance/maintenance.model');
const FuelLog = require('../fuel-expense/fuel.model');
const Expense = require('../fuel-expense/expense.model');
const { getDriverScope } = require('../../utils/driverScope');
const { loadEnv } = require('../../config/env');

function round2(n) {
  return Number((Number(n) || 0).toFixed(2));
}

function refId(ref) {
  if (!ref) return '';
  return typeof ref === 'string' ? ref : String(ref._id || '');
}

async function buildFleetSnapshot(reqUser, rangeDays = 30) {
  const days = Math.min(365, Math.max(1, Number(rangeDays) || 30));
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const scope = await getDriverScope(reqUser);

  const vehicleQuery = scope.isDriver ? { _id: { $in: scope.vehicleIds } } : {};
  const driverQuery = scope.isDriver ? { _id: scope.driverId || null } : {};
  const tripQuery = scope.isDriver
    ? { driver: scope.driverId || null, scheduledStart: { $gte: since } }
    : { scheduledStart: { $gte: since } };
  const maintQuery = scope.isDriver
    ? { vehicle: { $in: scope.vehicleIds }, scheduledDate: { $gte: since } }
    : { scheduledDate: { $gte: since } };
  const fuelQuery = scope.isDriver
    ? { vehicle: { $in: scope.vehicleIds }, date: { $gte: since } }
    : { date: { $gte: since } };
  const expQuery = scope.isDriver
    ? { vehicle: { $in: scope.vehicleIds }, date: { $gte: since } }
    : { date: { $gte: since } };

  const [vehicles, drivers, trips, maintenance, fuelLogs, expenses] = await Promise.all([
    scope.isDriver && scope.vehicleIds.length === 0 ? Promise.resolve([]) : Vehicle.find(vehicleQuery).lean(),
    scope.isDriver && !scope.driverId ? Promise.resolve([]) : Driver.find(driverQuery).lean(),
    scope.isDriver && !scope.driverId ? Promise.resolve([]) : Trip.find(tripQuery).lean(),
    scope.isDriver && scope.vehicleIds.length === 0 ? Promise.resolve([]) : Maintenance.find(maintQuery).lean(),
    scope.isDriver && scope.vehicleIds.length === 0 ? Promise.resolve([]) : FuelLog.find(fuelQuery).lean(),
    scope.isDriver && scope.vehicleIds.length === 0 ? Promise.resolve([]) : Expense.find(expQuery).lean()
  ]);

  const vehicleMap = new Map();
  for (const v of vehicles) {
    vehicleMap.set(String(v._id), {
      vehicleId: String(v._id),
      label: `${v.registrationNumber || v.plateNumber || ''} · ${v.make || ''} ${v.model || ''}`.trim(),
      type: v.type || 'truck',
      fuelType: v.fuelType || 'diesel',
      status: v.status || 'available',
      trips: 0,
      completedTrips: 0,
      distanceKm: 0,
      fuelLiters: 0,
      fuelCost: 0,
      maintenanceCost: 0,
      otherExpenses: 0,
      totalCost: 0,
      costPerKm: 0,
      kmPerLiter: 0
    });
  }

  let totalDistanceKm = 0;
  let completedTrips = 0;
  for (const t of trips) {
    const dist = Number(t.distanceKm) || 0;
    totalDistanceKm += dist;
    if (t.status === 'completed') completedTrips += 1;
    const row = vehicleMap.get(refId(t.vehicle));
    if (row) {
      row.trips += 1;
      if (t.status === 'completed') row.completedTrips += 1;
      row.distanceKm = round2(row.distanceKm + dist);
    }
  }

  let totalFuelLiters = 0;
  let totalFuelCost = 0;
  for (const f of fuelLogs) {
    const liters = Number(f.liters) || 0;
    const cost = Number(f.totalCost ?? (liters * (Number(f.pricePerLiter) || 0))) || 0;
    totalFuelLiters += liters;
    totalFuelCost += cost;
    const row = vehicleMap.get(refId(f.vehicle));
    if (row) {
      row.fuelLiters = round2(row.fuelLiters + liters);
      row.fuelCost = round2(row.fuelCost + cost);
    }
  }

  let totalMaintenanceCost = 0;
  let upcomingMaintenanceCount = 0;
  let overdueMaintenanceCount = 0;
  const nowMs = Date.now();
  for (const m of maintenance) {
    const cost = Number(m.cost) || 0;
    totalMaintenanceCost += cost;
    if (m.status !== 'completed') {
      upcomingMaintenanceCount += 1;
      if (m.scheduledDate && new Date(m.scheduledDate).getTime() < nowMs) {
        overdueMaintenanceCount += 1;
      }
    }
    const row = vehicleMap.get(refId(m.vehicle));
    if (row) {
      row.maintenanceCost = round2(row.maintenanceCost + cost);
    }
  }

  let totalOtherExpenses = 0;
  for (const e of expenses) {
    const cost = Number(e.amount) || 0;
    totalOtherExpenses += cost;
    const row = vehicleMap.get(refId(e.vehicle));
    if (row) {
      row.otherExpenses = round2(row.otherExpenses + cost);
    }
  }

  const perVehicle = Array.from(vehicleMap.values()).map(v => {
    const totalCost = round2(v.fuelCost + v.maintenanceCost + v.otherExpenses);
    return {
      ...v,
      totalCost,
      costPerKm: v.distanceKm > 0 ? round2(totalCost / v.distanceKm) : 0,
      kmPerLiter: v.fuelLiters > 0 && v.distanceKm > 0 ? round2(v.distanceKm / v.fuelLiters) : 0
    };
  });

  const totalOperatingCost = round2(totalFuelCost + totalMaintenanceCost + totalOtherExpenses);
  const fleetCostPerKm = totalDistanceKm > 0 ? round2(totalOperatingCost / totalDistanceKm) : 0;
  const avgEfficiencyKmPerL = totalFuelLiters > 0 && totalDistanceKm > 0 ? round2(totalDistanceKm / totalFuelLiters) : 0;

  const anomalies = [];
  for (const v of perVehicle) {
    if (fleetCostPerKm > 0 && v.costPerKm > fleetCostPerKm * 1.35) {
      anomalies.push({
        severity: 'warning',
        title: `High cost/km on ${v.label}`,
        detail: `₹${v.costPerKm}/km vs average ₹${fleetCostPerKm}/km.`
      });
    }
    if (v.kmPerLiter > 0 && v.kmPerLiter < 6) {
      anomalies.push({
        severity: 'warning',
        title: `Low fuel efficiency on ${v.label}`,
        detail: `${v.kmPerLiter} km/L over ${v.distanceKm} km.`
      });
    }
  }
  if (overdueMaintenanceCount > 0) {
    anomalies.push({
      severity: 'danger',
      title: `${overdueMaintenanceCount} overdue maintenance item(s)`,
      detail: 'Scheduled service date has passed; schedule inspection immediately.'
    });
  }

  const thirtyDaysAhead = nowMs + 30 * 24 * 60 * 60 * 1000;
  const expiringLicenses = drivers.filter(d => d.licenseExpiry && new Date(d.licenseExpiry).getTime() <= thirtyDaysAhead).length;
  if (expiringLicenses > 0) {
    anomalies.push({
      severity: 'warning',
      title: `${expiringLicenses} driver license(s) expiring soon or expired`,
      detail: 'Renew driving license records within 30 days to avoid compliance gaps.'
    });
  }

  return {
    scope: scope.isDriver ? 'driver' : 'fleet',
    rangeDays: days,
    generatedAt: new Date().toISOString(),
    totals: {
      vehicles: vehicles.length,
      drivers: drivers.length,
      trips: trips.length,
      completedTrips,
      distanceKm: round2(totalDistanceKm),
      fuelLiters: round2(totalFuelLiters),
      fuelCost: round2(totalFuelCost),
      maintenanceCost: round2(totalMaintenanceCost),
      otherExpenses: round2(totalOtherExpenses),
      totalOperatingCost,
      fleetCostPerKm,
      avgEfficiencyKmPerL,
      upcomingMaintenanceCount,
      overdueMaintenanceCount
    },
    perVehicle,
    anomalies
  };
}

function generateFallbackInsights(snapshot, question = '') {
  const t = snapshot.totals;
  const scopeLabel = snapshot.scope === 'driver' ? 'your vehicle and trips' : 'your fleet';
  const sortedByCost = [...snapshot.perVehicle].sort((a, b) => b.totalCost - a.totalCost);
  const topCostVehicle = sortedByCost[0];

  const summary = t.trips === 0 && t.totalOperatingCost === 0
    ? `No trips or expenses were recorded for ${scopeLabel} in the last ${snapshot.rangeDays} days. Log trips, fuel, and maintenance records to unlock deeper trend analysis.`
    : `Over the last ${snapshot.rangeDays} days, ${scopeLabel} covered ${t.distanceKm} km across ${t.trips} trip(s) (${t.completedTrips} completed) with ₹${t.totalOperatingCost} in operating costs (₹${t.fleetCostPerKm}/km).`;

  const highlights = [
    `Fuel spend: ₹${t.fuelCost} (${t.fuelLiters} L${t.avgEfficiencyKmPerL ? `, avg ${t.avgEfficiencyKmPerL} km/L` : ''})`,
    `Maintenance spend: ₹${t.maintenanceCost} across ${t.upcomingMaintenanceCount} active/upcoming item(s)`,
    topCostVehicle
      ? `Highest spend vehicle: ${topCostVehicle.label} (₹${topCostVehicle.totalCost})`
      : 'No per-vehicle cost breakdown available yet'
  ];

  const recommendations = [];
  if (t.overdueMaintenanceCount > 0) {
    recommendations.push(`Prioritize ${t.overdueMaintenanceCount} overdue maintenance service(s) to reduce breakdown risk and fuel waste.`);
  }
  if (snapshot.anomalies.some(a => a.title.includes('High cost/km'))) {
    recommendations.push('Audit high cost/km vehicles for fuel economy drops, tire pressure, or route inefficiencies.');
  }
  if (t.fuelCost > t.maintenanceCost * 2 && t.fuelCost > 0) {
    recommendations.push('Fuel accounts for the majority of spend — use the Route Planner optimizer on multi-stop trips to cut distance.');
  }
  if (recommendations.length === 0) {
    recommendations.push('Operating metrics look balanced; continue logging odometer readings on fuel fill-ups to improve efficiency tracking.');
  }

  let answer = '';
  if (question) {
    const q = question.toLowerCase();
    if (q.includes('fuel') || q.includes('efficiency') || q.includes('mileage')) {
      answer = `Total fuel spend is ₹${t.fuelCost} for ${t.fuelLiters} L over ${t.distanceKm} km` +
        (t.avgEfficiencyKmPerL ? ` (average ${t.avgEfficiencyKmPerL} km/L).` : '.');
    } else if (q.includes('maintenance') || q.includes('service')) {
      answer = `Maintenance cost in the last ${snapshot.rangeDays} days is ₹${t.maintenanceCost}. There are ${t.upcomingMaintenanceCount} pending/upcoming service items (${t.overdueMaintenanceCount} overdue).`;
    } else if (q.includes('cost') || q.includes('expensive') || q.includes('spend')) {
      answer = topCostVehicle
        ? `Total operating cost is ₹${t.totalOperatingCost} (₹${t.fleetCostPerKm}/km). Highest-cost vehicle is ${topCostVehicle.label} at ₹${topCostVehicle.totalCost}.`
        : `Total operating cost is ₹${t.totalOperatingCost}.`;
    } else {
      answer = `${summary} ${highlights.join('. ')}.`;
    }
  }

  return {
    mode: 'statistical',
    summary,
    highlights,
    recommendations,
    ...(question ? { answer } : {})
  };
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return JSON.parse(cleaned.slice(start, end + 1));
}

async function generateAiInsights(snapshot, question = '') {
  const { geminiApiKey, geminiModel } = loadEnv();
  const fallback = generateFallbackInsights(snapshot, question);

  if (!geminiApiKey) {
    return fallback;
  }

  const promptPayload = {
    scope: snapshot.scope,
    rangeDays: snapshot.rangeDays,
    totals: snapshot.totals,
    topVehicles: snapshot.perVehicle.slice(0, 10),
    anomalies: snapshot.anomalies
  };

  const systemInstruction = question
    ? `You are FleetPilot AI, a concise fleet operations analyst. Answer the user's question ONLY using the provided JSON fleet metrics (currency is INR ₹). Respond strictly as JSON with keys: "answer" (string, 2-4 concise sentences), "summary" (1 sentence), "highlights" (array of up to 3 short strings), "recommendations" (array of up to 3 short strings).`
    : `You are FleetPilot AI, a concise fleet operations analyst. Analyze the provided JSON fleet metrics (currency is INR ₹) and respond strictly as JSON with keys: "summary" (2 concise sentences), "highlights" (array of 3 short data-backed bullet strings), "recommendations" (array of 3 actionable bullet strings).`;

  const userPrompt = question
    ? `Question: ${question}\n\nMetrics JSON:\n${JSON.stringify(promptPayload)}`
    : `Analyze this fleet snapshot:\n${JSON.stringify(promptPayload)}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': geminiApiKey
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: `${systemInstruction}\n\n${userPrompt}` }]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json'
        }
      }),
      signal: AbortSignal.timeout(12000)
    });

    if (!response.ok) {
      return { ...fallback, fallbackReason: `Gemini API returned HTTP ${response.status}` };
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = extractJsonObject(text);
    if (!parsed) {
      return { ...fallback, fallbackReason: 'Could not parse Gemini JSON response' };
    }

    return {
      mode: 'gemini',
      model: geminiModel,
      summary: String(parsed.summary || fallback.summary),
      highlights: Array.isArray(parsed.highlights) && parsed.highlights.length ? parsed.highlights.map(String) : fallback.highlights,
      recommendations: Array.isArray(parsed.recommendations) && parsed.recommendations.length ? parsed.recommendations.map(String) : fallback.recommendations,
      ...(question ? { answer: String(parsed.answer || fallback.answer || fallback.summary) } : {})
    };
  } catch (err) {
    return { ...fallback, fallbackReason: 'Using statistical fallback (Gemini unreachable)' };
  }
}

module.exports = {
  buildFleetSnapshot,
  generateAiInsights,
  generateFallbackInsights
};
