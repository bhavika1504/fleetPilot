declare const Chart: any;

import {
  Component, OnInit, AfterViewInit, OnDestroy, ViewChild, ElementRef
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

interface FuelEntry {
  id: string;
  date: string;
  vehicle: { id: string; plate: string; make: string; model: string };
  driver: { id: string; name: string };
  litres: number;
  costPerLitre: number;
  totalCost: number;
  odometer: number;
  stationName: string;
  receiptNumber: string;
}

interface FuelSummary {
  totalLitres: number;
  totalSpend: number;
  avgCostPerLitre: number;
  totalVehiclesFuelled: number;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

interface PagedData<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Component({
  selector: 'app-fuel-log',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="fuel-log-page">
      <!-- Header -->
      <div class="page-header">
        <div class="page-header-left">
          <h1>Fuel Log</h1>
          <p class="page-subtitle">Track and manage all fuel entries across your fleet</p>
        </div>
        <button class="btn btn-primary" (click)="logFuel()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Log Fuel
        </button>
      </div>

      <!-- Summary Cards -->
      <div class="summary-grid">
        <div class="card summary-card">
          <div class="summary-icon fuel-icon">⛽</div>
          <div class="summary-info">
            <span class="summary-value">{{ summary.totalLitres | number:'1.0-0' }}L</span>
            <span class="summary-label">Total Fuel</span>
          </div>
        </div>
        <div class="card summary-card">
          <div class="summary-icon spend-icon">₹</div>
          <div class="summary-info">
            <span class="summary-value">₹{{ summary.totalSpend | number:'1.0-0' }}</span>
            <span class="summary-label">Total Spend</span>
          </div>
        </div>
        <div class="card summary-card">
          <div class="summary-icon avg-icon">📊</div>
          <div class="summary-info">
            <span class="summary-value">₹{{ summary.avgCostPerLitre | number:'1.2-2' }}</span>
            <span class="summary-label">Avg Cost/Litre</span>
          </div>
        </div>
        <div class="card summary-card">
          <div class="summary-icon vehicles-icon">🚗</div>
          <div class="summary-info">
            <span class="summary-value">{{ summary.totalVehiclesFuelled }}</span>
            <span class="summary-label">Vehicles Fuelled</span>
          </div>
        </div>
      </div>

      <!-- Filters -->
      <div class="card filters-card">
        <div class="filters-row">
          <div class="form-group">
            <label>From Date</label>
            <input type="date" class="form-control" [(ngModel)]="filters.dateFrom" (change)="applyFilters()">
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" class="form-control" [(ngModel)]="filters.dateTo" (change)="applyFilters()">
          </div>
          <div class="form-group">
            <label>Vehicle</label>
            <select class="form-control" [(ngModel)]="filters.vehicleId" (change)="applyFilters()">
              <option value="">All Vehicles</option>
              <option *ngFor="let v of vehicles" [value]="v.id">{{ v.plate }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>Driver</label>
            <select class="form-control" [(ngModel)]="filters.driverId" (change)="applyFilters()">
              <option value="">All Drivers</option>
              <option *ngFor="let d of drivers" [value]="d.id">{{ d.name }}</option>
            </select>
          </div>
          <button class="btn btn-secondary" (click)="clearFilters()">Clear</button>
        </div>
      </div>

      <!-- Chart -->
      <div class="card chart-card">
        <h3 class="chart-title">Monthly Fuel Spend</h3>
        <canvas #monthlyChart height="80"></canvas>
      </div>

      <!-- Table -->
      <div class="card table-card">
        <div class="table-header">
          <span class="table-count">{{ total }} entries</span>
        </div>
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Vehicle</th>
                <th>Driver</th>
                <th>Litres</th>
                <th>Cost/Litre</th>
                <th>Total Cost</th>
                <th>Odometer</th>
                <th>Station</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngIf="loading">
                <td colspan="9" class="text-center">
                  <div class="spinner"></div>
                </td>
              </tr>
              <tr *ngIf="!loading && entries.length === 0">
                <td colspan="9" class="text-center empty-state">No fuel entries found</td>
              </tr>
              <tr *ngFor="let entry of entries">
                <td>{{ entry.date | date:'dd MMM yyyy' }}</td>
                <td>
                  <span class="vehicle-plate">{{ entry.vehicle.plate }}</span>
                  <small>{{ entry.vehicle.make }} {{ entry.vehicle.model }}</small>
                </td>
                <td>{{ entry.driver.name }}</td>
                <td>{{ entry.litres | number:'1.1-1' }}L</td>
                <td>₹{{ entry.costPerLitre | number:'1.2-2' }}</td>
                <td class="font-semibold">₹{{ entry.totalCost | number:'1.0-0' }}</td>
                <td>{{ entry.odometer | number:'1.0-0' }} km</td>
                <td>{{ entry.stationName || '-' }}</td>
                <td>{{ entry.receiptNumber || '-' }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="pagination" *ngIf="total > pageSize">
          <button class="btn btn-secondary page-btn" [disabled]="page === 1" (click)="changePage(page - 1)">←</button>
          <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
          <button class="btn btn-secondary page-btn" [disabled]="page === totalPages" (click)="changePage(page + 1)">→</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .fuel-log-page { padding: 24px; max-width: 1400px; margin: 0 auto; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
    .page-header h1 { font-size: 28px; font-weight: 700; color: #1a2744; margin: 0; }
    .page-subtitle { color: #64748b; margin: 4px 0 0; font-size: 14px; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
    .summary-card { display: flex; align-items: center; gap: 16px; padding: 20px; }
    .summary-icon { font-size: 32px; width: 56px; height: 56px; display: flex; align-items: center; justify-content: center; border-radius: 12px; background: #f0f9ff; }
    .summary-value { font-size: 24px; font-weight: 700; color: #1a2744; display: block; }
    .summary-label { font-size: 13px; color: #64748b; display: block; margin-top: 2px; }
    .filters-card { margin-bottom: 24px; }
    .filters-row { display: flex; gap: 16px; align-items: flex-end; flex-wrap: wrap; }
    .filters-row .form-group { flex: 1; min-width: 140px; margin: 0; }
    .chart-card { margin-bottom: 24px; padding: 24px; }
    .chart-title { font-size: 16px; font-weight: 600; color: #1a2744; margin: 0 0 16px; }
    .table-card { }
    .table-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #e2e8f0; }
    .table-count { font-size: 14px; color: #64748b; }
    .table-responsive { overflow-x: auto; }
    .vehicle-plate { display: block; font-weight: 600; color: #1a2744; }
    .vehicle-plate + small { color: #64748b; font-size: 12px; }
    .font-semibold { font-weight: 600; }
    .text-center { text-align: center; padding: 32px !important; }
    .empty-state { color: #94a3b8; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 16px; }
    .page-info { font-size: 14px; color: #64748b; }
    .page-btn { padding: 6px 14px; }
    @media (max-width: 768px) {
      .summary-grid { grid-template-columns: repeat(2, 1fr); }
      .filters-row { flex-direction: column; }
    }
  `]
})
export class FuelLogComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('monthlyChart') monthlyChartRef!: ElementRef<HTMLCanvasElement>;

  entries: FuelEntry[] = [];
  vehicles: { id: string; plate: string }[] = [];
  drivers: { id: string; name: string }[] = [];
  summary: FuelSummary = { totalLitres: 0, totalSpend: 0, avgCostPerLitre: 0, totalVehiclesFuelled: 0 };
  loading = false;
  total = 0;
  page = 1;
  pageSize = 20;
  private chart: any = null;
  private destroy$ = new Subject<void>();

  filters = {
    dateFrom: '',
    dateTo: '',
    vehicleId: '',
    driverId: ''
  };

  constructor(private http: HttpClient, private router: Router) {}

  get totalPages(): number { return Math.ceil(this.total / this.pageSize); }

  ngOnInit(): void {
    this.loadVehicles();
    this.loadDrivers();
    this.loadEntries();
  }

  ngAfterViewInit(): void {
    this.loadChartData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.chart) this.chart.destroy();
  }

  loadVehicles(): void {
    this.http.get<ApiResponse<{ id: string; plate: string }[]>>('http://localhost:3000/api/vehicles?limit=200')
      .pipe(takeUntil(this.destroy$))
      .subscribe({ next: res => { if (res.success) this.vehicles = res.data; } });
  }

  loadDrivers(): void {
    this.http.get<ApiResponse<{ id: string; name: string }[]>>('http://localhost:3000/api/drivers?limit=200')
      .pipe(takeUntil(this.destroy$))
      .subscribe({ next: res => { if (res.success) this.drivers = res.data; } });
  }

  loadEntries(): void {
    this.loading = true;
    const params = this.buildParams();
    this.http.get<ApiResponse<PagedData<FuelEntry>>>(`http://localhost:3000/api/fuel-expense?type=fuel&${params}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (res.success) {
            this.entries = res.data.items;
            this.total = res.data.total;
          }
          this.loading = false;
        },
        error: () => { this.loading = false; }
      });
    this.loadSummary(params);
  }

  loadSummary(params: string): void {
    this.http.get<ApiResponse<FuelSummary>>(`http://localhost:3000/api/fuel-expense/summary?type=fuel&${params}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({ next: res => { if (res.success) this.summary = res.data; } });
  }

  loadChartData(): void {
    this.http.get<ApiResponse<{ month: string; total: number }[]>>('http://localhost:3000/api/fuel-expense/monthly?type=fuel')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (res.success) this.renderChart(res.data);
        },
        error: () => {
          // Render with mock data for demonstration
          this.renderChart([
            { month: 'Jun', total: 42000 }, { month: 'Jul', total: 51000 },
            { month: 'Aug', total: 38000 }, { month: 'Sep', total: 65000 },
            { month: 'Oct', total: 58000 }, { month: 'Nov', total: 71000 }
          ]);
        }
      });
  }

  renderChart(data: { month: string; total: number }[]): void {
    if (typeof Chart === 'undefined') return;
    const ctx = this.monthlyChartRef.nativeElement.getContext('2d');
    if (!ctx) return;
    if (this.chart) this.chart.destroy();
    this.chart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: data.map(d => d.month),
        datasets: [{
          label: 'Fuel Spend (₹)',
          data: data.map(d => d.total),
          backgroundColor: 'rgba(14, 165, 233, 0.7)',
          borderColor: '#0ea5e9',
          borderWidth: 1,
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { callback: (v: number) => `₹${(v / 1000).toFixed(0)}k` }
          }
        }
      }
    });
  }

  buildParams(): string {
    const p = new URLSearchParams();
    p.set('page', String(this.page));
    p.set('pageSize', String(this.pageSize));
    if (this.filters.dateFrom) p.set('dateFrom', this.filters.dateFrom);
    if (this.filters.dateTo) p.set('dateTo', this.filters.dateTo);
    if (this.filters.vehicleId) p.set('vehicleId', this.filters.vehicleId);
    if (this.filters.driverId) p.set('driverId', this.filters.driverId);
    return p.toString();
  }

  applyFilters(): void { this.page = 1; this.loadEntries(); }
  clearFilters(): void {
    this.filters = { dateFrom: '', dateTo: '', vehicleId: '', driverId: '' };
    this.applyFilters();
  }
  changePage(p: number): void { this.page = p; this.loadEntries(); }
  logFuel(): void { this.router.navigate(['/fuel-expense/expenses/new'], { queryParams: { type: 'fuel' } }); }
}
