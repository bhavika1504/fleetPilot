import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';

interface Vehicle {
  _id: string;
  plateNumber: string;
  make: string;
  model: string;
  year: number;
  status: 'active' | 'idle' | 'maintenance' | 'retired';
  fuelType: string;
  lastServiced?: string;
  color?: string;
  odometer?: number;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

@Component({
  selector: 'app-vehicle-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="page-container">
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">Vehicles</h1>
          <p class="page-subtitle">Manage your fleet vehicles</p>
        </div>
        <button class="btn btn-primary" routerLink="/vehicles/new">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          Add Vehicle
        </button>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#9ca3af"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="applyFilters()"
            placeholder="Search by plate or make..." class="search-input"/>
        </div>

        <select class="filter-select" [(ngModel)]="statusFilter" (ngModelChange)="applyFilters()">
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="idle">Idle</option>
          <option value="maintenance">Maintenance</option>
          <option value="retired">Retired</option>
        </select>

        <button class="btn btn-secondary" (click)="loadVehicles()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
          Refresh
        </button>
      </div>

      <!-- Loading -->
      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading vehicles...</p>
      </div>

      <!-- Error -->
      <div class="alert alert-danger" *ngIf="errorMessage && !loading">
        {{ errorMessage }}
        <button class="btn-link" (click)="loadVehicles()">Retry</button>
      </div>

      <!-- Empty State -->
      <div class="empty-state" *ngIf="!loading && !errorMessage && filteredVehicles.length === 0">
        <svg width="80" height="80" viewBox="0 0 24 24" fill="#d1d5db"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.85 7h10.29l1.08 3.11H5.77L6.85 7zM19 17H5v-5h14v5z"/><circle cx="7.5" cy="14.5" r="1.5"/><circle cx="16.5" cy="14.5" r="1.5"/></svg>
        <h3>{{ searchQuery || statusFilter ? 'No vehicles match your search' : 'No vehicles yet' }}</h3>
        <p>{{ searchQuery || statusFilter ? 'Try adjusting your filters.' : 'Add your first vehicle to get started.' }}</p>
        <button class="btn btn-primary" routerLink="/vehicles/new" *ngIf="!searchQuery && !statusFilter">Add Vehicle</button>
      </div>

      <!-- Table -->
      <div class="table-card" *ngIf="!loading && !errorMessage && filteredVehicles.length > 0">
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th (click)="sort('plateNumber')" class="sortable">
                  Plate <span class="sort-icon">{{ getSortIcon('plateNumber') }}</span>
                </th>
                <th (click)="sort('make')" class="sortable">
                  Make <span class="sort-icon">{{ getSortIcon('make') }}</span>
                </th>
                <th>Model</th>
                <th (click)="sort('year')" class="sortable">
                  Year <span class="sort-icon">{{ getSortIcon('year') }}</span>
                </th>
                <th>Status</th>
                <th>Fuel Type</th>
                <th>Last Serviced</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let vehicle of paginatedVehicles" class="table-row">
                <td class="plate-cell">
                  <a [routerLink]="['/vehicles', vehicle._id]" class="plate-link">{{ vehicle.plateNumber }}</a>
                </td>
                <td>{{ vehicle.make }}</td>
                <td>{{ vehicle.model }}</td>
                <td>{{ vehicle.year }}</td>
                <td>
                  <span class="badge" [class]="'badge-' + vehicle.status">{{ vehicle.status }}</span>
                </td>
                <td class="capitalize">{{ vehicle.fuelType || '—' }}</td>
                <td>{{ vehicle.lastServiced ? (vehicle.lastServiced | date:'mediumDate') : '—' }}</td>
                <td class="actions-cell">
                  <a [routerLink]="['/vehicles', vehicle._id, 'edit']" class="btn btn-icon btn-edit" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                  </a>
                  <button class="btn btn-icon btn-delete" title="Delete" (click)="deleteVehicle(vehicle)">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="pagination" *ngIf="totalPages > 1">
          <button class="page-btn" [disabled]="currentPage === 1" (click)="setPage(currentPage - 1)">‹ Prev</button>
          <button *ngFor="let p of pageNumbers" class="page-btn" [class.active]="p === currentPage" (click)="setPage(p)">{{ p }}</button>
          <button class="page-btn" [disabled]="currentPage === totalPages" (click)="setPage(currentPage + 1)">Next ›</button>
          <span class="page-info">{{ (currentPage-1)*pageSize + 1 }}–{{ min(currentPage*pageSize, filteredVehicles.length) }} of {{ filteredVehicles.length }}</span>
        </div>
      </div>

      <!-- Delete Confirm Modal -->
      <div class="modal-overlay" *ngIf="vehicleToDelete" (click)="vehicleToDelete = null">
        <div class="modal" (click)="$event.stopPropagation()">
          <div class="modal-icon danger">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </div>
          <h3>Delete Vehicle</h3>
          <p>Are you sure you want to delete <strong>{{ vehicleToDelete.plateNumber }}</strong>? This action cannot be undone.</p>
          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="vehicleToDelete = null">Cancel</button>
            <button class="btn btn-danger" (click)="confirmDelete()" [disabled]="deleting">
              <span *ngIf="deleting" class="spinner spinner-sm"></span>
              {{ deleting ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1400px; margin: 0 auto; }

    .page-header {
      display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 1.5rem; gap: 1rem;
    }

    .page-title { font-size: 1.75rem; font-weight: 700; color: #1a2744; margin: 0; }
    .page-subtitle { font-size: 0.875rem; color: #6b7280; margin: 0.25rem 0 0; }

    .filter-bar {
      display: flex; gap: 0.75rem; margin-bottom: 1.5rem; flex-wrap: wrap;
    }

    .search-box {
      display: flex; align-items: center; gap: 0.5rem;
      background: white; border: 1.5px solid #d1d5db; border-radius: 8px;
      padding: 0 0.875rem; flex: 1; min-width: 200px;
    }

    .search-box:focus-within { border-color: #0ea5e9; box-shadow: 0 0 0 3px rgba(14,165,233,0.1); }

    .search-input {
      border: none; outline: none; font-size: 0.9rem; color: #374151;
      padding: 0.625rem 0; background: transparent; width: 100%;
    }

    .filter-select {
      padding: 0.625rem 0.875rem; border: 1.5px solid #d1d5db; border-radius: 8px;
      font-size: 0.9rem; color: #374151; background: white; outline: none; cursor: pointer;
    }

    .filter-select:focus { border-color: #0ea5e9; box-shadow: 0 0 0 3px rgba(14,165,233,0.1); }

    .btn {
      display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.625rem 1.125rem;
      border-radius: 8px; font-size: 0.875rem; font-weight: 500; border: none;
      cursor: pointer; transition: all 0.15s; text-decoration: none; white-space: nowrap;
    }

    .btn-primary { background: #1a2744; color: white; }
    .btn-primary:hover { background: #0ea5e9; }
    .btn-secondary { background: #f3f4f6; color: #374151; border: 1px solid #d1d5db; }
    .btn-secondary:hover { background: #e5e7eb; }
    .btn-danger { background: #ef4444; color: white; }
    .btn-danger:hover:not(:disabled) { background: #dc2626; }
    .btn-danger:disabled { opacity: 0.65; cursor: not-allowed; }
    .btn-link { background: none; border: none; color: #0ea5e9; cursor: pointer; padding: 0 0.25rem; text-decoration: underline; }

    .btn-icon {
      width: 32px; height: 32px; padding: 0; border-radius: 6px;
      display: inline-flex; align-items: center; justify-content: center;
    }

    .btn-edit { background: #eff6ff; color: #2563eb; }
    .btn-edit:hover { background: #dbeafe; }
    .btn-delete { background: #fef2f2; color: #ef4444; }
    .btn-delete:hover { background: #fee2e2; }

    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: #6b7280;
    }

    .alert {
      padding: 0.875rem 1rem; border-radius: 8px; margin-bottom: 1rem;
      display: flex; align-items: center; gap: 0.5rem; font-size: 0.875rem;
    }

    .alert-danger { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }

    .empty-state {
      text-align: center; padding: 4rem 1rem; color: #6b7280;
    }

    .empty-state h3 { font-size: 1.125rem; color: #374151; margin: 1rem 0 0.5rem; }
    .empty-state p { font-size: 0.875rem; margin: 0 0 1.5rem; }

    .table-card { background: white; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); overflow: hidden; }
    .table-responsive { overflow-x: auto; }

    .table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
    .table thead { background: #f9fafb; }
    .table th {
      padding: 0.875rem 1rem; text-align: left; font-size: 0.75rem; font-weight: 600;
      text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280;
      border-bottom: 1px solid #e5e7eb; white-space: nowrap;
    }

    .table th.sortable { cursor: pointer; user-select: none; }
    .table th.sortable:hover { color: #374151; background: #f3f4f6; }
    .sort-icon { font-size: 0.75rem; margin-left: 0.25rem; }

    .table td { padding: 0.875rem 1rem; border-bottom: 1px solid #f3f4f6; color: #374151; }
    .table-row:hover td { background: #f9fafb; }
    .table-row:last-child td { border-bottom: none; }

    .plate-link { color: #1a2744; font-weight: 600; text-decoration: none; }
    .plate-link:hover { color: #0ea5e9; text-decoration: underline; }

    .capitalize { text-transform: capitalize; }

    .badge {
      display: inline-flex; align-items: center; padding: 0.25rem 0.625rem;
      border-radius: 999px; font-size: 0.75rem; font-weight: 500; text-transform: capitalize;
    }

    .badge-active { background: #dcfce7; color: #16a34a; }
    .badge-idle { background: #f3f4f6; color: #6b7280; }
    .badge-maintenance { background: #fff7ed; color: #ea580c; }
    .badge-retired { background: #fef2f2; color: #ef4444; }

    .actions-col { width: 100px; }
    .actions-cell { display: flex; gap: 0.375rem; align-items: center; }

    .pagination {
      display: flex; align-items: center; gap: 0.25rem; padding: 1rem 1.25rem;
      border-top: 1px solid #e5e7eb; flex-wrap: wrap;
    }

    .page-btn {
      padding: 0.375rem 0.75rem; border: 1px solid #d1d5db; background: white;
      border-radius: 6px; font-size: 0.8125rem; cursor: pointer; color: #374151;
      transition: all 0.15s;
    }

    .page-btn:hover:not(:disabled):not(.active) { background: #f3f4f6; }
    .page-btn.active { background: #1a2744; color: white; border-color: #1a2744; }
    .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .page-info { margin-left: auto; font-size: 0.8125rem; color: #6b7280; }

    .modal-overlay {
      position: fixed; inset: 0; background: rgba(0,0,0,0.5);
      display: flex; align-items: center; justify-content: center; z-index: 1000;
    }

    .modal {
      background: white; border-radius: 12px; padding: 2rem;
      max-width: 400px; width: 90%; text-align: center;
      box-shadow: 0 20px 40px rgba(0,0,0,0.3);
    }

    .modal-icon { width: 56px; height: 56px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 1rem; }
    .modal-icon.danger { background: #fef2f2; color: #ef4444; }
    .modal h3 { font-size: 1.125rem; font-weight: 600; color: #111827; margin: 0 0 0.5rem; }
    .modal p { font-size: 0.875rem; color: #6b7280; margin: 0 0 1.5rem; }
    .modal-actions { display: flex; gap: 0.75rem; justify-content: center; }

    .spinner {
      display: inline-block; border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white; border-radius: 50%; animation: spin 0.7s linear infinite;
    }

    .spinner-lg { width: 40px; height: 40px; border-width: 3px; border-top-color: #0ea5e9; border-color: #e5e7eb; }
    .spinner-sm { width: 14px; height: 14px; }
    @keyframes spin { to { transform: rotate(360deg); } }
  `]
})
export class VehicleListComponent implements OnInit {
  vehicles: Vehicle[] = [];
  filteredVehicles: Vehicle[] = [];
  paginatedVehicles: Vehicle[] = [];
  loading = false;
  errorMessage = '';
  searchQuery = '';
  statusFilter = '';
  sortField = '';
  sortDir: 'asc' | 'desc' = 'asc';
  currentPage = 1;
  pageSize = 10;
  totalPages = 1;
  pageNumbers: number[] = [];
  vehicleToDelete: Vehicle | null = null;
  deleting = false;

  constructor(private http: HttpClient, private router: Router) {}

  ngOnInit(): void {
    this.loadVehicles();
  }

  private getHeaders(): HttpHeaders {
    const token = localStorage.getItem('fp_access_token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  loadVehicles(): void {
    this.loading = true;
    this.errorMessage = '';
    this.http.get<ApiResponse<Vehicle[]>>('http://localhost:3000/api/vehicles', { headers: this.getHeaders() })
      .subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) {
            this.vehicles = res.data || [];
            this.applyFilters();
          } else {
            this.errorMessage = res.message || 'Failed to load vehicles.';
          }
        },
        error: (err) => {
          this.loading = false;
          this.errorMessage = err.error?.message || 'Failed to load vehicles.';
        }
      });
  }

  applyFilters(): void {
    let result = [...this.vehicles];
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(v =>
        v.plateNumber.toLowerCase().includes(q) ||
        v.make.toLowerCase().includes(q) ||
        v.model.toLowerCase().includes(q)
      );
    }
    if (this.statusFilter) {
      result = result.filter(v => v.status === this.statusFilter);
    }
    if (this.sortField) {
      result.sort((a: any, b: any) => {
        const aVal = a[this.sortField]; const bVal = b[this.sortField];
        const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        return this.sortDir === 'asc' ? cmp : -cmp;
      });
    }
    this.filteredVehicles = result;
    this.currentPage = 1;
    this.updatePagination();
  }

  sort(field: string): void {
    if (this.sortField === field) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortField = field;
      this.sortDir = 'asc';
    }
    this.applyFilters();
  }

  getSortIcon(field: string): string {
    if (this.sortField !== field) return '↕';
    return this.sortDir === 'asc' ? '↑' : '↓';
  }

  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredVehicles.length / this.pageSize);
    this.pageNumbers = Array.from({ length: this.totalPages }, (_, i) => i + 1);
    this.paginatedVehicles = this.filteredVehicles.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  setPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.paginatedVehicles = this.filteredVehicles.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  min(a: number, b: number): number { return Math.min(a, b); }

  deleteVehicle(vehicle: Vehicle): void {
    this.vehicleToDelete = vehicle;
  }

  confirmDelete(): void {
    if (!this.vehicleToDelete) return;
    this.deleting = true;
    this.http.delete<ApiResponse<any>>(
      `http://localhost:3000/api/vehicles/${this.vehicleToDelete._id}`,
      { headers: this.getHeaders() }
    ).subscribe({
      next: (res) => {
        this.deleting = false;
        this.vehicleToDelete = null;
        if (res.success) {
          this.vehicles = this.vehicles.filter(v => v._id !== this.vehicleToDelete?._id);
          this.loadVehicles();
        }
      },
      error: () => {
        this.deleting = false;
        this.vehicleToDelete = null;
        this.loadVehicles();
      }
    });
  }
}
