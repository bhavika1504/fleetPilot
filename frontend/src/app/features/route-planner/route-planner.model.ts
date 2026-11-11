export interface GeoLocation {
  label: string;
  lat: number;
  lng: number;
}

export interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

export interface RouteStopField {
  id: number;
  query: string;
  location: GeoLocation | null;
  suggestions: NominatimResult[];
  searching: boolean;
  noResults: boolean;
}

export interface OsrmRouteResult {
  distanceKm: number;
  durationMinutes: number;
  geometry: [number, number][];
  waypoints: GeoLocation[];
}
