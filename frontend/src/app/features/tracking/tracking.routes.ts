import { Routes } from '@angular/router';

export const TRACKING_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./live-map/live-map.component').then(m => m.LiveMapComponent) },
  { path: 'geofence', loadComponent: () => import('./geofence/geofence.component').then(m => m.GeofenceComponent) },
  { path: 'status', loadComponent: () => import('./vehicle-status/vehicle-status.component').then(m => m.VehicleStatusComponent) }
];
