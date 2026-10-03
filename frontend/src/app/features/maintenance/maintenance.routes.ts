import { Routes } from '@angular/router';

export const MAINTENANCE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./schedule/schedule.component').then(m => m.ScheduleComponent) },
  { path: 'history', loadComponent: () => import('./service-history/service-history.component').then(m => m.ServiceHistoryComponent) }
];
