import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { ApiResponse } from '../models/api-response.model';
import { UserRole } from '../models/user.model';

export interface AdminOverview {
  totalUsers: number;
  activeUsers: number;
  totalVehicles: number;
  totalDrivers: number;
}

export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivityLogEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(private api: ApiService) {}

  getOverview(): Observable<ApiResponse<AdminOverview>> {
    return this.api.get<AdminOverview>('/api/admin/overview');
  }

  listUsers(): Observable<ApiResponse<AdminUser[]>> {
    return this.api.get<AdminUser[]>('/api/admin/users');
  }

  createUser(payload: { name: string; email: string; password: string; role: UserRole; phone?: string }): Observable<ApiResponse<AdminUser>> {
    return this.api.post<AdminUser>('/api/admin/users', payload);
  }

  updateUser(id: string, payload: Partial<Pick<AdminUser, 'role' | 'active' | 'name' | 'phone'>>): Observable<ApiResponse<AdminUser>> {
    return this.api.patch<AdminUser>(`/api/admin/users/${id}`, payload);
  }

  deleteUser(id: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(`/api/admin/users/${id}`);
  }

  getActivity(params?: { user?: string; date?: string }): Observable<ApiResponse<ActivityLogEntry[]>> {
    return this.api.get<ActivityLogEntry[]>('/api/admin/activity', params);
  }
}
