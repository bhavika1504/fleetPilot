import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';

export type VehicleStatus = 'available' | 'in_use' | 'maintenance' | 'inactive';

export interface VehicleDriverRef {
  _id: string;
  name: string;
  licenseNumber?: string;
  phone?: string;
  status?: string;
}

export interface Vehicle {
  _id: string;
  registrationNumber: string;
  plateNumber?: string;
  make: string;
  model: string;
  year?: number;
  type?: string;
  fuelType?: string;
  status: VehicleStatus;
  capacity?: number;
  currentOdometer?: number;
  driver?: VehicleDriverRef | string | null;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class VehiclesService {
  constructor(private api: ApiService) {}

  list(params?: { status?: string; search?: string; limit?: number }): Observable<ApiResponse<Vehicle[]>> {
    return this.api.get<Vehicle[]>('/api/vehicles', params);
  }

  get(id: string): Observable<ApiResponse<Vehicle>> {
    return this.api.get<Vehicle>(`/api/vehicles/${id}`);
  }

  create(payload: Partial<Vehicle>): Observable<ApiResponse<Vehicle>> {
    return this.api.post<Vehicle>('/api/vehicles', payload);
  }

  update(id: string, payload: Partial<Vehicle>): Observable<ApiResponse<Vehicle>> {
    return this.api.put<Vehicle>(`/api/vehicles/${id}`, payload);
  }

  remove(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/vehicles/${id}`);
  }
}
