import { Routes } from '@angular/router';

export const FUEL_EXPENSE_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./fuel-log/fuel-log.component').then(m => m.FuelLogComponent) },
  { path: 'expenses', loadComponent: () => import('./expense-list/expense-list.component').then(m => m.ExpenseListComponent) },
  { path: 'expenses/new', loadComponent: () => import('./expense-form/expense-form.component').then(m => m.ExpenseFormComponent) },
  { path: 'expenses/:id/edit', loadComponent: () => import('./expense-form/expense-form.component').then(m => m.ExpenseFormComponent) }
];
