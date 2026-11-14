import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import {
  Expense,
  FuelExpenseService,
  FuelExpenseVehicleRef,
  FuelLog
} from '../../../core/services/fuel-expense.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';

@Component({
  selector: 'app-fuel-log',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Fuel & Expenses</h1>
          <p class="page-subtitle">Track fuel fill-ups, fleet mileage, and operating expenses</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="openAddForm()">
          + {{ activeTab === 'fuel' ? 'Add Fuel Log' : 'Add Expense' }}
        </button>
      </div>

      <!-- Summary Cards -->
      <div class="grid grid-cols-3 mb-6">
        <div class="stat-card">
          <div class="stat-label">Total Fuel Cost</div>
          <div class="stat-value text-accent">₹{{ totalFuelCost | number:'1.0-2' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Other Expenses</div>
          <div class="stat-value text-warning">₹{{ totalOtherExpenses | number:'1.0-2' }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Average Mileage</div>
          <div class="stat-value text-success">{{ averageMileage | number:'1.1-2' }} km/l</div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="tabs mb-4">
        <button type="button" class="tab-btn" [class.active]="activeTab === 'fuel'" (click)="switchTab('fuel')">
          Fuel Logs ({{ filteredFuelLogs.length }})
        </button>
        <button type="button" class="tab-btn" [class.active]="activeTab === 'expenses'" (click)="switchTab('expenses')">
          Other Expenses ({{ filteredExpenses.length }})
        </button>
      </div>

      <!-- Filters -->
      <div class="card mb-6">
        <div class="card-body filters-row">
          <div class="form-group">
            <label for="filterVehicle">Vehicle</label>
            <select id="filterVehicle" class="form-control" [(ngModel)]="filterVehicle" (ngModelChange)="applyFilters()">
              <option value="">All Vehicles</option>
              <option *ngFor="let v of vehicles" [value]="v._id">
                {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
              </option>
            </select>
          </div>
          <div class="form-group">
            <label for="filterFrom">From Date</label>
            <input id="filterFrom" type="date" class="form-control" [(ngModel)]="filterFrom" (ngModelChange)="applyFilters()" />
          </div>
          <div class="form-group">
            <label for="filterTo">To Date</label>
            <input id="filterTo" type="date" class="form-control" [(ngModel)]="filterTo" (ngModelChange)="applyFilters()" />
          </div>
          <div class="flex gap-2 items-end">
            <button type="button" class="btn btn-secondary" (click)="clearFilters()">Clear</button>
            <button type="button" class="btn btn-secondary" (click)="loadAll()" [disabled]="loading">Refresh</button>
          </div>
        </div>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>
      <div class="alert alert-success" *ngIf="successMessage">{{ successMessage }}</div>

      <!-- Fuel Log Form -->
      <div class="card mb-6" *ngIf="showFuelForm">
        <div class="card-header">
          <h3>{{ editingFuelId ? 'Edit Fuel Log' : 'Add Fuel Log' }}</h3>
        </div>
        <form [formGroup]="fuelForm" (ngSubmit)="saveFuelLog()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-3">
              <div class="form-group">
                <label>Vehicle *</label>
                <select class="form-control" formControlName="vehicle" [class.is-invalid]="isInvalid(fuelForm, 'vehicle')">
                  <option value="">Select vehicle</option>
                  <option *ngFor="let v of vehicles" [value]="v._id">
                    {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                  </option>
                </select>
                <div class="form-error" *ngIf="isInvalid(fuelForm, 'vehicle')">Vehicle is required.</div>
              </div>
              <div class="form-group">
                <label>Date *</label>
                <input type="date" class="form-control" formControlName="date" [class.is-invalid]="isInvalid(fuelForm, 'date')" />
                <div class="form-error" *ngIf="isInvalid(fuelForm, 'date')">Date is required.</div>
              </div>
              <div class="form-group">
                <label>Odometer (km) *</label>
                <input type="number" min="0" class="form-control" formControlName="odometer" [class.is-invalid]="isInvalid(fuelForm, 'odometer')" />
              </div>
              <div class="form-group">
                <label>Liters *</label>
                <input type="number" min="0.1" step="0.01" class="form-control" formControlName="liters" [class.is-invalid]="isInvalid(fuelForm, 'liters')" />
              </div>
              <div class="form-group">
                <label>Price / Liter *</label>
                <input type="number" min="0" step="0.01" class="form-control" formControlName="pricePerLiter" [class.is-invalid]="isInvalid(fuelForm, 'pricePerLiter')" />
              </div>
              <div class="form-group">
                <label>Calculated Total</label>
                <input type="text" class="form-control" [value]="'₹' + (calculatedFuelTotal | number:'1.2-2')" disabled />
              </div>
            </div>
            <div class="form-group">
              <label>Notes</label>
              <input type="text" class="form-control" formControlName="notes" placeholder="Station name, receipt, remarks..." />
            </div>
          </div>
          <div class="card-footer flex justify-end gap-3">
            <button type="button" class="btn btn-secondary" (click)="closeForms()">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              {{ saving ? 'Saving...' : (editingFuelId ? 'Update Fuel Log' : 'Save Fuel Log') }}
            </button>
          </div>
        </form>
      </div>

      <!-- Expense Form -->
      <div class="card mb-6" *ngIf="showExpenseForm">
        <div class="card-header">
          <h3>{{ editingExpenseId ? 'Edit Expense' : 'Add Expense' }}</h3>
        </div>
        <form [formGroup]="expenseForm" (ngSubmit)="saveExpense()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-4">
              <div class="form-group">
                <label>Vehicle *</label>
                <select class="form-control" formControlName="vehicle" [class.is-invalid]="isInvalid(expenseForm, 'vehicle')">
                  <option value="">Select vehicle</option>
                  <option *ngFor="let v of vehicles" [value]="v._id">
                    {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                  </option>
                </select>
                <div class="form-error" *ngIf="isInvalid(expenseForm, 'vehicle')">Vehicle is required.</div>
              </div>
              <div class="form-group">
                <label>Category *</label>
                <select class="form-control" formControlName="category">
                  <option value="toll">Toll</option>
                  <option value="parking">Parking</option>
                  <option value="repair">Repair</option>
                  <option value="insurance">Insurance</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div class="form-group">
                <label>Amount *</label>
                <input type="number" min="0" step="0.01" class="form-control" formControlName="amount" [class.is-invalid]="isInvalid(expenseForm, 'amount')" />
              </div>
              <div class="form-group">
                <label>Date *</label>
                <input type="date" class="form-control" formControlName="date" [class.is-invalid]="isInvalid(expenseForm, 'date')" />
              </div>
            </div>
            <div class="form-group">
              <label>Notes</label>
              <input type="text" class="form-control" formControlName="notes" placeholder="Receipt details or description..." />
            </div>
          </div>
          <div class="card-footer flex justify-end gap-3">
            <button type="button" class="btn btn-secondary" (click)="closeForms()">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              {{ saving ? 'Saving...' : (editingExpenseId ? 'Update Expense' : 'Save Expense') }}
            </button>
          </div>
        </form>
      </div>

      <!-- Loading -->
      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading fuel & expense records...</p>
      </div>

      <!-- Fuel Logs Table -->
      <div class="card" *ngIf="!loading && activeTab === 'fuel'">
        <div class="empty-state" *ngIf="filteredFuelLogs.length === 0">
          <h3>No fuel logs</h3>
          <p>Add a fuel log to track consumption and mileage.</p>
        </div>
        <div class="table-wrapper" *ngIf="filteredFuelLogs.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Vehicle</th>
                <th>Liters</th>
                <th>Price / L</th>
                <th>Total</th>
                <th>Odometer</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let log of filteredFuelLogs">
                <td>{{ log.date | date:'mediumDate' }}</td>
                <td class="font-semibold">{{ vehicleLabel(log.vehicle) }}</td>
                <td>{{ log.liters | number:'1.1-2' }} L</td>
                <td>₹{{ log.pricePerLiter | number:'1.2-2' }}</td>
                <td class="font-semibold">₹{{ log.totalCost | number:'1.2-2' }}</td>
                <td>{{ log.odometer | number:'1.0-0' }} km</td>
                <td>{{ log.notes || '—' }}</td>
                <td class="flex gap-2">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="editFuelLog(log)">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" (click)="removeFuelLog(log._id)">Delete</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Other Expenses Table -->
      <div class="card" *ngIf="!loading && activeTab === 'expenses'">
        <div class="empty-state" *ngIf="filteredExpenses.length === 0">
          <h3>No other expenses</h3>
          <p>Record toll, parking, repair, insurance, or other fleet expenses.</p>
        </div>
        <div class="table-wrapper" *ngIf="filteredExpenses.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Vehicle</th>
                <th>Category</th>
                <th>Amount</th>
                <th>Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let exp of filteredExpenses">
                <td>{{ exp.date | date:'mediumDate' }}</td>
                <td class="font-semibold">{{ vehicleLabel(exp.vehicle) }}</td>
                <td><span class="badge badge-primary capitalize">{{ exp.category }}</span></td>
                <td class="font-semibold">₹{{ exp.amount | number:'1.2-2' }}</td>
                <td>{{ exp.notes || '—' }}</td>
                <td class="flex gap-2">
                  <button type="button" class="btn btn-secondary btn-sm" (click)="editExpense(exp)">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" (click)="removeExpense(exp._id)">Delete</button>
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
    .tabs { display: flex; gap: 0.5rem; }
    .tab-btn {
      padding: 0.5rem 1.25rem; border-radius: var(--radius-full);
      border: 1px solid var(--color-gray-300); background: var(--color-white);
      color: var(--color-gray-600); font-size: var(--font-size-sm); font-weight: var(--font-weight-medium);
    }
    .tab-btn.active { background: var(--color-primary); color: var(--color-white); border-color: var(--color-primary); }
    .filters-row {
      display: grid; grid-template-columns: 2fr 1fr 1fr auto; gap: var(--space-4); align-items: end;
    }
    .filters-row .form-group { margin-bottom: 0; }
    @media (max-width: 900px) { .filters-row { grid-template-columns: 1fr; } }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .capitalize { text-transform: capitalize; }
  `]
})
export class FuelLogComponent implements OnInit {
  activeTab: 'fuel' | 'expenses' = 'fuel';
  vehicles: Vehicle[] = [];
  fuelLogs: FuelLog[] = [];
  expenses: Expense[] = [];
  filteredFuelLogs: FuelLog[] = [];
  filteredExpenses: Expense[] = [];

  filterVehicle = '';
  filterFrom = '';
  filterTo = '';

  showFuelForm = false;
  showExpenseForm = false;
  editingFuelId: string | null = null;
  editingExpenseId: string | null = null;

  fuelForm!: FormGroup;
  expenseForm!: FormGroup;

  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  constructor(
    private fb: FormBuilder,
    private fuelExpenseService: FuelExpenseService,
    private vehiclesService: VehiclesService
  ) {}

  ngOnInit(): void {
    const today = new Date().toISOString().slice(0, 10);
    this.fuelForm = this.fb.group({
      vehicle: ['', Validators.required],
      date: [today, Validators.required],
      liters: [0, [Validators.required, Validators.min(0.1)]],
      pricePerLiter: [0, [Validators.required, Validators.min(0)]],
      odometer: [0, [Validators.required, Validators.min(0)]],
      notes: ['']
    });
    this.expenseForm = this.fb.group({
      vehicle: ['', Validators.required],
      category: ['toll', Validators.required],
      amount: [0, [Validators.required, Validators.min(0)]],
      date: [today, Validators.required],
      notes: ['']
    });
    this.loadAll();
  }

  get calculatedFuelTotal(): number {
    const liters = Number(this.fuelForm.get('liters')?.value) || 0;
    const price = Number(this.fuelForm.get('pricePerLiter')?.value) || 0;
    return liters * price;
  }

  get totalFuelCost(): number {
    return this.filteredFuelLogs.reduce((sum, l) => sum + (Number(l.totalCost) || 0), 0);
  }

  get totalOtherExpenses(): number {
    return this.filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }

  get averageMileage(): number {
    const byVehicle = new Map<string, FuelLog[]>();
    for (const log of this.filteredFuelLogs) {
      const vid = this.vehicleId(log.vehicle);
      if (!vid) continue;
      if (!byVehicle.has(vid)) byVehicle.set(vid, []);
      byVehicle.get(vid)!.push(log);
    }
    let totalKm = 0;
    let totalLiters = 0;
    for (const logs of byVehicle.values()) {
      if (logs.length < 2) continue;
      const sorted = [...logs].sort((a, b) => (Number(a.odometer) || 0) - (Number(b.odometer) || 0));
      const dist = (Number(sorted[sorted.length - 1].odometer) || 0) - (Number(sorted[0].odometer) || 0);
      const liters = sorted.slice(1).reduce((s, l) => s + (Number(l.liters) || 0), 0);
      if (dist > 0 && liters > 0) {
        totalKm += dist;
        totalLiters += liters;
      }
    }
    return totalLiters > 0 ? totalKm / totalLiters : 0;
  }

  loadAll(): void {
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      vehiclesRes: this.vehiclesService.list({ limit: 200 }),
      fuelRes: this.fuelExpenseService.listFuelLogs({ limit: 200 }),
      expRes: this.fuelExpenseService.listExpenses({ limit: 200 })
    }).subscribe({
      next: ({ vehiclesRes, fuelRes, expRes }) => {
        this.loading = false;
        this.vehicles = vehiclesRes.data || [];
        this.fuelLogs = fuelRes.data || [];
        this.expenses = expRes.data || [];
        this.applyFilters();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load fuel and expense data.';
      }
    });
  }

  applyFilters(): void {
    const match = (item: { vehicle: any; date: string }) => {
      if (this.filterVehicle && this.vehicleId(item.vehicle) !== this.filterVehicle) return false;
      const ts = new Date(item.date).getTime();
      if (this.filterFrom && ts < new Date(this.filterFrom).getTime()) return false;
      if (this.filterTo) {
        const end = new Date(this.filterTo);
        end.setHours(23, 59, 59, 999);
        if (ts > end.getTime()) return false;
      }
      return true;
    };
    const byNewest = (a: { date: string }, b: { date: string }) =>
      new Date(b.date).getTime() - new Date(a.date).getTime();

    this.filteredFuelLogs = this.fuelLogs.filter(match).sort(byNewest);
    this.filteredExpenses = this.expenses.filter(match).sort(byNewest);
  }

  clearFilters(): void {
    this.filterVehicle = '';
    this.filterFrom = '';
    this.filterTo = '';
    this.applyFilters();
  }

  switchTab(tab: 'fuel' | 'expenses'): void {
    this.activeTab = tab;
    this.closeForms();
  }

  openAddForm(): void {
    this.errorMessage = '';
    this.successMessage = '';
    const today = new Date().toISOString().slice(0, 10);
    if (this.activeTab === 'fuel') {
      this.editingFuelId = null;
      this.fuelForm.reset({ vehicle: '', date: today, liters: 0, pricePerLiter: 0, odometer: 0, notes: '' });
      this.showFuelForm = true;
      this.showExpenseForm = false;
    } else {
      this.editingExpenseId = null;
      this.expenseForm.reset({ vehicle: '', category: 'toll', amount: 0, date: today, notes: '' });
      this.showExpenseForm = true;
      this.showFuelForm = false;
    }
  }

  closeForms(): void {
    this.showFuelForm = false;
    this.showExpenseForm = false;
    this.editingFuelId = null;
    this.editingExpenseId = null;
  }

  isInvalid(group: FormGroup, field: string): boolean {
    const c = group.get(field);
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  saveFuelLog(): void {
    if (this.fuelForm.invalid) {
      this.fuelForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    const v = this.fuelForm.value;
    const payload = {
      vehicle: v.vehicle,
      date: v.date,
      liters: Number(v.liters),
      pricePerLiter: Number(v.pricePerLiter),
      totalCost: Number((Number(v.liters) * Number(v.pricePerLiter)).toFixed(2)),
      odometer: Number(v.odometer || 0),
      notes: String(v.notes || '').trim()
    };

    const req$ = this.editingFuelId
      ? this.fuelExpenseService.updateFuelLog(this.editingFuelId, payload)
      : this.fuelExpenseService.createFuelLog(payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.closeForms();
        this.successMessage = 'Fuel log saved.';
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save fuel log.';
      }
    });
  }

  editFuelLog(log: FuelLog): void {
    this.editingFuelId = log._id;
    this.fuelForm.patchValue({
      vehicle: this.vehicleId(log.vehicle),
      date: log.date ? new Date(log.date).toISOString().slice(0, 10) : '',
      liters: log.liters,
      pricePerLiter: log.pricePerLiter,
      odometer: log.odometer,
      notes: log.notes || ''
    });
    this.showFuelForm = true;
    this.showExpenseForm = false;
  }

  removeFuelLog(id: string): void {
    this.fuelExpenseService.deleteFuelLog(id).subscribe({
      next: () => {
        this.fuelLogs = this.fuelLogs.filter(l => l._id !== id);
        this.applyFilters();
      },
      error: (err) => {
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to delete fuel log.';
      }
    });
  }

  saveExpense(): void {
    if (this.expenseForm.invalid) {
      this.expenseForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    const v = this.expenseForm.value;
    const payload = {
      vehicle: v.vehicle,
      category: v.category,
      amount: Number(v.amount),
      date: v.date,
      notes: String(v.notes || '').trim()
    };

    const req$ = this.editingExpenseId
      ? this.fuelExpenseService.updateExpense(this.editingExpenseId, payload)
      : this.fuelExpenseService.createExpense(payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.closeForms();
        this.successMessage = 'Expense saved.';
        this.loadAll();
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save expense.';
      }
    });
  }

  editExpense(exp: Expense): void {
    this.editingExpenseId = exp._id;
    this.expenseForm.patchValue({
      vehicle: this.vehicleId(exp.vehicle),
      category: exp.category,
      amount: exp.amount,
      date: exp.date ? new Date(exp.date).toISOString().slice(0, 10) : '',
      notes: exp.notes || ''
    });
    this.showExpenseForm = true;
    this.showFuelForm = false;
  }

  removeExpense(id: string): void {
    this.fuelExpenseService.deleteExpense(id).subscribe({
      next: () => {
        this.expenses = this.expenses.filter(e => e._id !== id);
        this.applyFilters();
      },
      error: (err) => {
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to delete expense.';
      }
    });
  }

  vehicleId(vehicle: FuelExpenseVehicleRef | string): string {
    if (!vehicle) return '';
    return typeof vehicle === 'string' ? vehicle : vehicle._id;
  }

  vehicleLabel(vehicle: FuelExpenseVehicleRef | string): string {
    if (!vehicle) return '—';
    if (typeof vehicle === 'string') return vehicle;
    const reg = vehicle.registrationNumber || vehicle.plateNumber || '';
    return `${reg} · ${vehicle.make} ${vehicle.model}`.trim();
  }
}
