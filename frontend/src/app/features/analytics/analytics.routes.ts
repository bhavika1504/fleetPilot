import { Routes } from '@angular/router';

export const ANALYTICS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./reports/reports.component').then(m => m.ReportsComponent) },
  { path: 'fuel-efficiency', loadComponent: () => import('./fuel-efficiency/fuel-efficiency.component').then(m => m.FuelEfficiencyComponent) },
  { path: 'cost-per-km', loadComponent: () => import('./cost-per-km/cost-per-km.component').then(m => m.CostPerKmComponent) }
];
