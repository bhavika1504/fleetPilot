import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.AUTH_ROUTES)
  },
  {
    path: 'dashboard',
    loadChildren: () => import('./features/dashboard/dashboard.routes').then(m => m.DASHBOARD_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'vehicles',
    loadChildren: () => import('./features/vehicles/vehicles.routes').then(m => m.VEHICLE_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'drivers',
    loadChildren: () => import('./features/drivers/drivers.routes').then(m => m.DRIVER_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'tracking',
    loadChildren: () => import('./features/tracking/tracking.routes').then(m => m.TRACKING_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'trips',
    loadChildren: () => import('./features/trips/trips.routes').then(m => m.TRIP_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'fuel-expense',
    loadChildren: () => import('./features/fuel-expense/fuel-expense.routes').then(m => m.FUEL_EXPENSE_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'analytics',
    loadChildren: () => import('./features/analytics/analytics.routes').then(m => m.ANALYTICS_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'maintenance',
    loadChildren: () => import('./features/maintenance/maintenance.routes').then(m => m.MAINTENANCE_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'notifications',
    loadChildren: () => import('./features/notifications/notifications.routes').then(m => m.NOTIFICATION_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'route-planner',
    loadChildren: () => import('./features/route-planner/route-planner.routes').then(m => m.ROUTE_PLANNER_ROUTES),
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.ADMIN_ROUTES),
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: 'dashboard' }
];
