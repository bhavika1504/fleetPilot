import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { TripsService, Trip, TripDriverRef, TripVehicleRef, TripStatus } from '../../../core/services/trips.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-trip-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title" *ngIf="trip; else defaultTitle">{{ trip.origin }} → {{ trip.destination }}</h1>
          <ng-template #defaultTitle><h1 class="page-title">Trip Details</h1></ng-template>
          <p class="page-subtitle">Manage trip lifecycle and inspect assigned resources</p>
        </div>
        <div class="flex gap-3">
          <a routerLink="/trips" class="btn btn-secondary">Back to Trips</a>
          <a *ngIf="trip && trip.status === 'scheduled' && canManage" [routerLink]="['/trips', trip._id, 'edit']" class="btn btn-secondary">Edit</a>
        </div>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading trip details...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>
      <div class="alert alert-success" *ngIf="successMessage">{{ successMessage }}</div>

      <div *ngIf="!loading && trip" class="grid grid-cols-2">
        <div class="card">
          <div class="card-header">
            <h3>Route & Schedule</h3>
            <span class="badge" [ngClass]="statusBadgeClass(trip.status)">{{ trip.status.replace('_', ' ') }}</span>
          </div>
          <div class="card-body">
            <div class="detail-row">
              <span class="text-muted text-sm">Origin</span>
              <span class="font-semibold">{{ trip.origin }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Destination</span>
              <span class="font-semibold">{{ trip.destination }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Distance</span>
              <span>{{ trip.distanceKm ? (trip.distanceKm + ' km') : '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Scheduled Start</span>
              <span>{{ trip.scheduledStart | date:'medium' }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Scheduled End</span>
              <span>{{ trip.scheduledEnd ? (trip.scheduledEnd | date:'medium') : '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Actual Start</span>
              <span>{{ trip.actualStart ? (trip.actualStart | date:'medium') : '—' }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Actual End</span>
              <span>{{ trip.actualEnd ? (trip.actualEnd | date:'medium') : '—' }}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Assigned Resources & Actions</h3>
          </div>
          <div class="card-body">
            <div class="detail-row">
              <span class="text-muted text-sm">Driver</span>
              <span class="font-semibold">{{ driverText(trip.driver) }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Vehicle</span>
              <span class="font-semibold">{{ vehicleText(trip.vehicle) }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Notes</span>
              <span>{{ trip.notes || '—' }}</span>
            </div>
          </div>
          <div class="card-footer flex gap-3 flex-wrap" *ngIf="trip.status === 'scheduled' || trip.status === 'in_progress'">
            <button type="button" class="btn btn-primary" *ngIf="trip.status === 'scheduled'"
              (click)="changeStatus('in_progress')" [disabled]="updating">
              Start Trip
            </button>
            <button type="button" class="btn btn-success" *ngIf="trip.status === 'in_progress'"
              (click)="changeStatus('completed')" [disabled]="updating">
              Complete Trip
            </button>
            <button type="button" class="btn btn-danger"
              (click)="changeStatus('cancelled')" [disabled]="updating">
              Cancel Trip
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1000px; margin: 0 auto; }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .detail-row {
      display: flex; justify-content: space-between; align-items: center; gap: 1rem;
      padding: 0.625rem 0; border-bottom: 1px solid var(--color-gray-100);
    }
    .detail-row:last-child { border-bottom: none; }
  `]
})
export class TripDetailComponent implements OnInit {
  trip: Trip | null = null;
  loading = false;
  updating = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private route: ActivatedRoute,
    private tripsService: TripsService,
    private authService: AuthService
  ) {}

  get canManage(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadTrip(id);
    }
  }

  private loadTrip(id: string): void {
    this.loading = true;
    this.errorMessage = '';
    this.tripsService.get(id).subscribe({
      next: (res) => {
        this.loading = false;
        this.trip = res.data || null;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load trip.';
      }
    });
  }

  changeStatus(status: TripStatus): void {
    if (!this.trip) return;
    this.updating = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.tripsService.updateStatus(this.trip._id, status).subscribe({
      next: (res) => {
        this.updating = false;
        if (res.success && res.data) {
          this.trip = res.data;
          this.successMessage = `Trip marked as ${status.replace('_', ' ')}.`;
        } else {
          this.errorMessage = res.message || 'Failed to update trip status.';
        }
      },
      error: (err) => {
        this.updating = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to update trip status.';
      }
    });
  }

  driverText(driver: TripDriverRef | string): string {
    if (!driver) return '—';
    if (typeof driver === 'string') return driver;
    return `${driver.name}${driver.licenseNumber ? ' (' + driver.licenseNumber + ')' : ''}`;
  }

  vehicleText(vehicle: TripVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} — ${vehicle.make} ${vehicle.model}`;
  }

  statusBadgeClass(status: string): string {
    switch (status) {
      case 'scheduled': return 'badge-primary';
      case 'in_progress': return 'badge-warning';
      case 'completed': return 'badge-success';
      default: return 'badge-gray';
    }
  }
}
