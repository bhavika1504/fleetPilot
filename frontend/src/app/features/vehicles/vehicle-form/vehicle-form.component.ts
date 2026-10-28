import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { VehiclesService } from '../../../core/services/vehicles.service';

@Component({
  selector: 'app-vehicle-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ isEditMode ? 'Edit Vehicle' : 'Add Vehicle' }}</h1>
          <p class="page-subtitle">{{ isEditMode ? 'Update vehicle specifications and status' : 'Register a new vehicle to your fleet' }}</p>
        </div>
        <a routerLink="/vehicles" class="btn btn-secondary">Back to Vehicles</a>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading vehicle details...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">
        {{ errorMessage }}
      </div>

      <div class="card form-card" *ngIf="!loading">
        <div class="card-header">
          <h3>Vehicle Details</h3>
        </div>
        <form [formGroup]="vehicleForm" (ngSubmit)="onSubmit()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-2">
              <div class="form-group">
                <label for="registrationNumber">Registration Number *</label>
                <input id="registrationNumber" type="text" class="form-control"
                  [class.is-invalid]="isFieldInvalid('registrationNumber')"
                  formControlName="registrationNumber" placeholder="e.g. MH12AB1234" />
                <div class="form-error" *ngIf="isFieldInvalid('registrationNumber')">
                  Registration number is required.
                </div>
              </div>

              <div class="form-group">
                <label for="make">Make *</label>
                <input id="make" type="text" class="form-control"
                  [class.is-invalid]="isFieldInvalid('make')"
                  formControlName="make" placeholder="e.g. Tata" />
                <div class="form-error" *ngIf="isFieldInvalid('make')">
                  Make is required.
                </div>
              </div>

              <div class="form-group">
                <label for="model">Model *</label>
                <input id="model" type="text" class="form-control"
                  [class.is-invalid]="isFieldInvalid('model')"
                  formControlName="model" placeholder="e.g. Ace Gold" />
                <div class="form-error" *ngIf="isFieldInvalid('model')">
                  Model is required.
                </div>
              </div>

              <div class="form-group">
                <label for="year">Year</label>
                <input id="year" type="number" class="form-control"
                  [class.is-invalid]="isFieldInvalid('year')"
                  formControlName="year" placeholder="e.g. 2024" />
                <div class="form-error" *ngIf="isFieldInvalid('year')">
                  Year must be between 1950 and 2100.
                </div>
              </div>

              <div class="form-group">
                <label for="type">Type *</label>
                <select id="type" class="form-control" formControlName="type">
                  <option value="truck">Truck</option>
                  <option value="van">Van</option>
                  <option value="car">Car</option>
                  <option value="bus">Bus</option>
                  <option value="pickup">Pickup</option>
                  <option value="trailer">Trailer</option>
                </select>
              </div>

              <div class="form-group">
                <label for="fuelType">Fuel Type *</label>
                <select id="fuelType" class="form-control" formControlName="fuelType">
                  <option value="diesel">Diesel</option>
                  <option value="petrol">Petrol</option>
                  <option value="electric">Electric</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="cng">CNG</option>
                </select>
              </div>

              <div class="form-group">
                <label for="status">Status *</label>
                <select id="status" class="form-control" formControlName="status">
                  <option value="available">Available</option>
                  <option value="in_use">In Use</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <div class="card-footer flex justify-end gap-3">
            <a routerLink="/vehicles" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              <span *ngIf="saving" class="spinner spinner-sm spinner-white"></span>
              {{ saving ? 'Saving...' : (isEditMode ? 'Update Vehicle' : 'Create Vehicle') }}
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
export class VehicleFormComponent implements OnInit {
  vehicleForm!: FormGroup;
  vehicleId: string | null = null;
  isEditMode = false;
  loading = false;
  saving = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private vehiclesService: VehiclesService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.vehicleForm = this.fb.group({
      registrationNumber: ['', [Validators.required]],
      make: ['', [Validators.required]],
      model: ['', [Validators.required]],
      year: [new Date().getFullYear(), [Validators.min(1950), Validators.max(2100)]],
      type: ['truck', [Validators.required]],
      fuelType: ['diesel', [Validators.required]],
      status: ['available', [Validators.required]]
    });

    this.vehicleId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.vehicleId;

    if (this.vehicleId) {
      this.loadVehicle(this.vehicleId);
    }
  }

  private loadVehicle(id: string): void {
    this.loading = true;
    this.vehiclesService.get(id).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success && res.data) {
          const v = res.data;
          this.vehicleForm.patchValue({
            registrationNumber: v.registrationNumber || v.plateNumber || '',
            make: v.make,
            model: v.model,
            year: v.year ?? '',
            type: v.type || 'truck',
            fuelType: v.fuelType || 'diesel',
            status: v.status || 'available'
          });
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load vehicle.';
      }
    });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.vehicleForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.vehicleForm.invalid) {
      this.vehicleForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const formValue = this.vehicleForm.value;
    const registrationNumber = String(formValue.registrationNumber || '').trim().toUpperCase();
    const payload: Record<string, any> = {
      registrationNumber,
      plateNumber: registrationNumber,
      make: String(formValue.make || '').trim(),
      model: String(formValue.model || '').trim(),
      type: formValue.type,
      fuelType: formValue.fuelType,
      status: formValue.status
    };
    if (formValue.year !== '' && formValue.year !== null && formValue.year !== undefined) {
      payload['year'] = Number(formValue.year);
    }

    const req$ = this.isEditMode && this.vehicleId
      ? this.vehiclesService.update(this.vehicleId, payload)
      : this.vehiclesService.create(payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.router.navigate(['/vehicles']);
        } else {
          this.errorMessage = res.message || 'Failed to save vehicle.';
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save vehicle.';
      }
    });
  }
}
