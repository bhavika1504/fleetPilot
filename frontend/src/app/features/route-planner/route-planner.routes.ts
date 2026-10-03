import { Routes } from '@angular/router';

export const ROUTE_PLANNER_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./route-form/route-form.component').then(m => m.RouteFormComponent) },
  { path: 'result', loadComponent: () => import('./route-result/route-result.component').then(m => m.RouteResultComponent) }
];
