import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ApiService } from '../../core/services/api.service';
import { MaintenanceRecord, MaintenanceVehicleRef } from '../../core/services/maintenance.service';
import { User } from '../../core/models/user.model';

interface QuickLink {
  title: string;
  description: string;
  route: string;
  badge: string;
}

interface DashboardSummary {
  vehicles: { total: number; available: number; in_use: number; maintenance: number; inactive: number };
  drivers: { total: number; available: number; on_duty: number; off_duty: number; inactive: number };
  trips: { total: number; scheduled: number; in_progress: number; completed: number; cancelled: number };
  upcomingMaintenance: MaintenanceRecord[];
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">
            Welcome back<span *ngIf="currentUser$ | async as user">, {{ user.name }}</span>
          </h1>
          <p class="page-subtitle">
            {{ isDriver ? 'Your assigned vehicle, trips, and maintenance overview' : 'Live overview of your FleetPilot operations' }}
          </p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="loadSummary()" [disabled]="loading">
          Refresh
        </button>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <!-- Stat Cards -->
      <div class="stats-grid mb-6">
        <div class="stat-card">
          <div class="stat-label">{{ isDriver ? 'My Vehicles' : 'Total Vehicles' }}</div>
          <div class="stat-value">{{ summary?.vehicles?.total ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ isDriver ? 'Available Vehicle' : 'Available Vehicles' }}</div>
          <div class="stat-value text-success">{{ summary?.vehicles?.available ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ isDriver ? 'On Duty Status' : 'Drivers On Duty' }}</div>
          <div class="stat-value text-accent">{{ summary?.drivers?.on_duty ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ isDriver ? 'My Active Trips' : 'Active Trips' }}</div>
          <div class="stat-value text-warning">{{ summary?.trips?.in_progress ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Maintenance Due</div>
          <div class="stat-value text-danger">{{ summary?.upcomingMaintenance?.length ?? 0 }}</div>
        </div>
      </div>

      <!-- Upcoming Maintenance -->
      <div class="card mb-6">
        <div class="card-header">
          <h3>Upcoming Maintenance</h3>
          <a routerLink="/maintenance" class="text-sm">View all</a>
        </div>
        <div class="card-body" *ngIf="loading">
          <div class="flex items-center gap-3">
            <div class="spinner"></div>
            <span class="text-sm text-muted">Loading summary...</span>
          </div>
        </div>
        <div class="card-body" *ngIf="!loading && (!summary || summary.upcomingMaintenance.length === 0)">
          <p class="text-sm text-muted">No upcoming maintenance scheduled.</p>
        </div>
        <div class="table-wrapper" *ngIf="!loading && summary && summary.upcomingMaintenance.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Type</th>
                <th>Scheduled Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let item of summary.upcomingMaintenance">
                <td class="font-semibold">{{ vehicleLabel(item.vehicle) }}</td>
                <td class="capitalize">{{ item.type.replace('_', ' ') }}</td>
                <td>
                  <span [class.text-danger]="isOverdue(item)">{{ item.scheduledDate | date:'mediumDate' }}</span>
                </td>
                <td>
                  <span class="badge" [ngClass]="item.status === 'in_progress' ? 'badge-warning' : 'badge-primary'">
                    {{ item.status.replace('_', ' ') }}
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Quick Navigation Cards -->
      <div class="grid grid-cols-2">
        <a *ngFor="let link of quickLinks" [routerLink]="link.route" class="card quick-card">
          <div class="card-body">
            <div class="flex items-center justify-between mb-4">
              <h3 class="quick-title">{{ link.title }}</h3>
              <span class="badge badge-accent">{{ link.badge }}</span>
            </div>
            <p class="text-sm text-muted">{{ link.description }}</p>
          </div>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1200px; margin: 0 auto; }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: var(--space-4);
    }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: 1fr; } }
    .capitalize { text-transform: capitalize; }
    .quick-card {
      display: block;
      text-decoration: none;
      transition: transform var(--transition-fast), box-shadow var(--transition-fast);
    }
    .quick-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }
    .quick-title {
      color: var(--color-primary);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-semibold);
    }
  `]
})
export class DashboardComponent implements OnInit {
  currentUser$: Observable<User | null>;
  summary: DashboardSummary | null = null;
  loading = false;
  errorMessage = '';

  readonly adminQuickLinks: QuickLink[] = [
    { title: 'Vehicles', description: 'View fleet vehicles, statuses, and plates.', route: '/vehicles', badge: 'Fleet' },
    { title: 'Drivers', description: 'Manage driver profiles, licenses, and vehicle assignments.', route: '/drivers', badge: 'Roster' },
    { title: 'Tracking', description: 'Monitor live vehicle positions, status, and geofences.', route: '/tracking', badge: 'Live' },
    { title: 'Maintenance', description: 'Schedule vehicle servicing and review maintenance tasks.', route: '/maintenance', badge: 'Service' }
  ];

  readonly driverQuickLinks: QuickLink[] = [
    { title: 'My Vehicle', description: 'View your registered vehicle, plate, and status.', route: '/vehicles', badge: 'Vehicle' },
    { title: 'My Profile', description: 'View your driver profile and license expiry.', route: '/drivers', badge: 'Profile' },
    { title: 'My Trips', description: 'Check your scheduled trips and update trip progress.', route: '/trips', badge: 'Trips' },
    { title: 'Fuel & Expenses', description: 'Log fuel fill-ups and expenses for your vehicle.', route: '/fuel-expense', badge: 'Expenses' }
  ];

  get isDriver(): boolean {
    return this.authService.hasRole('driver');
  }

  get quickLinks(): QuickLink[] {
    return this.isDriver ? this.driverQuickLinks : this.adminQuickLinks;
  }

  constructor(
    private authService: AuthService,
    private api: ApiService
  ) {
    this.currentUser$ = this.authService.currentUser$;
  }

  ngOnInit(): void {
    this.loadSummary();
  }

  loadSummary(): void {
    this.loading = true;
    this.errorMessage = '';
    this.api.get<DashboardSummary>('/api/dashboard/summary').subscribe({
      next: (res) => {
        this.loading = false;
        this.summary = res.data || null;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load dashboard summary.';
      }
    });
  }

  vehicleLabel(vehicle: MaintenanceVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} · ${vehicle.make} ${vehicle.model}`.trim();
  }

  isOverdue(item: MaintenanceRecord): boolean {
    return item.status !== 'completed' && !!item.scheduledDate && new Date(item.scheduledDate).getTime() < Date.now();
  }
}
