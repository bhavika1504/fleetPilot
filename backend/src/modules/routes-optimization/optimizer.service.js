const EARTH_RADIUS_KM = 6371.0088;
function haversine(a, b) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(b.latitude - a.latitude), dLon = rad(b.longitude - a.longitude);
  const lat1 = rad(a.latitude), lat2 = rad(b.latitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}
function validateStops(stops) {
  if (!Array.isArray(stops) || stops.length < 2 || stops.length > 50) throw Object.assign(new Error('Provide between 2 and 50 stops'), { status: 422 });
  stops.forEach((stop, i) => {
    if (!Number.isFinite(Number(stop.latitude)) || !Number.isFinite(Number(stop.longitude)) || Math.abs(stop.latitude) > 90 || Math.abs(stop.longitude) > 180) {
      throw Object.assign(new Error(`Stop ${i + 1} must have valid latitude and longitude`), { status: 422 });
    }
  });
}
function routeDistance(route, stops) {
  let distance = 0;
  for (let i = 1; i < route.length; i++) distance += haversine(stops[route[i - 1]], stops[route[i]]);
  return distance;
}
function optimizeRoute(stops, options = {}) {
  validateStops(stops);
  const startIndex = Number.isInteger(options.startIndex) && options.startIndex >= 0 && options.startIndex < stops.length ? options.startIndex : 0;
  const remaining = new Set(stops.map((_, i) => i)); remaining.delete(startIndex);
  const route = [startIndex];
  while (remaining.size) {
    const last = route[route.length - 1];
    let nearest = -1, nearestDistance = Infinity;
    for (const candidate of remaining) {
      const d = haversine(stops[last], stops[candidate]);
      if (d < nearestDistance) { nearest = candidate; nearestDistance = d; }
    }
    route.push(nearest); remaining.delete(nearest);
  }
  // Improve the open route with 2-opt while preserving the requested origin.
  let improved = true, passes = 0;
  while (improved && passes++ < stops.length * 2) {
    improved = false;
    for (let i = 1; i < route.length - 1; i++) for (let k = i + 1; k < route.length; k++) {
      const candidate = [...route.slice(0, i), ...route.slice(i, k + 1).reverse(), ...route.slice(k + 1)];
      if (routeDistance(candidate, stops) + 1e-9 < routeDistance(route, stops)) { route.splice(0, route.length, ...candidate); improved = true; }
    }
  }
  const distanceKm = routeDistance(route, stops);
  const speedKmh = Math.max(1, Number(options.averageSpeedKmh) || 40);
  const costPerKm = Math.max(0, Number(options.costPerKm) || 0);
  const durationMinutes = Math.round(distanceKm / speedKmh * 60);
  return { order: route, stops: route.map(index => ({ ...stops[index], index })), distanceKm: Number(distanceKm.toFixed(2)), durationMinutes, estimatedCost: Number((distanceKm * costPerKm).toFixed(2)), method: 'nearest-neighbour-2-opt' };
}
module.exports = { haversine, optimizeRoute, validateStops };
