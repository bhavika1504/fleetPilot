import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';

export type TripStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';

export interface TripDriverRef {
  _id: string;
  name: string;
  licenseNumber?: string;
  phone?: string;
  status?: string;
}

export interface TripVehicleRef {
  _id: string;
  registrationNumber?: string;
  plateNumber?: string;
  make: string;
  model: string;
  status?: string;
}

export interface Trip {
  _id: string;
  origin: string;
  destination: string;
  driver: TripDriverRef | string;
  vehicle: TripVehicleRef | string;
  scheduledStart: string;
  scheduledEnd?: string | null;
  actualStart?: string | null;
  actualEnd?: string | null;
  distanceKm?: number;
  status: TripStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

@Injectable({ providedIn: 'root' })
export class TripsService {
  constructor(private api: ApiService) {}

  list(params?: { status?: string; search?: string; limit?: number }): Observable<ApiResponse<Trip[]>> {
    return this.api.get<Trip[]>('/api/trips', params);
  }

  get(id: string): Observable<ApiResponse<Trip>> {
    return this.api.get<Trip>(`/api/trips/${id}`);
  }

  create(payload: Partial<Trip>): Observable<ApiResponse<Trip>> {
    return this.api.post<Trip>('/api/trips', payload);
  }

  update(id: string, payload: Partial<Trip>): Observable<ApiResponse<Trip>> {
    return this.api.put<Trip>(`/api/trips/${id}`, payload);
  }

  updateStatus(id: string, status: TripStatus): Observable<ApiResponse<Trip>> {
    return this.api.patch<Trip>(`/api/trips/${id}/status`, { status });
  }

  remove(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/trips/${id}`);
  }
}
