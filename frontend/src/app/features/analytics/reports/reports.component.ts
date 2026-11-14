import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin, of, catchError } from 'rxjs';
import Chart from 'chart.js/auto';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { TripsService, Trip } from '../../../core/services/trips.service';
import { MaintenanceService, MaintenanceRecord } from '../../../core/services/maintenance.service';
import { ApiService } from '../../../core/services/api.service';

interface VehicleAnalyticsRow {
  vehicleId: string;
  label: string;
  trips: number;
  distanceKm: number;
  fuelCost: number;
  maintenanceCost: number;
}

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Analytics</h1>
          <p class="page-subtitle">Fleet distance, fuel, maintenance, and per-vehicle cost breakdown</p>
        </div>
        <div class="flex items-center gap-3">
          <select class="filter-select" [(ngModel)]="rangeDays" (ngModelChange)="recompute()">
            <option [ngValue]="7">Last 7 days</option>
            <option [ngValue]="30">Last 30 days</option>
            <option [ngValue]="90">Last 90 days</option>
          </select>
          <button type="button" class="btn btn-secondary" (click)="loadData()" [disabled]="loading">
            Refresh
          </button>
        </div>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <!-- Summary Cards -->
      <div class="grid grid-cols-4 mb-6">
        <div class="stat-card">
          <div class="stat-label">Total Distance</div>
          <div class="stat-value">{{ totalDistanceKm | number:'1.0-1' }} km</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Fuel Cost</div>
          <div class="stat-value text-accent">₹{{ totalFuelCost | number:'1.0-0' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Maintenance Cost</div>
          <div class="stat-value text-warning">₹{{ totalMaintenanceCost | number:'1.0-0' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Avg Trip Cost</div>
          <div class="stat-value text-primary">₹{{ avgTripCost | number:'1.0-0' }}</div>
        </div>
      </div>

      <!-- Charts -->
      <div class="charts-grid mb-6">
        <div class="card">
          <div class="card-header"><h3>Fuel & Expense per Month</h3></div>
          <div class="card-body chart-body"><canvas #fuelChart></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Trips per Month</h3></div>
          <div class="card-body chart-body"><canvas #tripsChart></canvas></div>
        </div>
        <div class="card">
          <div class="card-header"><h3>Maintenance by Type</h3></div>
          <div class="card-body chart-body"><canvas #maintChart></canvas></div>
        </div>
      </div>

      <!-- Per-Vehicle Table -->
      <div class="card">
        <div class="card-header">
          <h3>Per-Vehicle Breakdown</h3>
          <span class="text-xs text-muted">Last {{ rangeDays }} days</span>
        </div>
        <div class="card-body" *ngIf="loading">
          <div class="flex items-center gap-3">
            <div class="spinner"></div>
            <span class="text-sm text-muted">Aggregating analytics...</span>
          </div>
        </div>
        <div class="table-wrapper" *ngIf="!loading">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Trips</th>
                <th>Distance (km)</th>
                <th>Fuel Cost</th>
                <th>Maintenance Cost</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of vehicleRows">
                <td class="font-semibold">{{ row.label }}</td>
                <td>{{ row.trips }}</td>
                <td>{{ row.distanceKm | number:'1.0-1' }}</td>
                <td>₹{{ row.fuelCost | number:'1.0-0' }}</td>
                <td>₹{{ row.maintenanceCost | number:'1.0-0' }}</td>
              </tr>
              <tr *ngIf="vehicleRows.length === 0">
                <td colspan="5" class="text-center text-muted">No vehicle data in the selected range.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1400px; margin: 0 auto; }
    .filter-select {
      padding: 0.5rem 0.875rem; border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      font-size: 0.875rem; color: var(--color-gray-700); background: var(--color-white); outline: none;
    }
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: var(--space-6);
    }
    @media (max-width: 1024px) { .charts-grid { grid-template-columns: 1fr; } }
    .chart-body { position: relative; height: 260px; }
  `]
})
export class ReportsComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('fuelChart') fuelCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('tripsChart') tripsCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('maintChart') maintCanvas?: ElementRef<HTMLCanvasElement>;

  rangeDays = 30;
  loading = false;
  errorMessage = '';

  private vehicles: Vehicle[] = [];
  private trips: Trip[] = [];
  private maintenance: MaintenanceRecord[] = [];
  private fuelLogs: any[] = [];
  private expenses: any[] = [];

  totalDistanceKm = 0;
  totalFuelCost = 0;
  totalMaintenanceCost = 0;
  avgTripCost = 0;
  vehicleRows: VehicleAnalyticsRow[] = [];

  private charts: Chart[] = [];
  private viewReady = false;

  constructor(
    private vehiclesService: VehiclesService,
    private tripsService: TripsService,
    private maintenanceService: MaintenanceService,
    private api: ApiService
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderCharts();
  }

  ngOnDestroy(): void {
    this.destroyCharts();
  }

  loadData(): void {
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      vehiclesRes: this.vehiclesService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as Vehicle[], message: '' }))),
      tripsRes: this.tripsService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as Trip[], message: '' }))),
      maintRes: this.maintenanceService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as MaintenanceRecord[], message: '' }))),
      fuelRes: this.api.get<any[]>('/api/fuel-expense', { limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as any[], message: '' }))),
      expRes: this.api.get<any[]>('/api/expenses', { limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as any[], message: '' })))
    }).subscribe({
      next: ({ vehiclesRes, tripsRes, maintRes, fuelRes, expRes }) => {
        this.loading = false;
        this.vehicles = vehiclesRes.data || [];
        this.trips = tripsRes.data || [];
        this.maintenance = maintRes.data || [];
        this.fuelLogs = Array.isArray(fuelRes.data) ? fuelRes.data : [];
        this.expenses = Array.isArray(expRes.data) ? expRes.data : [];
        this.recompute();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Failed to load analytics data.';
      }
    });
  }

  private inRange(dateStr?: string | null): boolean {
    if (!dateStr) return true;
    const t = new Date(dateStr).getTime();
    if (Number.isNaN(t)) return true;
    return t >= Date.now() - this.rangeDays * 24 * 60 * 60 * 1000;
  }

  private refId(ref: any): string {
    if (!ref) return '';
    return typeof ref === 'string' ? ref : String(ref._id || '');
  }

  private monthKey(dateStr?: string | null): string {
    const d = dateStr ? new Date(dateStr) : new Date();
    if (Number.isNaN(d.getTime())) return 'Unknown';
    return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
  }

  recompute(): void {
    const filteredTrips = this.trips.filter(t => this.inRange(t.scheduledStart || t.createdAt));
    const filteredMaint = this.maintenance.filter(m => this.inRange(m.scheduledDate || m.createdAt));
    const filteredFuel = this.fuelLogs.filter(f => this.inRange(f.date || f.createdAt));
    const filteredExpenses = this.expenses.filter(e => this.inRange(e.date || e.createdAt));

    this.totalDistanceKm = filteredTrips.reduce((sum, t) => sum + (Number(t.distanceKm) || 0), 0);
    this.totalFuelCost = filteredFuel.reduce((sum, f) => sum + (Number(f.totalCost ?? f.amount) || 0), 0);
    this.totalMaintenanceCost = filteredMaint.reduce((sum, m) => sum + (Number(m.cost) || 0), 0);
    const totalExpenseCost = filteredExpenses.reduce((sum, e) => sum + (Number(e.amount ?? e.cost) || 0), 0);

    const combinedCost = this.totalFuelCost + this.totalMaintenanceCost + totalExpenseCost;
    this.avgTripCost = filteredTrips.length > 0 ? combinedCost / filteredTrips.length : 0;

    const map = new Map<string, VehicleAnalyticsRow>();
    for (const v of this.vehicles) {
      map.set(v._id, {
        vehicleId: v._id,
        label: `${v.registrationNumber || v.plateNumber || ''} · ${v.make} ${v.model}`.trim(),
        trips: 0,
        distanceKm: 0,
        fuelCost: 0,
        maintenanceCost: 0
      });
    }

    for (const t of filteredTrips) {
      const id = this.refId(t.vehicle);
      const row = map.get(id);
      if (row) {
        row.trips += 1;
        row.distanceKm += Number(t.distanceKm) || 0;
      }
    }
    for (const f of filteredFuel) {
      const id = this.refId(f.vehicle);
      const row = map.get(id);
      if (row) row.fuelCost += Number(f.totalCost ?? f.amount) || 0;
    }
    for (const m of filteredMaint) {
      const id = this.refId(m.vehicle);
      const row = map.get(id);
      if (row) row.maintenanceCost += Number(m.cost) || 0;
    }

    this.vehicleRows = Array.from(map.values());
    if (this.viewReady) {
      this.renderCharts(filteredTrips, filteredMaint, filteredFuel, filteredExpenses);
    }
  }

  private destroyCharts(): void {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
  }

  private renderCharts(
    filteredTrips: Trip[] = [],
    filteredMaint: MaintenanceRecord[] = [],
    filteredFuel: any[] = [],
    filteredExpenses: any[] = []
  ): void {
    this.destroyCharts();

    const fuelByMonth = new Map<string, number>();
    for (const f of filteredFuel) {
      const k = this.monthKey(f.date || f.createdAt);
      fuelByMonth.set(k, (fuelByMonth.get(k) || 0) + (Number(f.totalCost ?? f.amount) || 0));
    }
    for (const e of filteredExpenses) {
      const k = this.monthKey(e.date || e.createdAt);
      fuelByMonth.set(k, (fuelByMonth.get(k) || 0) + (Number(e.amount ?? e.cost) || 0));
    }

    const tripsByMonth = new Map<string, number>();
    for (const t of filteredTrips) {
      const k = this.monthKey(t.scheduledStart || t.createdAt);
      tripsByMonth.set(k, (tripsByMonth.get(k) || 0) + 1);
    }

    const maintByType = new Map<string, number>();
    for (const m of filteredMaint) {
      const k = (m.type || 'other').replace(/_/g, ' ');
      maintByType.set(k, (maintByType.get(k) || 0) + 1);
    }

    if (this.fuelCanvas?.nativeElement) {
      const labels = Array.from(fuelByMonth.keys());
      this.charts.push(new Chart(this.fuelCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels: labels.length ? labels : ['No data'],
          datasets: [{ label: 'Fuel & Expense (₹)', data: labels.length ? Array.from(fuelByMonth.values()) : [0], backgroundColor: '#0ea5e9' }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    }

    if (this.tripsCanvas?.nativeElement) {
      const labels = Array.from(tripsByMonth.keys());
      this.charts.push(new Chart(this.tripsCanvas.nativeElement, {
        type: 'line',
        data: {
          labels: labels.length ? labels : ['No data'],
          datasets: [{ label: 'Trips', data: labels.length ? Array.from(tripsByMonth.values()) : [0], borderColor: '#1a2744', tension: 0.3 }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    }

    if (this.maintCanvas?.nativeElement) {
      const labels = Array.from(maintByType.keys());
      this.charts.push(new Chart(this.maintCanvas.nativeElement, {
        type: 'doughnut',
        data: {
          labels: labels.length ? labels : ['No data'],
          datasets: [{
            data: labels.length ? Array.from(maintByType.values()) : [1],
            backgroundColor: ['#0ea5e9', '#1a2744', '#f59e0b', '#22c55e', '#ef4444', '#64748b']
          }]
        },
        options: { responsive: true, maintainAspectRatio: false }
      }));
    }
  }
}
