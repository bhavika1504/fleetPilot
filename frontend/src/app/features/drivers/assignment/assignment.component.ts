import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ApiService } from '../../../core/services/api.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { environment } from '../../../../environments/environment';
import { Driver } from '../driver.model';

@Component({
  selector: 'app-driver-assignment',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Assign Vehicle</h1>
          <p class="page-subtitle">Link a driver to an available fleet vehicle</p>
        </div>
        <a routerLink="/drivers" class="btn btn-secondary">Back to Drivers</a>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading driver and vehicles...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>
      <div class="alert alert-success" *ngIf="successMessage">{{ successMessage }}</div>

      <div class="grid grid-cols-2" *ngIf="!loading && driver">
        <!-- Driver Summary -->
        <div class="card">
          <div class="card-header">
            <h3>Driver Profile</h3>
            <span class="badge badge-primary">{{ driver.status.replace('_', ' ') }}</span>
          </div>
          <div class="card-body">
            <div class="detail-row">
              <span class="text-muted text-sm">Name</span>
              <span class="font-semibold">{{ driver.name }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">License Number</span>
              <span class="font-semibold">{{ driver.licenseNumber }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">License Expiry</span>
              <span>{{ driver.licenseExpiry | date:'mediumDate' }}</span>
            </div>
            <div class="detail-row">
              <span class="text-muted text-sm">Current Vehicle</span>
              <span *ngIf="driver.assignedVehicle; else noneTpl" class="badge badge-accent">
                {{ driver.assignedVehicle.registrationNumber || driver.assignedVehicle.plateNumber }} · {{ driver.assignedVehicle.make }} {{ driver.assignedVehicle.model }}
              </span>
              <ng-template #noneTpl>
                <span class="text-muted">Unassigned</span>
              </ng-template>
            </div>
          </div>
        </div>

        <!-- Assignment Form -->
        <div class="card">
          <div class="card-header">
            <h3>Select Vehicle</h3>
          </div>
          <div class="card-body">
            <div class="form-group">
              <label for="vehicleSelect">Fleet Vehicle</label>
              <select id="vehicleSelect" class="form-control" [(ngModel)]="selectedVehicleId">
                <option value="">-- Unassigned --</option>
                <option *ngFor="let vehicle of vehicles" [value]="vehicle._id" [disabled]="isAssignedToOther(vehicle)">
                  {{ vehicle.registrationNumber || vehicle.plateNumber }} — {{ vehicle.make }} {{ vehicle.model }}
                  ({{ isAssignedToOther(vehicle) ? 'Assigned to another driver' : (vehicle.status || 'available') }})
                </option>
              </select>
              <span class="form-hint">Vehicles currently assigned to another driver are unavailable until unassigned.</span>
            </div>
          </div>
          <div class="card-footer flex justify-between gap-3">
            <button type="button" class="btn btn-secondary" *ngIf="driver.assignedVehicle" (click)="unassign()" [disabled]="saving">
              Unassign
            </button>
            <div class="flex gap-3 ml-auto">
              <a routerLink="/drivers" class="btn btn-secondary">Cancel</a>
              <button type="button" class="btn btn-primary" (click)="saveAssignment()" [disabled]="saving">
                <span *ngIf="saving" class="spinner spinner-sm spinner-white"></span>
                {{ saving ? 'Saving...' : 'Save Assignment' }}
              </button>
            </div>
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
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.625rem 0; border-bottom: 1px solid var(--color-gray-100);
    }
    .detail-row:last-child { border-bottom: none; }
    .ml-auto { margin-left: auto; }
  `]
})
export class AssignmentComponent implements OnInit {
  readonly apiBaseUrl = environment.apiUrl;
  driverId = '';
  driver: Driver | null = null;
  vehicles: Vehicle[] = [];
  selectedVehicleId = '';
  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private api: ApiService,
    private vehiclesService: VehiclesService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.driverId = this.route.snapshot.paramMap.get('id') || '';
    if (this.driverId) {
      this.loadData();
    }
  }

  loadData(): void {
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      driverRes: this.api.get<Driver>(`/api/drivers/${this.driverId}`),
      vehiclesRes: this.vehiclesService.list({ status: 'available', limit: 200 })
    }).subscribe({
      next: ({ driverRes, vehiclesRes }) => {
        this.loading = false;
        this.driver = driverRes.data || null;
        const available = vehiclesRes.data || [];
        const current = this.driver?.assignedVehicle;
        if (current && !available.some(v => v._id === current._id)) {
          this.vehicles = [current as Vehicle, ...available];
        } else {
          this.vehicles = available;
        }
        this.selectedVehicleId = current?._id || '';
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load assignment data.';
      }
    });
  }

  isAssignedToOther(vehicle: Vehicle): boolean {
    const assignedDriverId = typeof vehicle.driver === 'string' ? vehicle.driver : vehicle.driver?._id;
    return !!assignedDriverId && String(assignedDriverId) !== String(this.driverId);
  }

  unassign(): void {
    this.selectedVehicleId = '';
    this.saveAssignment();
  }

  saveAssignment(): void {
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    const vehicleId = this.selectedVehicleId || null;

    this.api.patch<Driver>(`/api/drivers/${this.driverId}/assign`, { vehicleId }).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.driver = res.data;
          this.successMessage = res.message || 'Assignment updated.';
          setTimeout(() => this.router.navigate(['/drivers']), 700);
        } else {
          this.errorMessage = res.message || 'Failed to update assignment.';
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to update assignment.';
      }
    });
  }
}
