import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { MaintenanceService, MaintenanceRecord, MaintenanceVehicleRef } from '../../../core/services/maintenance.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';

@Component({
  selector: 'app-service-history',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Service History</h1>
          <p class="page-subtitle">Completed maintenance logs per vehicle</p>
        </div>
        <a routerLink="/maintenance" class="btn btn-secondary">Back to Schedule</a>
      </div>

      <div class="card mb-6">
        <div class="card-body flex items-end gap-4 flex-wrap">
          <div class="form-group" style="min-width: 260px; margin-bottom: 0;">
            <label for="vehFilter">Filter by Vehicle</label>
            <select id="vehFilter" class="form-control" [(ngModel)]="vehicleFilter" (ngModelChange)="applyFilter()">
              <option value="">All Vehicles</option>
              <option *ngFor="let v of vehicles" [value]="v._id">
                {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
              </option>
            </select>
          </div>
          <button type="button" class="btn btn-secondary" (click)="load()" [disabled]="loading">Refresh</button>
        </div>
      </div>

      <div class="card">
        <div class="empty-state" *ngIf="!loading && filtered.length === 0">
          <h3>No completed maintenance records</h3>
        </div>
        <div class="table-wrapper" *ngIf="!loading && filtered.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Completed Date</th>
                <th>Vehicle</th>
                <th>Type</th>
                <th>Description</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let rec of filtered">
                <td>{{ (rec.completedDate || rec.scheduledDate) | date:'mediumDate' }}</td>
                <td class="font-semibold">{{ vehicleLabel(rec.vehicle) }}</td>
                <td class="capitalize">{{ rec.type.replace('_', ' ') }}</td>
                <td>{{ rec.description || '—' }}</td>
                <td class="font-semibold">₹{{ (rec.cost || 0) | number:'1.0-2' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1200px; margin: 0 auto; }
    .capitalize { text-transform: capitalize; }
  `]
})
export class ServiceHistoryComponent implements OnInit {
  records: MaintenanceRecord[] = [];
  filtered: MaintenanceRecord[] = [];
  vehicles: Vehicle[] = [];
  vehicleFilter = '';
  loading = false;

  constructor(
    private maintenanceService: MaintenanceService,
    private vehiclesService: VehiclesService
  ) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    forkJoin({
      maintRes: this.maintenanceService.list({ status: 'completed', limit: 200 }),
      vehiclesRes: this.vehiclesService.list({ limit: 200 })
    }).subscribe(({ maintRes, vehiclesRes }) => {
      this.loading = false;
      this.records = maintRes.data || [];
      this.vehicles = vehiclesRes.data || [];
      this.applyFilter();
    });
  }

  applyFilter(): void {
    this.filtered = this.records.filter(r => {
      if (!this.vehicleFilter) return true;
      const vid = typeof r.vehicle === 'string' ? r.vehicle : r.vehicle?._id;
      return vid === this.vehicleFilter;
    });
  }

  vehicleLabel(vehicle: MaintenanceVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} · ${vehicle.make} ${vehicle.model}`.trim();
  }
}
