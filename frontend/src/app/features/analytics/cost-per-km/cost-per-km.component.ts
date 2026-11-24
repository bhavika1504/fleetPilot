import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import Chart from 'chart.js/auto';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { TripsService, Trip } from '../../../core/services/trips.service';
import { FuelExpenseService, FuelLog, Expense } from '../../../core/services/fuel-expense.service';
import { MaintenanceService, MaintenanceRecord } from '../../../core/services/maintenance.service';

interface CostPerKmRow {
  label: string;
  distanceKm: number;
  totalCost: number;
  costPerKm: number;
}

@Component({
  selector: 'app-cost-per-km',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Cost per Kilometre</h1>
          <p class="page-subtitle">Operating cost (fuel + expenses + maintenance) per km by vehicle</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="load()" [disabled]="loading">Refresh</button>
      </div>

      <div class="card mb-6">
        <div class="card-header"><h3>Cost per km by Vehicle (₹/km)</h3></div>
        <div class="card-body chart-body"><canvas #barCanvas></canvas></div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Per-Vehicle Cost Breakdown</h3></div>
        <div class="card-body" *ngIf="loading"><div class="spinner"></div></div>
        <div class="table-wrapper" *ngIf="!loading">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Total Distance (km)</th>
                <th>Total Operating Cost</th>
                <th>Cost / km</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of rows">
                <td class="font-semibold">{{ row.label }}</td>
                <td>{{ row.distanceKm | number:'1.0-1' }}</td>
                <td>₹{{ row.totalCost | number:'1.0-2' }}</td>
                <td class="font-semibold text-accent">₹{{ row.costPerKm | number:'1.2-2' }}</td>
              </tr>
              <tr *ngIf="rows.length === 0">
                <td colspan="4" class="text-center text-muted">No vehicle cost data available.</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1200px; margin: 0 auto; }
    .chart-body { position: relative; height: 280px; }
  `]
})
export class CostPerKmComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('barCanvas') barCanvas?: ElementRef<HTMLCanvasElement>;
  rows: CostPerKmRow[] = [];
  loading = false;
  private chart?: Chart;
  private viewReady = false;

  constructor(
    private vehiclesService: VehiclesService,
    private tripsService: TripsService,
    private fuelExpenseService: FuelExpenseService,
    private maintenanceService: MaintenanceService
  ) {}

  ngOnInit(): void { this.load(); }
  ngAfterViewInit(): void { this.viewReady = true; this.renderChart(); }
  ngOnDestroy(): void { this.chart?.destroy(); }

  private refId(ref: any): string {
    if (!ref) return '';
    return typeof ref === 'string' ? ref : String(ref._id || '');
  }

  load(): void {
    this.loading = true;
    forkJoin({
      vehiclesRes: this.vehiclesService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as Vehicle[], message: '' }))),
      tripsRes: this.tripsService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as Trip[], message: '' }))),
      fuelRes: this.fuelExpenseService.listFuelLogs({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as FuelLog[], message: '' }))),
      expRes: this.fuelExpenseService.listExpenses({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as Expense[], message: '' }))),
      maintRes: this.maintenanceService.list({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as MaintenanceRecord[], message: '' })))
    }).subscribe(({ vehiclesRes, tripsRes, fuelRes, expRes, maintRes }) => {
      this.loading = false;
      const map = new Map<string, CostPerKmRow>();
      for (const v of vehiclesRes.data || []) {
        map.set(v._id, {
          label: `${v.registrationNumber || v.plateNumber || ''} · ${v.make} ${v.model}`.trim(),
          distanceKm: 0,
          totalCost: 0,
          costPerKm: 0
        });
      }
      for (const t of tripsRes.data || []) {
        const r = map.get(this.refId(t.vehicle));
        if (r) r.distanceKm += Number(t.distanceKm) || 0;
      }
      for (const f of fuelRes.data || []) {
        const r = map.get(this.refId(f.vehicle));
        if (r) r.totalCost += Number(f.totalCost) || 0;
      }
      for (const e of expRes.data || []) {
        const r = map.get(this.refId(e.vehicle));
        if (r) r.totalCost += Number(e.amount) || 0;
      }
      for (const m of maintRes.data || []) {
        const r = map.get(this.refId(m.vehicle));
        if (r) r.totalCost += Number(m.cost) || 0;
      }
      this.rows = Array.from(map.values()).map(r => ({
        ...r,
        costPerKm: r.distanceKm > 0 ? r.totalCost / r.distanceKm : 0
      }));
      if (this.viewReady) this.renderChart();
    });
  }

  private renderChart(): void {
    this.chart?.destroy();
    if (!this.barCanvas?.nativeElement) return;
    this.chart = new Chart(this.barCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels: this.rows.length ? this.rows.map(r => r.label) : ['No data'],
        datasets: [{
          label: '₹ / km',
          data: this.rows.length ? this.rows.map(r => Number(r.costPerKm.toFixed(2))) : [0],
          backgroundColor: '#0ea5e9'
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}
