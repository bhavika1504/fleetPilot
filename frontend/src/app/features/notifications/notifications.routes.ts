import { Routes } from '@angular/router';

export const NOTIFICATION_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./alert-list/alert-list.component').then(m => m.AlertListComponent) }
];
