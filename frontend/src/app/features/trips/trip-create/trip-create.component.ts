import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { TripsService, Trip, TripDriverRef, TripVehicleRef } from '../../../core/services/trips.service';
import { Driver } from '../../drivers/driver.model';

@Component({
  selector: 'app-trip-create',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ isEditMode ? 'Edit Trip' : 'Schedule Trip' }}</h1>
          <p class="page-subtitle">{{ isEditMode ? 'Update route, schedule, or assigned resources' : 'Assign an available driver and vehicle to a new trip' }}</p>
        </div>
        <a routerLink="/trips" class="btn btn-secondary">Back to Trips</a>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading trip form...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="card form-card" *ngIf="!loading">
        <div class="card-header">
          <h3>Trip Details</h3>
        </div>
        <form [formGroup]="tripForm" (ngSubmit)="onSubmit()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-2">
              <div class="form-group">
                <label for="origin">Origin *</label>
                <input id="origin" type="text" class="form-control" [class.is-invalid]="isFieldInvalid('origin')"
                  formControlName="origin" placeholder="e.g. Mumbai Depot" />
                <div class="form-error" *ngIf="isFieldInvalid('origin')">Origin is required.</div>
              </div>

              <div class="form-group">
                <label for="destination">Destination *</label>
                <input id="destination" type="text" class="form-control" [class.is-invalid]="isFieldInvalid('destination')"
                  formControlName="destination" placeholder="e.g. Pune Hub" />
                <div class="form-error" *ngIf="isFieldInvalid('destination')">Destination is required.</div>
              </div>

              <div class="form-group">
                <label for="driver">Available Driver *</label>
                <select id="driver" class="form-control" [class.is-invalid]="isFieldInvalid('driver')" formControlName="driver">
                  <option value="">Select available driver</option>
                  <option *ngFor="let d of availableDrivers" [value]="d._id">
                    {{ d.name }} ({{ d.licenseNumber }})
                  </option>
                </select>
                <div class="form-error" *ngIf="isFieldInvalid('driver')">Driver is required.</div>
                <span class="form-hint" *ngIf="availableDrivers.length === 0">No available drivers found.</span>
              </div>

              <div class="form-group">
                <label for="vehicle">Available Vehicle *</label>
                <select id="vehicle" class="form-control" [class.is-invalid]="isFieldInvalid('vehicle')" formControlName="vehicle">
                  <option value="">Select available vehicle</option>
                  <option *ngFor="let v of availableVehicles" [value]="v._id">
                    {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                  </option>
                </select>
                <div class="form-error" *ngIf="isFieldInvalid('vehicle')">Vehicle is required.</div>
                <span class="form-hint" *ngIf="availableVehicles.length === 0">No available vehicles found.</span>
              </div>

              <div class="form-group">
                <label for="scheduledStart">Scheduled Start *</label>
                <input id="scheduledStart" type="datetime-local" class="form-control"
                  [class.is-invalid]="isFieldInvalid('scheduledStart')" formControlName="scheduledStart" />
                <div class="form-error" *ngIf="isFieldInvalid('scheduledStart')">Scheduled start date/time is required.</div>
              </div>

              <div class="form-group">
                <label for="scheduledEnd">Scheduled End</label>
                <input id="scheduledEnd" type="datetime-local" class="form-control" formControlName="scheduledEnd" />
              </div>

              <div class="form-group">
                <label for="distanceKm">Distance (km)</label>
                <input id="distanceKm" type="number" min="0" step="0.1" class="form-control"
                  [class.is-invalid]="isFieldInvalid('distanceKm')" formControlName="distanceKm" placeholder="e.g. 150" />
                <div class="form-error" *ngIf="isFieldInvalid('distanceKm')">Distance must be 0 or greater.</div>
              </div>
            </div>

            <div class="form-group">
              <label for="notes">Notes</label>
              <textarea id="notes" class="form-control" formControlName="notes"
                placeholder="Cargo details, route notes, special instructions..."></textarea>
            </div>
          </div>

          <div class="card-footer flex justify-end gap-3">
            <a routerLink="/trips" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              <span *ngIf="saving" class="spinner spinner-sm spinner-white"></span>
              {{ saving ? 'Saving...' : (isEditMode ? 'Update Trip' : 'Create Trip') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 960px; margin: 0 auto; }
    .form-card { margin-top: 0.5rem; }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
  `]
})
export class TripCreateComponent implements OnInit {
  tripForm!: FormGroup;
  tripId: string | null = null;
  isEditMode = false;
  loading = false;
  saving = false;
  errorMessage = '';
  availableDrivers: Driver[] = [];
  availableVehicles: Vehicle[] = [];

  constructor(
    private fb: FormBuilder,
    private api: ApiService,
    private vehiclesService: VehiclesService,
    private tripsService: TripsService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.tripForm = this.fb.group({
      origin: ['', [Validators.required]],
      destination: ['', [Validators.required]],
      driver: ['', [Validators.required]],
      vehicle: ['', [Validators.required]],
      scheduledStart: ['', [Validators.required]],
      scheduledEnd: [''],
      distanceKm: [0, [Validators.min(0)]],
      notes: ['']
    });

    this.tripId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.tripId;
    this.loadFormData();
  }

  private toDateTimeLocal(iso?: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  private loadFormData(): void {
    this.loading = true;
    forkJoin({
      driversRes: this.api.get<Driver[]>('/api/drivers', { status: 'available', limit: 200 }),
      vehiclesRes: this.vehiclesService.list({ status: 'available', limit: 200 }),
      tripRes: this.tripId ? this.tripsService.get(this.tripId) : of(null)
    }).subscribe({
      next: ({ driversRes, vehiclesRes, tripRes }) => {
        this.loading = false;
        this.availableDrivers = driversRes.data || [];
        this.availableVehicles = vehiclesRes.data || [];

        if (tripRes?.success && tripRes.data) {
          const t: Trip = tripRes.data;
          const driverObj = typeof t.driver === 'object' ? (t.driver as TripDriverRef) : null;
          const vehicleObj = typeof t.vehicle === 'object' ? (t.vehicle as TripVehicleRef) : null;
          const driverId = driverObj ? driverObj._id : String(t.driver || '');
          const vehicleId = vehicleObj ? vehicleObj._id : String(t.vehicle || '');

          if (driverObj && !this.availableDrivers.some(d => d._id === driverObj._id)) {
            this.availableDrivers = [driverObj as unknown as Driver, ...this.availableDrivers];
          }
          if (vehicleObj && !this.availableVehicles.some(v => v._id === vehicleObj._id)) {
            this.availableVehicles = [vehicleObj as Vehicle, ...this.availableVehicles];
          }

          this.tripForm.patchValue({
            origin: t.origin,
            destination: t.destination,
            driver: driverId,
            vehicle: vehicleId,
            scheduledStart: this.toDateTimeLocal(t.scheduledStart),
            scheduledEnd: this.toDateTimeLocal(t.scheduledEnd),
            distanceKm: t.distanceKm ?? 0,
            notes: t.notes || ''
          });
        } else if (!this.tripId) {
          const qp = this.route.snapshot.queryParamMap;
          const origin = qp.get('origin') || '';
          const destination = qp.get('destination') || '';
          const vehicle = qp.get('vehicle') || '';
          const distanceKm = qp.get('distanceKm');
          if (origin || destination || vehicle || distanceKm) {
            this.tripForm.patchValue({
              origin,
              destination,
              vehicle: this.availableVehicles.some(v => v._id === vehicle) ? vehicle : '',
              distanceKm: distanceKm ? Number(distanceKm) : 0
            });
          }
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load trip form data.';
      }
    });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.tripForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.tripForm.invalid) {
      this.tripForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const v = this.tripForm.value;
    const payload: Record<string, any> = {
      origin: String(v.origin || '').trim(),
      destination: String(v.destination || '').trim(),
      driver: v.driver,
      vehicle: v.vehicle,
      scheduledStart: new Date(v.scheduledStart).toISOString(),
      scheduledEnd: v.scheduledEnd ? new Date(v.scheduledEnd).toISOString() : null,
      distanceKm: Number(v.distanceKm || 0),
      notes: String(v.notes || '').trim()
    };

    const req$ = this.isEditMode && this.tripId
      ? this.tripsService.update(this.tripId, payload)
      : this.tripsService.create(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.router.navigate(['/trips']);
        } else {
          this.errorMessage = res.message || 'Failed to save trip.';
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save trip.';
      }
    });
  }
}
