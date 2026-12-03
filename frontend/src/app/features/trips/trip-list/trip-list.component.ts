import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TripsService, Trip, TripDriverRef, TripVehicleRef, TripStatus } from '../../../core/services/trips.service';
import { AuthService } from '../../../core/services/auth.service';

interface StatusTab {
  label: string;
  value: '' | TripStatus;
}

@Component({
  selector: 'app-trip-list',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ canManage ? 'Trips' : 'My Trips' }}</h1>
          <p class="page-subtitle">{{ canManage ? 'Schedule, track, and manage fleet trips' : 'View and update your assigned trips' }}</p>
        </div>
        <button *ngIf="canManage" class="btn btn-primary" routerLink="/trips/new">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          Add Trip
        </button>
      </div>

      <!-- Status Filter Tabs -->
      <div class="status-tabs">
        <button *ngFor="let tab of statusTabs"
          type="button"
          class="tab-btn"
          [class.active]="statusFilter === tab.value"
          (click)="setStatusTab(tab.value)">
          {{ tab.label }}
        </button>
      </div>

      <!-- Search & Refresh -->
      <div class="filter-bar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#9ca3af"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="applyFilters()"
            placeholder="Search by origin, destination, driver or vehicle..." class="search-input"/>
        </div>

        <button class="btn btn-secondary" (click)="loadTrips()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
          Refresh
        </button>
      </div>

      <!-- Loading -->
      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading trips...</p>
      </div>

      <!-- Error -->
      <div class="alert alert-danger" *ngIf="errorMessage && !loading">
        {{ errorMessage }}
        <button class="btn-link" (click)="loadTrips()">Retry</button>
      </div>

      <!-- Empty State -->
      <div class="empty-state" *ngIf="!loading && !errorMessage && filteredTrips.length === 0">
        <h3>{{ searchQuery || statusFilter ? 'No trips match your filters' : 'No trips scheduled yet' }}</h3>
        <p>{{ searchQuery || statusFilter ? 'Try switching tabs or clearing your search.' : 'Create your first trip to assign a driver and vehicle.' }}</p>
        <button *ngIf="canManage && !searchQuery && !statusFilter" class="btn btn-primary" routerLink="/trips/new">Add Trip</button>
      </div>

      <!-- Table -->
      <div class="table-card card" *ngIf="!loading && !errorMessage && filteredTrips.length > 0">
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Schedule</th>
                <th>Status</th>
                <th class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let trip of paginatedTrips" class="table-row">
                <td>
                  <a [routerLink]="['/trips', trip._id]" class="route-link">
                    {{ trip.origin }} → {{ trip.destination }}
                  </a>
                  <div class="text-xs text-muted" *ngIf="trip.distanceKm">{{ trip.distanceKm }} km</div>
                </td>
                <td>{{ driverLabel(trip.driver) }}</td>
                <td>{{ vehicleLabel(trip.vehicle) }}</td>
                <td>
                  <div>{{ trip.scheduledStart | date:'medium' }}</div>
                  <div class="text-xs text-muted" *ngIf="trip.scheduledEnd">
                    to {{ trip.scheduledEnd | date:'short' }}
                  </div>
                </td>
                <td>
                  <span class="badge" [ngClass]="statusBadgeClass(trip.status)">
                    {{ formatStatus(trip.status) }}
                  </span>
                </td>
                <td class="actions-cell">
                  <a [routerLink]="['/trips', trip._id]" class="btn btn-icon btn-view" title="View Details">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                  </a>
                  <a *ngIf="canManage" [routerLink]="['/trips', trip._id, 'edit']" class="btn btn-icon btn-edit" title="Edit">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                  </a>
                  <button *ngIf="canManage" class="btn btn-icon btn-delete" title="Delete" (click)="deleteTrip(trip)">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="pagination" *ngIf="totalPages > 1">
          <button class="page-btn" [disabled]="currentPage === 1" (click)="setPage(currentPage - 1)">‹ Prev</button>
          <button *ngFor="let p of pageNumbers" class="page-btn" [class.active]="p === currentPage" (click)="setPage(p)">{{ p }}</button>
          <button class="page-btn" [disabled]="currentPage === totalPages" (click)="setPage(currentPage + 1)">Next ›</button>
          <span class="page-info">{{ (currentPage-1)*pageSize + 1 }}–{{ min(currentPage*pageSize, filteredTrips.length) }} of {{ filteredTrips.length }}</span>
        </div>
      </div>

      <!-- Delete Confirm Modal -->
      <div class="modal-overlay" *ngIf="tripToDelete" (click)="tripToDelete = null">
        <div class="modal modal-confirm" (click)="$event.stopPropagation()">
          <div class="modal-icon danger">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          </div>
          <h3>Delete Trip</h3>
          <p>Are you sure you want to delete <strong>{{ tripToDelete.origin }} → {{ tripToDelete.destination }}</strong>?</p>
          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="tripToDelete = null">Cancel</button>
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

    .status-tabs {
      display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap;
    }

    .tab-btn {
      padding: 0.5rem 1rem;
      border-radius: var(--radius-full);
      border: 1px solid var(--color-gray-300);
      background: var(--color-white);
      color: var(--color-gray-600);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
      cursor: pointer;
      transition: all var(--transition-fast);
    }

    .tab-btn:hover { background: var(--color-gray-100); color: var(--color-gray-900); }
    .tab-btn.active {
      background: var(--color-primary);
      color: var(--color-white);
      border-color: var(--color-primary);
    }

    .filter-bar { display: flex; gap: 0.75rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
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

    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }

    .btn-link { background: none; border: none; color: var(--color-accent); cursor: pointer; padding: 0 0.25rem; text-decoration: underline; }
    .btn-view { background: #ecfeff; color: #0891b2; }
    .btn-view:hover { background: #cffafe; }
    .btn-edit { background: #eff6ff; color: #2563eb; }
    .btn-edit:hover { background: #dbeafe; }
    .btn-delete { background: #fef2f2; color: #ef4444; }
    .btn-delete:hover { background: #fee2e2; }

    .route-link { font-weight: 600; color: var(--color-primary); text-decoration: none; }
    .route-link:hover { color: var(--color-accent); text-decoration: underline; }

    .actions-col { width: 130px; }
    .actions-cell { display: flex; gap: 0.375rem; align-items: center; }

    .pagination {
      display: flex; align-items: center; gap: 0.25rem; padding: 1rem 1.25rem;
      border-top: 1px solid var(--color-gray-200); flex-wrap: wrap;
    }
    .page-btn {
      padding: 0.375rem 0.75rem; border: 1px solid var(--color-gray-300); background: var(--color-white);
      border-radius: var(--radius-md); font-size: 0.8125rem; cursor: pointer; color: var(--color-gray-700);
    }
    .page-btn.active { background: var(--color-primary); color: var(--color-white); border-color: var(--color-primary); }
    .page-btn:disabled { opacity: 0.4; cursor: not-allowed; }
    .page-info { margin-left: auto; font-size: 0.8125rem; color: var(--color-gray-500); }

    .modal-confirm { padding: 2rem; max-width: 400px; text-align: center; }
    .modal-icon { width: 56px; height: 56px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 1rem; }
    .modal-icon.danger { background: var(--color-danger-light); color: var(--color-danger); }
    .modal-confirm h3 { font-size: 1.125rem; font-weight: 600; color: var(--color-gray-900); margin: 0 0 0.5rem; }
    .modal-confirm p { font-size: 0.875rem; color: var(--color-gray-500); margin: 0 0 1.5rem; }
    .modal-actions { display: flex; gap: 0.75rem; justify-content: center; }
  `]
})
export class TripListComponent implements OnInit {
  readonly statusTabs: StatusTab[] = [
    { label: 'All', value: '' },
    { label: 'Scheduled', value: 'scheduled' },
    { label: 'In Progress', value: 'in_progress' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' }
  ];

  trips: Trip[] = [];
  filteredTrips: Trip[] = [];
  paginatedTrips: Trip[] = [];
  loading = false;
  errorMessage = '';
  searchQuery = '';
  statusFilter: '' | TripStatus = '';
  currentPage = 1;
  pageSize = 10;
  totalPages = 1;
  pageNumbers: number[] = [];
  tripToDelete: Trip | null = null;
  deleting = false;

  constructor(
    private tripsService: TripsService,
    private authService: AuthService
  ) {}

  get canManage(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  ngOnInit(): void {
    this.loadTrips();
  }

  loadTrips(): void {
    this.loading = true;
    this.errorMessage = '';
    const params: { status?: string; limit: number } = { limit: 200 };
    if (this.statusFilter) params.status = this.statusFilter;

    this.tripsService.list(params).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.trips = res.data || [];
          this.applyFilters();
        } else {
          this.errorMessage = res.message || 'Failed to load trips.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load trips.';
      }
    });
  }

  setStatusTab(status: '' | TripStatus): void {
    this.statusFilter = status;
    this.loadTrips();
  }

  applyFilters(): void {
    let result = [...this.trips];
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(t =>
        t.origin.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q) ||
        this.driverLabel(t.driver).toLowerCase().includes(q) ||
        this.vehicleLabel(t.vehicle).toLowerCase().includes(q)
      );
    }
    this.filteredTrips = result;
    this.currentPage = 1;
    this.updatePagination();
  }

  updatePagination(): void {
    this.totalPages = Math.ceil(this.filteredTrips.length / this.pageSize);
    this.pageNumbers = Array.from({ length: this.totalPages }, (_, i) => i + 1);
    this.paginatedTrips = this.filteredTrips.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  setPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
    this.paginatedTrips = this.filteredTrips.slice(
      (this.currentPage - 1) * this.pageSize,
      this.currentPage * this.pageSize
    );
  }

  min(a: number, b: number): number {
    return Math.min(a, b);
  }

  driverLabel(driver: TripDriverRef | string): string {
    if (!driver) return '—';
    if (typeof driver === 'string') return driver;
    return driver.name || '—';
  }

  vehicleLabel(vehicle: TripVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} · ${vehicle.make} ${vehicle.model}`.trim();
  }

  formatStatus(status: string): string {
    return status.replace(/_/g, ' ');
  }

  statusBadgeClass(status: string): string {
    switch (status) {
      case 'scheduled': return 'badge-primary';
      case 'in_progress': return 'badge-warning';
      case 'completed': return 'badge-success';
      default: return 'badge-gray';
    }
  }

  deleteTrip(trip: Trip): void {
    this.tripToDelete = trip;
  }

  confirmDelete(): void {
    if (!this.tripToDelete) return;
    const id = this.tripToDelete._id;
    this.deleting = true;
    this.tripsService.remove(id).subscribe({
      next: () => {
        this.deleting = false;
        this.tripToDelete = null;
        this.trips = this.trips.filter(t => t._id !== id);
        this.applyFilters();
      },
      error: (err) => {
        this.deleting = false;
        this.tripToDelete = null;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to delete trip.';
      }
    });
  }
}
