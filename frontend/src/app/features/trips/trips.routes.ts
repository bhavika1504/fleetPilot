import { Routes } from '@angular/router';

export const TRIP_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./trip-list/trip-list.component').then(m => m.TripListComponent) },
  { path: 'new', loadComponent: () => import('./trip-create/trip-create.component').then(m => m.TripCreateComponent) },
  { path: 'history', loadComponent: () => import('./trip-history/trip-history.component').then(m => m.TripHistoryComponent) }
];
