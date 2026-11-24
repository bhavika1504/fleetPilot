import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { catchError, forkJoin, of } from 'rxjs';
import Chart from 'chart.js/auto';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { FuelExpenseService, FuelLog } from '../../../core/services/fuel-expense.service';

interface FuelEfficiencyRow {
  label: string;
  fillUps: number;
  totalLiters: number;
  distanceKm: number;
  kmPerLiter: number;
}

@Component({
  selector: 'app-fuel-efficiency',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Fuel Efficiency</h1>
          <p class="page-subtitle">Average mileage (km/l) per vehicle from odometer & fill-up logs</p>
        </div>
        <button type="button" class="btn btn-secondary" (click)="load()" [disabled]="loading">Refresh</button>
      </div>

      <div class="card mb-6">
        <div class="card-header"><h3>Mileage Comparison (km/l)</h3></div>
        <div class="card-body chart-body"><canvas #effCanvas></canvas></div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Per-Vehicle Fuel Efficiency</h3></div>
        <div class="card-body" *ngIf="loading"><div class="spinner"></div></div>
        <div class="table-wrapper" *ngIf="!loading">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Fill-ups</th>
                <th>Total Liters</th>
                <th>Odometer Distance (km)</th>
                <th>Mileage (km/l)</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let row of rows">
                <td class="font-semibold">{{ row.label }}</td>
                <td>{{ row.fillUps }}</td>
                <td>{{ row.totalLiters | number:'1.1-2' }} L</td>
                <td>{{ row.distanceKm | number:'1.0-0' }} km</td>
                <td class="font-semibold text-success">{{ row.kmPerLiter | number:'1.1-2' }}</td>
              </tr>
              <tr *ngIf="rows.length === 0">
                <td colspan="5" class="text-center text-muted">No fuel logs available.</td>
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
export class FuelEfficiencyComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('effCanvas') effCanvas?: ElementRef<HTMLCanvasElement>;
  rows: FuelEfficiencyRow[] = [];
  loading = false;
  private chart?: Chart;
  private viewReady = false;

  constructor(
    private vehiclesService: VehiclesService,
    private fuelExpenseService: FuelExpenseService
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
      fuelRes: this.fuelExpenseService.listFuelLogs({ limit: 200 }).pipe(catchError(() => of({ success: true, data: [] as FuelLog[], message: '' })))
    }).subscribe(({ vehiclesRes, fuelRes }) => {
      this.loading = false;
      const logsByVehicle = new Map<string, FuelLog[]>();
      for (const l of fuelRes.data || []) {
        const id = this.refId(l.vehicle);
        if (!id) continue;
        if (!logsByVehicle.has(id)) logsByVehicle.set(id, []);
        logsByVehicle.get(id)!.push(l);
      }

      this.rows = (vehiclesRes.data || []).map(v => {
        const logs = (logsByVehicle.get(v._id) || []).slice().sort((a, b) => (a.odometer || 0) - (b.odometer || 0));
        const totalLiters = logs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
        let distanceKm = 0;
        let kmPerLiter = 0;
        if (logs.length >= 2) {
          distanceKm = Math.max(0, (Number(logs[logs.length - 1].odometer) || 0) - (Number(logs[0].odometer) || 0));
          const usedLiters = logs.slice(1).reduce((s, l) => s + (Number(l.liters) || 0), 0);
          kmPerLiter = usedLiters > 0 ? distanceKm / usedLiters : 0;
        }
        return {
          label: `${v.registrationNumber || v.plateNumber || ''} · ${v.make} ${v.model}`.trim(),
          fillUps: logs.length,
          totalLiters,
          distanceKm,
          kmPerLiter
        };
      });
      if (this.viewReady) this.renderChart();
    });
  }

  private renderChart(): void {
    this.chart?.destroy();
    if (!this.effCanvas?.nativeElement) return;
    this.chart = new Chart(this.effCanvas.nativeElement, {
      type: 'bar',
      data: {
        labels: this.rows.length ? this.rows.map(r => r.label) : ['No data'],
        datasets: [{
          label: 'km / L',
          data: this.rows.length ? this.rows.map(r => Number(r.kmPerLiter.toFixed(2))) : [0],
          backgroundColor: '#22c55e'
        }]
      },
      options: { responsive: true, maintainAspectRatio: false }
    });
  }
}
