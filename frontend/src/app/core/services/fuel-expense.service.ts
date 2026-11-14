import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';

export interface FuelExpenseVehicleRef {
  _id: string;
  registrationNumber?: string;
  plateNumber?: string;
  make: string;
  model: string;
}

export interface FuelLog {
  _id: string;
  vehicle: FuelExpenseVehicleRef | string;
  date: string;
  liters: number;
  pricePerLiter: number;
  totalCost: number;
  odometer: number;
  notes?: string;
  createdAt?: string;
}

export type ExpenseCategory = 'toll' | 'parking' | 'repair' | 'insurance' | 'other';

export interface Expense {
  _id: string;
  vehicle: FuelExpenseVehicleRef | string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes?: string;
  createdAt?: string;
}

@Injectable({ providedIn: 'root' })
export class FuelExpenseService {
  constructor(private api: ApiService) {}

  listFuelLogs(params?: { vehicle?: string; from?: string; to?: string; limit?: number }): Observable<ApiResponse<FuelLog[]>> {
    return this.api.get<FuelLog[]>('/api/fuel-expense', params);
  }

  createFuelLog(payload: Partial<FuelLog>): Observable<ApiResponse<FuelLog>> {
    return this.api.post<FuelLog>('/api/fuel-expense', payload);
  }

  updateFuelLog(id: string, payload: Partial<FuelLog>): Observable<ApiResponse<FuelLog>> {
    return this.api.put<FuelLog>(`/api/fuel-expense/${id}`, payload);
  }

  deleteFuelLog(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/fuel-expense/${id}`);
  }

  listExpenses(params?: { vehicle?: string; category?: string; from?: string; to?: string; limit?: number }): Observable<ApiResponse<Expense[]>> {
    return this.api.get<Expense[]>('/api/expenses', params);
  }

  createExpense(payload: Partial<Expense>): Observable<ApiResponse<Expense>> {
    return this.api.post<Expense>('/api/expenses', payload);
  }

  updateExpense(id: string, payload: Partial<Expense>): Observable<ApiResponse<Expense>> {
    return this.api.put<Expense>(`/api/expenses/${id}`, payload);
  }

  deleteExpense(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/expenses/${id}`);
  }
}
