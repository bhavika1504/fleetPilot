import { Injectable } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { GeoLocation, NominatimResult, OsrmRouteResult } from './route-planner.model';

interface OsrmApiResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry: {
      type: string;
      coordinates: [number, number][];
    };
  }>;
}

@Injectable({ providedIn: 'root' })
export class RoutePlannerService {
  private externalHttp: HttpClient;

  constructor(httpBackend: HttpBackend) {
    // Bypass internal auth/error interceptors for public Nominatim & OSRM requests
    this.externalHttp = new HttpClient(httpBackend);
  }

  searchLocation(query: string): Observable<NominatimResult[]> {
    const q = encodeURIComponent(query.trim());
    return this.externalHttp.get<NominatimResult[]>(
      `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${q}`
    );
  }

  getRoute(waypoints: GeoLocation[]): Observable<OsrmRouteResult> {
    const coords = waypoints.map(w => `${w.lng},${w.lat}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`;
    return this.externalHttp.get<OsrmApiResponse>(url).pipe(
      map(res => {
        if (res.code !== 'Ok' || !res.routes || res.routes.length === 0) {
          throw new Error('No drivable route found between the selected locations.');
        }
        const route = res.routes[0];
        const geometry: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        return {
          distanceKm: Number((route.distance / 1000).toFixed(2)),
          durationMinutes: Math.round(route.duration / 60),
          geometry,
          waypoints
        };
      })
    );
  }

  optimizeStopOrder(start: GeoLocation, stops: GeoLocation[]): GeoLocation[] {
    if (stops.length <= 1) return [...stops];
    const remaining = [...stops];
    const ordered: GeoLocation[] = [];
    let current = start;

    while (remaining.length > 0) {
      let bestIndex = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = this.haversineKm(current, remaining[i]);
        if (d < bestDist) {
          bestDist = d;
          bestIndex = i;
        }
      }
      const [next] = remaining.splice(bestIndex, 1);
      ordered.push(next);
      current = next;
    }

    return ordered;
  }

  private haversineKm(a: GeoLocation, b: GeoLocation): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const lat1 = toRad(a.lat);
    const lat2 = toRad(b.lat);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
  }
}
