import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { ApiService } from '../../../core/services/api.service';
import { environment } from '../../../../environments/environment';
import { Driver } from '../driver.model';

@Component({
  selector: 'app-driver-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ isEditMode ? 'Edit Driver' : 'Add Driver' }}</h1>
          <p class="page-subtitle">{{ isEditMode ? 'Update driver profile and license details' : 'Register a new driver to your fleet' }}</p>
        </div>
        <a routerLink="/drivers" class="btn btn-secondary">Back to Drivers</a>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading driver details...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">
        {{ errorMessage }}
      </div>

      <div class="card form-card" *ngIf="!loading">
        <div class="card-header">
          <h3>Driver Details</h3>
        </div>
        <form [formGroup]="driverForm" (ngSubmit)="onSubmit()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-2">
              <div class="form-group">
                <label for="name">Full Name *</label>
                <input id="name" type="text" class="form-control" [class.is-invalid]="isFieldInvalid('name')"
                  formControlName="name" placeholder="e.g. Rajesh Kumar" />
                <div class="form-error" *ngIf="isFieldInvalid('name')">
                  <span *ngIf="driverForm.get('name')?.errors?.['required']">Name is required.</span>
                  <span *ngIf="driverForm.get('name')?.errors?.['minlength']">Name must be at least 2 characters.</span>
                </div>
              </div>

              <div class="form-group">
                <label for="licenseNumber">License Number *</label>
                <input id="licenseNumber" type="text" class="form-control" [class.is-invalid]="isFieldInvalid('licenseNumber')"
                  formControlName="licenseNumber" placeholder="e.g. MH12-2020-0012345" />
                <div class="form-error" *ngIf="isFieldInvalid('licenseNumber')">
                  License number is required.
                </div>
              </div>

              <div class="form-group">
                <label for="licenseExpiry">License Expiry *</label>
                <input id="licenseExpiry" type="date" class="form-control" [class.is-invalid]="isFieldInvalid('licenseExpiry')"
                  formControlName="licenseExpiry" />
                <div class="form-error" *ngIf="isFieldInvalid('licenseExpiry')">
                  License expiry date is required.
                </div>
              </div>

              <div class="form-group">
                <label for="phone">Phone</label>
                <input id="phone" type="tel" class="form-control" formControlName="phone"
                  placeholder="+91 98765 43210" />
              </div>

              <div class="form-group">
                <label for="status">Status *</label>
                <select id="status" class="form-control" formControlName="status">
                  <option value="available">Available</option>
                  <option value="on_duty">On Duty</option>
                  <option value="off_duty">Off Duty</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          <div class="card-footer flex justify-end gap-3">
            <a routerLink="/drivers" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              <span *ngIf="saving" class="spinner spinner-sm spinner-white"></span>
              {{ saving ? 'Saving...' : (isEditMode ? 'Update Driver' : 'Create Driver') }}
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
export class DriverFormComponent implements OnInit {
  readonly apiBaseUrl = environment.apiUrl;
  driverForm!: FormGroup;
  driverId: string | null = null;
  isEditMode = false;
  loading = false;
  saving = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.driverForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      licenseNumber: ['', [Validators.required]],
      licenseExpiry: ['', [Validators.required]],
      phone: [''],
      status: ['available', [Validators.required]]
    });

    this.driverId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.driverId;

    if (this.driverId) {
      this.loadDriver(this.driverId);
    }
  }

  private loadDriver(id: string): void {
    this.loading = true;
    this.api.get<Driver>(`/api/drivers/${id}`).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success && res.data) {
          const d = res.data;
          const expiry = d.licenseExpiry ? new Date(d.licenseExpiry).toISOString().slice(0, 10) : '';
          this.driverForm.patchValue({
            name: d.name,
            licenseNumber: d.licenseNumber,
            licenseExpiry: expiry,
            phone: d.phone || '',
            status: d.status || 'available'
          });
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load driver.';
      }
    });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.driverForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.driverForm.invalid) {
      this.driverForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    const payload = {
      ...this.driverForm.value,
      licenseNumber: String(this.driverForm.value.licenseNumber || '').trim().toUpperCase()
    };

    const req$ = this.isEditMode && this.driverId
      ? this.api.put<Driver>(`/api/drivers/${this.driverId}`, payload)
      : this.api.post<Driver>('/api/drivers', payload);

    req$.subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.router.navigate(['/drivers']);
        } else {
          this.errorMessage = res.message || 'Failed to save driver.';
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save driver.';
      }
    });
  }
}
