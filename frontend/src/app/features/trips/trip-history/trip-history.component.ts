import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TripsService, Trip, TripDriverRef, TripVehicleRef } from '../../../core/services/trips.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';

@Component({
  selector: 'app-trip-history',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Trip History</h1>
          <p class="page-subtitle">Completed trips filtered by vehicle and date</p>
        </div>
        <a routerLink="/trips" class="btn btn-secondary">Back to Trips</a>
      </div>

      <div class="card mb-6">
        <div class="card-body filters-row">
          <div class="form-group">
            <label>Vehicle</label>
            <select class="form-control" [(ngModel)]="vehicleFilter" (ngModelChange)="applyFilters()">
              <option value="">All Vehicles</option>
              <option *ngFor="let v of vehicles" [value]="v._id">
                {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label>From Date</label>
            <input type="date" class="form-control" [(ngModel)]="fromDate" (ngModelChange)="applyFilters()" />
          </div>
          <div class="form-group">
            <label>To Date</label>
            <input type="date" class="form-control" [(ngModelChange)="applyFilters()" [(ngModel)]="toDate" />
          </div>
          <div class="flex gap-2 items-end">
            <button type="button" class="btn btn-secondary" (click)="clear()">Clear</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="empty-state" *ngIf="!loading && filtered.length === 0">
          <h3>No completed trips</h3>
        </div>
        <div class="table-wrapper" *ngIf="!loading && filtered.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Route</th>
                <th>Driver</th>
                <th>Vehicle</th>
                <th>Completed</th>
                <th>Distance</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let t of filtered">
                <td><a [routerLink]="['/trips', t._id]" class="font-semibold">{{ t.origin }} → {{ t.destination }}</a></td>
                <td>{{ driverName(t.driver) }}</td>
                <td>{{ vehicleName(t.vehicle) }}</td>
                <td>{{ (t.actualEnd || t.scheduledEnd || t.scheduledStart) | date:'medium' }}</td>
                <td>{{ t.distanceKm ? (t.distanceKm + ' km') : '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1200px; margin: 0 auto; }
    .filters-row { display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: var(--space-4); align-items: end; }
    .filters-row .form-group { margin-bottom: 0; }
    @media (max-width: 900px) { .filters-row { grid-template-columns: 1fr; } }
  `]
})
export class TripHistoryComponent implements OnInit {
  trips: Trip[] = [];
  filtered: Trip[] = [];
  vehicles: Vehicle[] = [];
  vehicleFilter = '';
  fromDate = '';
  toDate = '';
  loading = false;

  constructor(
    private tripsService: TripsService,
    private vehiclesService: VehiclesService
  ) {}

  ngOnInit(): void {
    this.loading = true;
    forkJoin({
      tripsRes: this.tripsService.list({ status: 'completed', limit: 200 }),
      vehiclesRes: this.vehiclesService.list({ limit: 200 })
    }).subscribe(({ tripsRes, vehiclesRes }) => {
      this.loading = false;
      this.trips = tripsRes.data || [];
      this.vehicles = vehiclesRes.data || [];
      this.applyFilters();
    });
  }

  applyFilters(): void {
    this.filtered = this.trips.filter(t => {
      const vid = typeof t.vehicle === 'string' ? t.vehicle : t.vehicle?._id;
      if (this.vehicleFilter && vid !== this.vehicleFilter) return false;
      const dt = new Date(t.actualEnd || t.scheduledEnd || t.scheduledStart).getTime();
      if (this.fromDate && dt < new Date(this.fromDate).getTime()) return false;
      if (this.toDate) {
        const end = new Date(this.toDate);
        end.setHours(23, 59, 59, 999);
        if (dt > end.getTime()) return false;
      }
      return true;
    });
  }

  clear(): void {
    this.vehicleFilter = '';
    this.fromDate = '';
    this.toDate = '';
    this.applyFilters();
  }

  driverName(driver: TripDriverRef | string): string {
    return typeof driver === 'string' ? driver : driver?.name || '—';
  }

  vehicleName(vehicle: TripVehicleRef | string): string {
    if (typeof vehicle === 'string') return vehicle;
    return `${vehicle?.registrationNumber || vehicle?.plateNumber || ''} · ${vehicle?.make || ''} ${vehicle?.model || ''}`.trim();
  }
}
