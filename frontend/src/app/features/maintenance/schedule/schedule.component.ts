import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  MaintenanceService,
  MaintenanceRecord,
  MaintenanceVehicleRef,
  MaintenanceStatus
} from '../../../core/services/maintenance.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Maintenance</h1>
          <p class="page-subtitle">{{ canManage ? 'Schedule vehicle servicing and track overdue items' : 'Service schedule for your assigned vehicle' }}</p>
        </div>
        <button *ngIf="canManage" type="button" class="btn btn-primary" (click)="toggleForm()">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
          {{ showForm ? 'Close Form' : 'Schedule Maintenance' }}
        </button>
      </div>

      <!-- Schedule Form -->
      <div class="card form-card mb-6" *ngIf="showForm">
        <div class="card-header">
          <h3>Schedule Maintenance</h3>
        </div>
        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-2">
              <div class="form-group">
                <label for="vehicle">Vehicle *</label>
                <select id="vehicle" class="form-control" [class.is-invalid]="isFieldInvalid('vehicle')" formControlName="vehicle">
                  <option value="">Select vehicle</option>
                  <option *ngFor="let v of vehicles" [value]="v._id" [disabled]="v.status === 'in_use'">
                    {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                    ({{ v.status === 'in_use' ? 'In use — unavailable' : v.status }})
                  </option>
                </select>
                <div class="form-error" *ngIf="isFieldInvalid('vehicle')">Vehicle is required.</div>
              </div>

              <div class="form-group">
                <label for="type">Service Type *</label>
                <select id="type" class="form-control" formControlName="type">
                  <option value="oil_change">Oil Change</option>
                  <option value="tyre">Tyre</option>
                  <option value="brake">Brake</option>
                  <option value="inspection">Inspection</option>
                  <option value="repair">Repair</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div class="form-group">
                <label for="scheduledDate">Scheduled Date *</label>
                <input id="scheduledDate" type="date" class="form-control"
                  [class.is-invalid]="isFieldInvalid('scheduledDate')" formControlName="scheduledDate" />
                <div class="form-error" *ngIf="isFieldInvalid('scheduledDate')">Scheduled date is required.</div>
              </div>

              <div class="form-group">
                <label for="cost">Estimated Cost</label>
                <input id="cost" type="number" min="0" step="0.01" class="form-control"
                  [class.is-invalid]="isFieldInvalid('cost')" formControlName="cost" placeholder="0" />
                <div class="form-error" *ngIf="isFieldInvalid('cost')">Cost must be 0 or greater.</div>
              </div>
            </div>

            <div class="form-group">
              <label for="description">Description</label>
              <input id="description" type="text" class="form-control" formControlName="description"
                placeholder="e.g. 50,000 km routine service" />
            </div>

            <div class="form-group">
              <label for="notes">Notes</label>
              <textarea id="notes" class="form-control" formControlName="notes" placeholder="Workshop or parts notes..."></textarea>
            </div>
          </div>
          <div class="card-footer flex justify-end gap-3">
            <button type="button" class="btn btn-secondary" (click)="toggleForm()">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              <span *ngIf="saving" class="spinner spinner-sm spinner-white"></span>
              {{ saving ? 'Scheduling...' : 'Save Schedule' }}
            </button>
          </div>
        </form>
      </div>

      <!-- Filters -->
      <div class="filter-bar">
        <div class="search-box">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#9ca3af"><path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          <input type="text" [(ngModel)]="searchQuery" (ngModelChange)="applyFilters()"
            placeholder="Search by vehicle, type or description..." class="search-input"/>
        </div>

        <select class="filter-select" [(ngModel)]="statusFilter" (ngModelChange)="loadData()">
          <option value="">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
        </select>

        <button class="btn btn-secondary" (click)="loadData()">Refresh</button>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading maintenance schedule...</p>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage && !loading">{{ errorMessage }}</div>
      <div class="alert alert-success" *ngIf="successMessage">{{ successMessage }}</div>

      <div class="empty-state" *ngIf="!loading && !errorMessage && filteredRecords.length === 0">
        <h3>No maintenance records</h3>
        <p>{{ searchQuery || statusFilter ? 'Try adjusting your filters.' : 'Schedule your first vehicle maintenance.' }}</p>
      </div>

      <!-- Table -->
      <div class="table-card card" *ngIf="!loading && !errorMessage && filteredRecords.length > 0">
        <div class="table-wrapper">
          <table class="table">
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Type</th>
                <th>Description</th>
                <th>Scheduled Date</th>
                <th>Cost</th>
                <th>Status</th>
                <th *ngIf="canManage" class="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let rec of filteredRecords" class="table-row" [class.overdue-row]="isOverdue(rec)">
                <td class="font-semibold">{{ vehicleLabel(rec.vehicle) }}</td>
                <td class="capitalize">{{ formatText(rec.type) }}</td>
                <td>{{ rec.description || '—' }}</td>
                <td>
                  <span>{{ rec.scheduledDate | date:'mediumDate' }}</span>
                  <span *ngIf="isOverdue(rec)" class="badge badge-danger ml-2">Overdue</span>
                </td>
                <td>{{ rec.cost ? ('₹' + (rec.cost | number:'1.0-0')) : '—' }}</td>
                <td>
                  <span class="badge" [ngClass]="statusBadgeClass(rec.status)">
                    {{ formatText(rec.status) }}
                  </span>
                </td>
                <td *ngIf="canManage" class="actions-cell">
                  <button *ngIf="rec.status === 'scheduled'" type="button" class="btn btn-primary btn-sm"
                    (click)="changeStatus(rec, 'in_progress')" [disabled]="updatingId === rec._id">
                    Start
                  </button>
                  <button *ngIf="rec.status === 'in_progress'" type="button" class="btn btn-success btn-sm"
                    (click)="changeStatus(rec, 'completed')" [disabled]="updatingId === rec._id">
                    Complete
                  </button>
                  <span *ngIf="rec.status === 'completed'" class="text-xs text-muted">Done</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1400px; margin: 0 auto; }
    .filter-bar { display: flex; gap: 0.75rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
    .search-box {
      display: flex; align-items: center; gap: 0.5rem;
      background: var(--color-white); border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      padding: 0 0.875rem; flex: 1; min-width: 220px;
    }
    .search-input {
      border: none; outline: none; font-size: 0.9rem; color: var(--color-gray-700);
      padding: 0.625rem 0; background: transparent; width: 100%;
    }
    .filter-select {
      padding: 0.625rem 0.875rem; border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      font-size: 0.9rem; color: var(--color-gray-700); background: var(--color-white); outline: none; cursor: pointer;
    }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .overdue-row td { background-color: #fef2f2; }
    .ml-2 { margin-left: 0.5rem; }
    .capitalize { text-transform: capitalize; }
    .actions-col { width: 140px; }
    .actions-cell { display: flex; gap: 0.375rem; align-items: center; }
  `]
})
export class ScheduleComponent implements OnInit {
  records: MaintenanceRecord[] = [];
  filteredRecords: MaintenanceRecord[] = [];
  vehicles: Vehicle[] = [];
  form!: FormGroup;
  showForm = false;
  loading = false;
  saving = false;
  updatingId: string | null = null;
  searchQuery = '';
  statusFilter = '';
  errorMessage = '';
  successMessage = '';

  constructor(
    private fb: FormBuilder,
    private maintenanceService: MaintenanceService,
    private vehiclesService: VehiclesService,
    private authService: AuthService
  ) {}

  get canManage(): boolean {
    return this.authService.hasRole(['admin', 'manager']);
  }

  ngOnInit(): void {
    this.form = this.fb.group({
      vehicle: ['', [Validators.required]],
      type: ['oil_change', [Validators.required]],
      scheduledDate: ['', [Validators.required]],
      cost: [0, [Validators.min(0)]],
      description: [''],
      notes: ['']
    });
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    this.errorMessage = '';
    const params: { status?: string; limit: number } = { limit: 200 };
    if (this.statusFilter) params.status = this.statusFilter;

    forkJoin({
      maintenanceRes: this.maintenanceService.list(params),
      vehiclesRes: this.vehiclesService.list({ limit: 200 })
    }).subscribe({
      next: ({ maintenanceRes, vehiclesRes }) => {
        this.loading = false;
        this.records = maintenanceRes.data || [];
        this.vehicles = vehiclesRes.data || [];
        this.applyFilters();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load maintenance data.';
      }
    });
  }

  applyFilters(): void {
    let result = [...this.records];
    if (this.searchQuery) {
      const q = this.searchQuery.toLowerCase();
      result = result.filter(r =>
        this.vehicleLabel(r.vehicle).toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q)
      );
    }
    this.filteredRecords = result;
  }

  toggleForm(): void {
    this.showForm = !this.showForm;
    this.errorMessage = '';
  }

  isFieldInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    const v = this.form.value;

    this.maintenanceService.create({
      vehicle: v.vehicle,
      type: v.type,
      scheduledDate: v.scheduledDate,
      cost: Number(v.cost || 0),
      description: String(v.description || '').trim(),
      notes: String(v.notes || '').trim()
    }).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.showForm = false;
          this.form.reset({ vehicle: '', type: 'oil_change', scheduledDate: '', cost: 0, description: '', notes: '' });
          this.successMessage = 'Maintenance scheduled.';
          this.loadData();
        } else {
          this.errorMessage = res.message || 'Failed to schedule maintenance.';
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to schedule maintenance.';
      }
    });
  }

  changeStatus(rec: MaintenanceRecord, status: MaintenanceStatus): void {
    this.updatingId = rec._id;
    this.errorMessage = '';
    this.successMessage = '';
    this.maintenanceService.updateStatus(rec._id, status).subscribe({
      next: (res) => {
        this.updatingId = null;
        if (res.success && res.data) {
          const idx = this.records.findIndex(r => r._id === rec._id);
          if (idx >= 0) this.records[idx] = res.data;
          this.applyFilters();
          this.successMessage = `Maintenance marked as ${this.formatText(status)}.`;
        }
      },
      error: (err) => {
        this.updatingId = null;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to update status.';
      }
    });
  }

  isOverdue(rec: MaintenanceRecord): boolean {
    return rec.status !== 'completed' && !!rec.scheduledDate && new Date(rec.scheduledDate).getTime() < Date.now();
  }

  vehicleLabel(vehicle: MaintenanceVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} · ${vehicle.make} ${vehicle.model}`.trim();
  }

  formatText(val: string): string {
    return (val || '').replace(/_/g, ' ');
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
