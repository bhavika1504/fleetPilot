import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';

export type MaintenanceType = 'oil_change' | 'tyre' | 'brake' | 'inspection' | 'repair' | 'other';
export type MaintenanceStatus = 'scheduled' | 'in_progress' | 'completed';

export interface MaintenanceVehicleRef {
  _id: string;
  registrationNumber?: string;
  plateNumber?: string;
  make: string;
  model: string;
  status?: string;
}

export interface MaintenanceRecord {
  _id: string;
  vehicle: MaintenanceVehicleRef | string;
  type: MaintenanceType;
  description?: string;
  scheduledDate: string;
  completedDate?: string | null;
  cost?: number;
  status: MaintenanceStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class MaintenanceService {
  constructor(private api: ApiService) {}

  list(params?: { status?: string; search?: string; limit?: number }): Observable<ApiResponse<MaintenanceRecord[]>> {
    return this.api.get<MaintenanceRecord[]>('/api/maintenance', params);
  }

  upcoming(): Observable<ApiResponse<MaintenanceRecord[]>> {
    return this.api.get<MaintenanceRecord[]>('/api/maintenance/upcoming');
  }

  create(payload: Partial<MaintenanceRecord>): Observable<ApiResponse<MaintenanceRecord>> {
    return this.api.post<MaintenanceRecord>('/api/maintenance', payload);
  }

  updateStatus(id: string, status: MaintenanceStatus): Observable<ApiResponse<MaintenanceRecord>> {
    return this.api.patch<MaintenanceRecord>(`/api/maintenance/${id}/status`, { status });
  }

  remove(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/maintenance/${id}`);
  }
}
