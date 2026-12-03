import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/role.guard';

export const TRIP_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./trip-list/trip-list.component').then(m => m.TripListComponent) },
  {
    path: 'new',
    loadComponent: () => import('./trip-create/trip-create.component').then(m => m.TripCreateComponent),
    canActivate: [roleGuard],
    data: { roles: ['admin', 'manager'] }
  },
  { path: 'history', loadComponent: () => import('./trip-history/trip-history.component').then(m => m.TripHistoryComponent) },
  {
    path: ':id/edit',
    loadComponent: () => import('./trip-create/trip-create.component').then(m => m.TripCreateComponent),
    canActivate: [roleGuard],
    data: { roles: ['admin', 'manager'] }
  },
  { path: ':id', loadComponent: () => import('./trip-detail/trip-detail.component').then(m => m.TripDetailComponent) }
];
