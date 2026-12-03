import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../../../core/services/api.service';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';
import { Driver } from '../driver.model';

@Component({
  selector: 'app-driver-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="page-container">
      <!-- Page Header -->
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ canManage ? 'Drivers' : 'My Profile' }}</h1>
          <p class="page-subtitle">{{ canManage ? 'Manage your fleet drivers and vehicle assignments' : 'Your driver profile, license, and assigned vehicle' }}</p>
        </div>
        <button *ngIf="canManage" class="btn btn-primary" routerLink="/drivers/new">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          Add Driver
        </button>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#9ca3af"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="applyFilters()"
            placeholder="Search by name, license or phone..." class="search-input"/>
        </div>

        <select class="filter-select" [(ngModel)]="statusFilter" (ngModelChange)="applyFilters()">
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="on_duty">On Duty</option>
          <option value="off_duty">Off Duty</option>
          <option value="inactive">Inactive</option>
        </select>

        <button class="btn btn-secondary" (click)="loadDrivers()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
          Refresh
        </button>
      </div>

      <!-- Loading -->
      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading drivers...</p>
      </div>

      <!-- Error -->
      <div class="alert alert-danger" *ngIf="errorMessage && !loading">
        {{ errorMessage }}
        <button class="btn-link" (click)="loadDrivers()">Retry</button>
      </div>

      <!-- Empty State -->
      <div class="empty-state" *ngIf="!loading && !errorMessage && filteredDrivers.length === 0">
        <svg width="80" height="80" viewBox="0 0 24 24" fill="#d1d5db"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
        <h3>{{ searchQuery || statusFilter ? 'No drivers match your search' : 'No drivers yet' }}</h3>
        <p>{{ searchQuery || statusFilter ? 'Try adjusting your filters.' : 'Add your first driver to get started.' }}</p>
        <button *ngIf="canManage && !searchQuery && !statusFilter" class="btn btn-primary" routerLink="/drivers/new">Add Driver</button>
      </div>

      <!-- Table -->
      <div class="table-card card" *ngIf="!loading && !errorMessage && filteredDrivers.length > 0">
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th (click)="sort('name')" class="sortable">
                  Name <span class="sort-icon">{{ getSortIcon('name') }}</span>
                </th>
                <th (click)="sort('licenseNumber')" class="sortable">
                  License # <span class="sort-icon">{{ getSortIcon('licenseNumber') }}</span>
                </th>
                <th (click)="sort('licenseExpiry')" class="sortable">
                  License Expiry <span class="sort-icon">{{ getSortIcon('licenseExpiry') }}</span>
                </th>
                <th>Phone</th>
                <th>Status</th>
                <th>Assigned Vehicle</th>
                <th *ngIf="canManage" class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let driver of paginatedDrivers" class="table-row">
                <td class="font-semibold">{{ driver.name }}</td>
                <td class="license-cell">{{ driver.licenseNumber }}</td>
                <td>
                  <span [class.text-danger]="isExpired(driver.licenseExpiry)">
                    {{ driver.licenseExpiry | date:'mediumDate' }}
                  </span>
                </td>
                <td>{{ driver.phone || '—' }}</td>
                <td>
                  <span class="badge" [ngClass]="statusBadgeClass(driver.status)">
                    {{ formatStatus(driver.status) }}
                  </span>
                </td>
                <td>
                  <ng-container *ngIf="driver.assignedVehicle; else unassignedTpl">
                    <span class="badge badge-accent">
                      {{ driver.assignedVehicle.registrationNumber || driver.assignedVehicle.plateNumber }} · {{ driver.assignedVehicle.make }} {{ driver.assignedVehicle.model }}
                    </span>
                  </ng-container>
                  <ng-template #unassignedTpl>
                    <span class="text-muted">Unassigned</span>
                  </ng-template>
                </td>
                <td *ngIf="canManage" class="actions-cell">
                  <a [routerLink]="['/drivers', driver._id, 'assign']" class="btn btn-icon btn-assign" title="Assign Vehicle">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.85 7h10.29l1.08 3.11H5.77L6.85 7zM19 17H5v-5h14v5z"/></svg>
                  </a>
                  <a [routerLink]="['/drivers', driver._id, 'edit']" class="btn btn-icon btn-edit" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                  </a>
                  <button class="btn btn-icon btn-delete" title="Delete" (click)="deleteDriver(driver)">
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
          <span class="page-info">{{ (currentPage-1)*pageSize + 1 }}–{{ min(currentPage*pageSize, filteredDrivers.length) }} of {{ filteredDrivers.length }}</span>
        </div>
      </div>

      <!-- Delete Confirm Modal -->
      <div class="modal-overlay" *ngIf="driverToDelete" (click)="driverToDelete = null">
        <div class="modal modal-confirm" (click)="$event.stopPropagation()">
          <div class="modal-icon danger">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </div>
          <h3>Delete Driver</h3>
          <p>Are you sure you want to delete <strong>{{ driverToDelete.name }}</strong>? This action cannot be undone.</p>
          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="driverToDelete = null">Cancel</button>
            <button class="btn btn-danger" (click)="confirmDelete()" [disabled]="deleting">
              <span *ngIf="deleting" class="spinner spinner-sm spinner-white"></span>
              {{ deleting ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1400px; margin: 0 auto; }

    .filter-bar {
      display: flex; gap: 0.75rem; margin-bottom: 1.5rem; flex-wrap: wrap;
    }

    .search-box {
      display: flex; align-items: center; gap: 0.5rem;
      background: var(--color-white); border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      padding: 0 0.875rem; flex: 1; min-width: 220px;
    }

    .search-box:focus-within { border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(14,165,233,0.1); }

    .search-input {
      border: none; outline: none; font-size: 0.9rem; color: var(--color-gray-700);
      padding: 0.625rem 0; background: transparent; width: 100%;
    }

    .filter-select {
      padding: 0.625rem 0.875rem; border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      font-size: 0.9rem; color: var(--color-gray-700); background: var(--color-white); outline: none; cursor: pointer;
    }

    .filter-select:focus { border-color: var(--color-accent); box-shadow: 0 0 0 3px rgba(14,165,233,0.1); }

    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }

    .btn-link { background: none; border: none; color: var(--color-accent); cursor: pointer; padding: 0 0.25rem; text-decoration: underline; }

    .btn-assign { background: #ecfeff; color: #0891b2; }
    .btn-assign:hover { background: #cffafe; }
    .btn-edit { background: #eff6ff; color: #2563eb; }
    .btn-edit:hover { background: #dbeafe; }
    .btn-delete { background: #fef2f2; color: #ef4444; }
    .btn-delete:hover { background: #fee2e2; }

    .table-card { border-radius: var(--radius-xl); }
    .table th.sortable { cursor: pointer; user-select: none; }
    .table th.sortable:hover { color: var(--color-gray-800); background: var(--color-gray-100); }
    .sort-icon { font-size: 0.75rem; margin-left: 0.25rem; }
    .license-cell { font-family: monospace; font-weight: 600; color: var(--color-primary); }

    .actions-col { width: 130px; }
    .actions-cell { display: flex; gap: 0.375rem; align-items: center; }

    .pagination {
      display: flex; align-items: center; gap: 0.25rem; padding: 1rem 1.25rem;
      border-top: 1px solid var(--color-gray-200); flex-wrap: wrap;
    }

    .page-btn {
      padding: 0.375rem 0.75rem; border: 1px solid var(--color-gray-300); background: var(--color-white);
      border-radius: var(--radius-md); font-size: 0.8125rem; cursor: pointer; color: var(--color-gray-700);
      transition: all 0.15s;
    }

    .page-btn:hover:not(:disabled):not(.active) { background: var(--color-gray-100); }
    .page-btn.active { background: var(--color-primary); color: var(--color-white); border-color: var(--color-primary); }
    .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .page-info { margin-left: auto; font-size: 0.8125rem; color: var(--color-gray-500); }

    .modal-confirm {
      padding: 2rem; max-width: 400px; text-align: center;
    }
    .modal-icon { width: 56px; height: 56px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 1rem; }
    .modal-icon.danger { background: var(--color-danger-light); color: var(--color-danger); }
    .modal-confirm h3 { font-size: 1.125rem; font-weight: 600; color: var(--color-gray-900); margin: 0 0 0.5rem; }
    .modal-confirm p { font-size: 0.875rem; color: var(--color-gray-500); margin: 0 0 1.5rem; }
    .modal-actions { display: flex; gap: 0.75rem; justify-content: center; }
  `]
})
export class DriverListComponent implements OnInit {
  readonly apiBaseUrl = environment.apiUrl;
  drivers: Driver[] = [];
  filteredDrivers: Driver[] = [];
  paginatedDrivers: Driver[] = [];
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
  driverToDelete: Driver | null = null;
  deleting = false;

  constructor(
    private api: ApiService,
    private authService: AuthService
  ) {}

  get canManage(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  ngOnInit(): void {
    this.loadDrivers();
  }

  loadDrivers(): void {
    this.loading = true;
    this.errorMessage = '';
    this.api.get<Driver[]>('/api/drivers', { limit: 200 }).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.drivers = res.data || [];
          this.applyFilters();
        } else {
          this.errorMessage = res.message || 'Failed to load drivers.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load drivers.';
      }
    });
  }

  applyFilters(): void {
    let result = [...this.drivers];
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(d =>
        d.name.toLowerCase().includes(q) ||
        d.licenseNumber.toLowerCase().includes(q) ||
        (d.phone || '').toLowerCase().includes(q)
      );
    }
    if (this.statusFilter) {
      result = result.filter(d => d.status === this.statusFilter);
    }
    if (this.sortField) {
      result.sort((a: any, b: any) => {
        const aVal = a[this.sortField] ?? '';
        const bVal = b[this.sortField] ?? '';
        const cmp = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        return this.sortDir === 'asc' ? cmp : -cmp;
      });
    }
    this.filteredDrivers = result;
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
    this.totalPages = Math.ceil(this.filteredDrivers.length / this.pageSize);
    this.pageNumbers = Array.from({ length: this.totalPages }, (_, i) => i + 1);
    this.paginatedDrivers = this.filteredDrivers.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  setPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.paginatedDrivers = this.filteredDrivers.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  min(a: number, b: number): number {
    return Math.min(a, b);
  }

  isExpired(dateStr: string): boolean {
    return !!dateStr && new Date(dateStr).getTime() < Date.now();
  }

  formatStatus(status: string): string {
    return status.replace(/_/g, ' ');
  }

  statusBadgeClass(status: string): string {
    switch (status) {
      case 'available': return 'badge-success';
      case 'on_duty': return 'badge-primary';
      case 'off_duty': return 'badge-warning';
      default: return 'badge-gray';
    }
  }

  deleteDriver(driver: Driver): void {
    this.driverToDelete = driver;
  }

  confirmDelete(): void {
    if (!this.driverToDelete) return;
    const id = this.driverToDelete._id;
    this.deleting = true;
    this.api.delete<null>(`/api/drivers/${id}`).subscribe({
      next: () => {
        this.deleting = false;
        this.driverToDelete = null;
        this.drivers = this.drivers.filter(d => d._id !== id);
        this.applyFilters();
      },
      error: (err) => {
        this.deleting = false;
        this.driverToDelete = null;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to delete driver.';
      }
    });
  }
}
