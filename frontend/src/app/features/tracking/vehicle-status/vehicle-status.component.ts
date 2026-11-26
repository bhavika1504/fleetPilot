import { environment } from '../../../../environments/environment';
import {
  Component,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';

interface VehicleStatus {
  id: string;
  plate: string;
  make: string;
  model: string;
  status: 'active' | 'idle' | 'maintenance' | 'on_trip' | 'offline';
  speed: number;
  lastSeen: string;
  driverName?: string;
  lat?: number;
  lng?: number;
}

@Component({
  selector: 'app-vehicle-status',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <div class="status-container">
      <div class="page-header">
        <div>
          <h2>Vehicle Status Dashboard</h2>
          <p class="subtitle">Real-time fleet status overview</p>
        </div>
        <div class="header-actions">
          <span class="refresh-info">Auto-refresh in {{ countdown }}s</span>
          <button class="btn btn-secondary" (click)="refresh()">↺ Refresh</button>
        </div>
      </div>

      <!-- Summary Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon total">🚛</div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.total }}</div>
            <div class="stat-label">Total Vehicles</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon active">🟢</div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.active }}</div>
            <div class="stat-label">Active</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon idle">🟡</div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.idle }}</div>
            <div class="stat-label">Idle</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon maintenance">🔴</div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.maintenance }}</div>
            <div class="stat-label">In Maintenance</div>
          </div>
        </div>
        <div class="stat-card">
          <div class="stat-icon on-trip">🔵</div>
          <div class="stat-content">
            <div class="stat-value">{{ stats.onTrip }}</div>
            <div class="stat-label">On Trip</div>
          </div>
        </div>
      </div>

      <!-- Vehicle Table -->
      <div class="card table-card">
        <div class="table-header">
          <h3>All Vehicles</h3>
          <div class="filter-row">
            <select class="form-control filter-select" (change)="filterByStatus($event)">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="idle">Idle</option>
              <option value="on_trip">On Trip</option>
              <option value="maintenance">Maintenance</option>
              <option value="offline">Offline</option>
            </select>
          </div>
        </div>

        <div class="loading" *ngIf="loading">
          <div class="spinner"></div> Loading vehicle data…
        </div>

        <div *ngIf="!loading">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Status</th>
                <th>Speed</th>
                <th>Last Seen</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              <tr
                *ngFor="let v of filteredVehicles"
                class="vehicle-row"
                (click)="openOnMap(v)"
              >
                <td>
                  <div class="vehicle-cell">
                    <span class="vehicle-emoji">🚛</span>
                    <div>
                      <div class="plate">{{ v.plate }}</div>
                      <div class="vehicle-model">{{ v.make }} {{ v.model }}</div>
                    </div>
                  </div>
                </td>
                <td>{{ v.driverName || '—' }}</td>
                <td>
                  <span class="badge" [ngClass]="statusBadgeClass(v.status)">
                    {{ statusLabel(v.status) }}
                  </span>
                </td>
                <td>
                  <span [class]="v.speed > 0 ? 'speed-active' : 'speed-zero'">
                    {{ v.speed | number:'1.0-0' }} km/h
                  </span>
                </td>
                <td class="last-seen-cell">{{ formatLastSeen(v.lastSeen) }}</td>
                <td>
                  <button class="btn btn-secondary btn-sm" (click)="openOnMap(v); $event.stopPropagation()">
                    📍 Map
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
          <div class="empty-state" *ngIf="filteredVehicles.length === 0 && !loading">
            No vehicles match the selected filter
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .status-container { padding: 24px; background: #f8fafc; min-height: calc(100vh - 64px); }
    .page-header { display: flex; align-items: flex-start; justify-content: space-between; margin-bottom: 24px; }
    .page-header h2 { margin: 0; font-size: 22px; font-weight: 700; color: #1a2744; }
    .subtitle { margin: 4px 0 0; color: #64748b; font-size: 13px; }
    .header-actions { display: flex; align-items: center; gap: 12px; }
    .refresh-info { font-size: 12px; color: #94a3b8; }

    .stats-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; margin-bottom: 24px; }
    @media (max-width: 1024px) { .stats-grid { grid-template-columns: repeat(3, 1fr); } }
    @media (max-width: 640px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } }

    .stat-card {
      background: white; border-radius: 12px; padding: 20px;
      display: flex; align-items: center; gap: 16px;
      border: 1px solid #e2e8f0; box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      transition: transform 0.15s;
    }
    .stat-card:hover { transform: translateY(-2px); }
    .stat-icon { font-size: 28px; }
    .stat-value { font-size: 28px; font-weight: 700; color: #1a2744; line-height: 1; }
    .stat-label { font-size: 12px; color: #64748b; margin-top: 4px; font-weight: 500; }

    .card { background: white; border-radius: 12px; border: 1px solid #e2e8f0; overflow: hidden; }
    .table-card { }
    .table-header { padding: 16px 20px; border-bottom: 1px solid #f1f5f9; display: flex; align-items: center; justify-content: space-between; }
    .table-header h3 { margin: 0; font-size: 15px; font-weight: 700; color: #1a2744; }
    .filter-select { padding: 6px 10px; font-size: 12px; border: 1px solid #cbd5e1; border-radius: 6px; min-width: 160px; }

    .table { width: 100%; border-collapse: collapse; }
    .table th { background: #f8fafc; padding: 10px 20px; text-align: left; font-size: 11px; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: 0.05em; }
    .table td { padding: 12px 20px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #334155; vertical-align: middle; }
    .vehicle-row { cursor: pointer; transition: background 0.1s; }
    .vehicle-row:hover { background: #f0f9ff; }
    .vehicle-row:last-child td { border-bottom: none; }

    .vehicle-cell { display: flex; align-items: center; gap: 10px; }
    .vehicle-emoji { font-size: 20px; }
    .plate { font-weight: 700; color: #1a2744; }
    .vehicle-model { font-size: 11px; color: #94a3b8; }
    .last-seen-cell { font-size: 12px; color: #64748b; }

    .speed-active { color: #16a34a; font-weight: 600; }
    .speed-zero { color: #94a3b8; }

    .badge { padding: 3px 10px; border-radius: 999px; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .badge-active { background: #dcfce7; color: #16a34a; }
    .badge-idle { background: #fef9c3; color: #ca8a04; }
    .badge-maintenance { background: #fee2e2; color: #dc2626; }
    .badge-on-trip { background: #dbeafe; color: #2563eb; }
    .badge-offline { background: #f1f5f9; color: #94a3b8; }

    .btn { cursor: pointer; border: 1px solid transparent; border-radius: 6px; padding: 8px 14px; font-size: 13px; font-weight: 500; }
    .btn-secondary { background: white; color: #1a2744; border-color: #cbd5e1; }
    .btn-secondary:hover { background: #f1f5f9; }
    .btn-sm { padding: 4px 10px; font-size: 12px; }

    .loading { display: flex; align-items: center; gap: 10px; padding: 40px; justify-content: center; color: #64748b; }
    .spinner { width: 20px; height: 20px; border: 2px solid #e2e8f0; border-top-color: #0ea5e9; border-radius: 50%; animation: spin 0.8s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .empty-state { text-align: center; padding: 40px; color: #94a3b8; font-size: 14px; }
  `]
})
export class VehicleStatusComponent implements OnInit, OnDestroy {
  vehicles: VehicleStatus[] = [];
  filteredVehicles: VehicleStatus[] = [];
  loading = false;
  countdown = 30;

  stats = { total: 0, active: 0, idle: 0, maintenance: 0, onTrip: 0 };

  private refreshInterval: any;
  private countdownInterval: any;
  private statusFilter = '';

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.loadVehicles();
    this.refreshInterval = setInterval(() => this.loadVehicles(), 30000);
    this.countdownInterval = setInterval(() => {
      this.countdown = Math.max(0, this.countdown - 1);
      this.cdr.markForCheck();
    }, 1000);
  }

  ngOnDestroy(): void {
    clearInterval(this.refreshInterval);
    clearInterval(this.countdownInterval);
  }

  loadVehicles(): void {
    this.loading = true;
    this.countdown = 30;
    this.http.get<{ success: boolean; data: VehicleStatus[] }>(`${environment.apiUrl}/api/tracking/vehicles/status`)
      .subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) {
            this.vehicles = res.data;
            this.applyFilter();
            this.calcStats();
          }
          this.cdr.markForCheck();
        },
        error: () => {
          this.loading = false;
          this.cdr.markForCheck();
        }
      });
  }

  refresh(): void { this.loadVehicles(); }

  filterByStatus(event: Event): void {
    this.statusFilter = (event.target as HTMLSelectElement).value;
    this.applyFilter();
  }

  private applyFilter(): void {
    this.filteredVehicles = this.statusFilter
      ? this.vehicles.filter(v => v.status === this.statusFilter)
      : [...this.vehicles];
  }

  private calcStats(): void {
    this.stats = {
      total: this.vehicles.length,
      active: this.vehicles.filter(v => v.status === 'active').length,
      idle: this.vehicles.filter(v => v.status === 'idle').length,
      maintenance: this.vehicles.filter(v => v.status === 'maintenance').length,
      onTrip: this.vehicles.filter(v => v.status === 'on_trip').length
    };
  }

  openOnMap(v: VehicleStatus): void {
    this.router.navigate(['/tracking'], { queryParams: { vehicleId: v.id } });
  }

  statusBadgeClass(status: string): Record<string, boolean> {
    return {
      'badge-active': status === 'active',
      'badge-idle': status === 'idle',
      'badge-maintenance': status === 'maintenance',
      'badge-on-trip': status === 'on_trip',
      'badge-offline': status === 'offline'
    };
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      active: 'Active', idle: 'Idle',
      maintenance: 'Maintenance', on_trip: 'On Trip', offline: 'Offline'
    };
    return map[status] ?? status;
  }

  formatLastSeen(iso: string): string {
    if (!iso) return '—';
    const diff = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return new Date(iso).toLocaleDateString();
  }
}
