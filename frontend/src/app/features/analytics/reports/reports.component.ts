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

interface AiAnomaly {
  severity: 'warning' | 'danger' | 'info';
  title: string;
  detail: string;
}

interface AiInsightsPayload {
  mode: 'gemini' | 'statistical';
  model?: string;
  summary: string;
  highlights: string[];
  recommendations: string[];
  answer?: string;
  fallbackReason?: string;
}

interface AiAnalyticsResponse {
  snapshot: {
    scope: 'fleet' | 'driver';
    anomalies: AiAnomaly[];
  };
  ai: AiInsightsPayload;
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
          <select class="filter-select" [(ngModel)]="rangeDays" (ngModelChange)="onRangeChange()">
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

      <!-- FleetPilot AI Insights & Q&A -->
      <div class="card ai-card mb-6">
        <div class="card-header ai-header">
          <div class="flex items-center gap-3">
            <h3>FleetPilot AI Insights</h3>
            <span *ngIf="aiInsights" class="badge" [ngClass]="aiInsights.mode === 'gemini' ? 'badge-accent' : 'badge-primary'">
              {{ aiInsights.mode === 'gemini' ? ('Gemini AI · ' + (aiInsights.model || 'Flash')) : 'Statistical Engine' }}
            </span>
          </div>
          <button type="button" class="btn btn-primary btn-sm" (click)="loadAiInsights()" [disabled]="aiLoading">
            {{ aiLoading ? 'Analyzing...' : 'Refresh AI Insights' }}
          </button>
        </div>

        <div class="card-body">
          <div class="alert alert-danger" *ngIf="aiError">{{ aiError }}</div>

          <div class="flex items-center gap-3" *ngIf="aiLoading">
            <div class="spinner"></div>
            <span class="text-sm text-muted">Analyzing live fleet data...</span>
          </div>

          <ng-container *ngIf="!aiLoading && aiInsights">
            <p class="ai-summary">{{ aiInsights.summary }}</p>

            <div class="ai-columns">
              <div class="ai-box">
                <h4>Key Highlights</h4>
                <ul>
                  <li *ngFor="let item of aiInsights.highlights">{{ item }}</li>
                </ul>
              </div>
              <div class="ai-box">
                <h4>Recommendations</h4>
                <ul>
                  <li *ngFor="let rec of aiInsights.recommendations">{{ rec }}</li>
                </ul>
              </div>
            </div>

            <div class="anomalies-wrap" *ngIf="aiAnomalies.length > 0">
              <h4>Detected Alerts &amp; Anomalies</h4>
              <div class="anomaly-list">
                <div *ngFor="let a of aiAnomalies" class="anomaly-item" [class.danger]="a.severity === 'danger'">
                  <strong>{{ a.title }}:</strong> {{ a.detail }}
                </div>
              </div>
            </div>
          </ng-container>

          <!-- Ask FleetPilot AI -->
          <div class="ai-ask-section">
            <div class="quick-prompts">
              <button type="button" class="prompt-chip" *ngFor="let q of quickQuestions" (click)="askQuickQuestion(q)">
                {{ q }}
              </button>
            </div>
            <form class="ai-ask-form" (ngSubmit)="askAi()">
              <input type="text" class="form-control" [(ngModel)]="aiQuestion" name="aiQuestion"
                placeholder="Ask FleetPilot AI about your trips, fuel efficiency, maintenance, or costs..." />
              <button type="submit" class="btn btn-primary" [disabled]="askingAi || !aiQuestion.trim()">
                {{ askingAi ? 'Thinking...' : 'Ask AI' }}
              </button>
            </form>
            <div class="ai-answer-box" *ngIf="aiAnswer">
              <div class="ai-answer-label">FleetPilot AI Answer</div>
              <p>{{ aiAnswer }}</p>
            </div>
          </div>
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
    .ai-card { border: 1px solid rgba(14, 165, 233, 0.25); }
    .ai-summary { font-size: 0.95rem; color: var(--color-gray-800); margin-bottom: 1rem; line-height: 1.5; }
    .ai-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem; }
    @media (max-width: 768px) { .ai-columns { grid-template-columns: 1fr; } }
    .ai-box { background: var(--color-gray-50); border: 1px solid var(--color-gray-200); border-radius: var(--radius-lg); padding: 1rem; }
    .ai-box h4, .anomalies-wrap h4 { font-size: 0.85rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-primary); margin: 0 0 0.5rem; }
    .ai-box ul { margin: 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: 0.35rem; font-size: 0.875rem; color: var(--color-gray-700); }
    .anomalies-wrap { margin-bottom: 1rem; }
    .anomaly-list { display: flex; flex-direction: column; gap: 0.45rem; }
    .anomaly-item { padding: 0.6rem 0.85rem; border-radius: var(--radius-md); background: #fffbeb; border: 1px solid #fde68a; color: #92400e; font-size: 0.85rem; }
    .anomaly-item.danger { background: #fef2f2; border-color: #fecaca; color: #b91c1c; }
    .ai-ask-section { border-top: 1px solid var(--color-gray-200); padding-top: 1rem; margin-top: 0.5rem; }
    .quick-prompts { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
    .prompt-chip { background: var(--color-gray-100); border: 1px solid var(--color-gray-300); border-radius: 9999px; padding: 0.3rem 0.75rem; font-size: 0.78rem; color: var(--color-gray-700); cursor: pointer; }
    .prompt-chip:hover { background: #e0f2fe; border-color: #0ea5e9; color: #0369a1; }
    .ai-ask-form { display: flex; gap: 0.75rem; }
    .ai-answer-box { margin-top: 0.85rem; padding: 0.9rem 1rem; border-radius: var(--radius-lg); background: #f0f9ff; border: 1px solid #bae6fd; }
    .ai-answer-label { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #0369a1; margin-bottom: 0.3rem; }
    .ai-answer-box p { margin: 0; font-size: 0.9rem; color: var(--color-gray-800); line-height: 1.5; }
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

  aiInsights: AiInsightsPayload | null = null;
  aiAnomalies: AiAnomaly[] = [];
  aiLoading = false;
  aiError = '';
  aiQuestion = '';
  aiAnswer = '';
  askingAi = false;
  readonly quickQuestions = [
    'Which vehicle has the highest cost per km?',
    'Summarize fuel efficiency and spend',
    'What maintenance needs attention?'
  ];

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
    this.loadAiInsights();
  }

  onRangeChange(): void {
    this.recompute();
    this.loadAiInsights();
  }

  loadAiInsights(): void {
    this.aiLoading = true;
    this.aiError = '';
    this.api.get<AiAnalyticsResponse>('/api/analytics/ai-insights', { days: this.rangeDays }).subscribe({
      next: (res) => {
        this.aiLoading = false;
        this.aiInsights = res.data?.ai || null;
        this.aiAnomalies = res.data?.snapshot?.anomalies || [];
      },
      error: (err) => {
        this.aiLoading = false;
        this.aiError = err.friendlyMessage || err.error?.message || 'Unable to generate AI insights right now.';
      }
    });
  }

  askQuickQuestion(q: string): void {
    this.aiQuestion = q;
    this.askAi();
  }

  askAi(): void {
    const question = this.aiQuestion.trim();
    if (!question || this.askingAi) return;
    this.askingAi = true;
    this.aiError = '';
    this.api.post<AiAnalyticsResponse>('/api/analytics/ai-ask', { question, days: this.rangeDays }).subscribe({
      next: (res) => {
        this.askingAi = false;
        this.aiAnswer = res.data?.ai?.answer || res.data?.ai?.summary || '';
        if (res.data?.ai) this.aiInsights = res.data.ai;
        if (res.data?.snapshot?.anomalies) this.aiAnomalies = res.data.snapshot.anomalies;
      },
      error: (err) => {
        this.askingAi = false;
        this.aiError = err.friendlyMessage || err.error?.message || 'Unable to answer your question right now.';
      }
    });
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
