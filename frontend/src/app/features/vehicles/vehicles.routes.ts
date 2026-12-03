import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/role.guard';

export const VEHICLE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./vehicle-list/vehicle-list.component').then(m => m.VehicleListComponent) },
  {
    path: 'new',
    loadComponent: () => import('./vehicle-form/vehicle-form.component').then(m => m.VehicleFormComponent),
    canActivate: [roleGuard],
    data: { roles: ['admin', 'manager'] }
  },
  { path: ':id', loadComponent: () => import('./vehicle-detail/vehicle-detail.component').then(m => m.VehicleDetailComponent) },
  {
    path: ':id/edit',
    loadComponent: () => import('./vehicle-form/vehicle-form.component').then(m => m.VehicleFormComponent),
    canActivate: [roleGuard],
    data: { roles: ['admin', 'manager'] }
  }
];
