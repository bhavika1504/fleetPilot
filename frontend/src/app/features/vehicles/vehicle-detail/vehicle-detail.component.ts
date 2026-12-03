import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-vehicle-detail',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ vehicle?.registrationNumber || vehicle?.plateNumber || 'Vehicle Details' }}</h1>
          <p class="page-subtitle" *ngIf="vehicle">{{ vehicle.make }} {{ vehicle.model }}</p>
        </div>
        <div class="flex gap-3">
          <a routerLink="/vehicles" class="btn btn-secondary">Back to Vehicles</a>
          <a *ngIf="vehicle && canManage" [routerLink]="['/vehicles', vehicle._id, 'edit']" class="btn btn-primary">Edit Vehicle</a>
        </div>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading vehicle...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="card" *ngIf="!loading && vehicle">
        <div class="card-header">
          <h3>Specifications</h3>
          <span class="badge badge-primary">{{ vehicle.status.replace('_', ' ') }}</span>
        </div>
        <div class="card-body">
          <div class="detail-row">
            <span class="text-muted text-sm">Registration Number</span>
            <span class="font-semibold">{{ vehicle.registrationNumber || vehicle.plateNumber }}</span>
          </div>
          <div class="detail-row">
            <span class="text-muted text-sm">Make & Model</span>
            <span>{{ vehicle.make }} {{ vehicle.model }}</span>
          </div>
          <div class="detail-row">
            <span class="text-muted text-sm">Year</span>
            <span>{{ vehicle.year || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="text-muted text-sm">Type</span>
            <span class="capitalize">{{ vehicle.type || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="text-muted text-sm">Fuel Type</span>
            <span class="capitalize">{{ vehicle.fuelType || '—' }}</span>
          </div>
          <div class="detail-row">
            <span class="text-muted text-sm">Assigned Driver</span>
            <span>{{ driverName(vehicle.driver) }}</span>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 960px; margin: 0 auto; }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .detail-row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 0.75rem 0; border-bottom: 1px solid var(--color-gray-100);
    }
    .detail-row:last-child { border-bottom: none; }
    .capitalize { text-transform: capitalize; }
  `]
})
export class VehicleDetailComponent implements OnInit {
  vehicle: Vehicle | null = null;
  loading = false;
  errorMessage = '';

  constructor(
    private route: ActivatedRoute,
    private vehiclesService: VehiclesService,
    private authService: AuthService
  ) {}

  get canManage(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loading = true;
      this.vehiclesService.get(id).subscribe({
        next: (res) => {
          this.loading = false;
          this.vehicle = res.data || null;
        },
        error: (err) => {
          this.loading = false;
          this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load vehicle.';
        }
      });
    }
  }

  driverName(driver: Vehicle['driver']): string {
    if (!driver) return 'Unassigned';
    if (typeof driver === 'string') return driver;
    return driver.name || 'Assigned';
  }
}
