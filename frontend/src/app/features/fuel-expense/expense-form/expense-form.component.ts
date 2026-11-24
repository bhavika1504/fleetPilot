import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { FuelExpenseService, Expense } from '../../../core/services/fuel-expense.service';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';

@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">{{ isEditMode ? 'Edit Expense' : 'Add Expense' }}</h1>
          <p class="page-subtitle">Record fleet operating expenses</p>
        </div>
        <a routerLink="/fuel-expense" class="btn btn-secondary">Back to Fuel & Expenses</a>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="card">
        <div class="card-header"><h3>Expense Details</h3></div>
        <form [formGroup]="form" (ngSubmit)="onSubmit()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-2">
              <div class="form-group">
                <label>Vehicle *</label>
                <select class="form-control" formControlName="vehicle" [class.is-invalid]="isInvalid('vehicle')">
                  <option value="">Select vehicle</option>
                  <option *ngFor="let v of vehicles" [value]="v._id">
                    {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                  </option>
                </select>
                <div class="form-error" *ngIf="isInvalid('vehicle')">Vehicle is required.</div>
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
                <input type="number" min="0" step="0.01" class="form-control" formControlName="amount" [class.is-invalid]="isInvalid('amount')" />
                <div class="form-error" *ngIf="isInvalid('amount')">Valid amount is required.</div>
              </div>
              <div class="form-group">
                <label>Date *</label>
                <input type="date" class="form-control" formControlName="date" [class.is-invalid]="isInvalid('date')" />
                <div class="form-error" *ngIf="isInvalid('date')">Date is required.</div>
              </div>
            </div>
            <div class="form-group">
              <label>Notes</label>
              <textarea class="form-control" formControlName="notes" placeholder="Receipt number or remarks..."></textarea>
            </div>
          </div>
          <div class="card-footer flex justify-end gap-3">
            <a routerLink="/fuel-expense" class="btn btn-secondary">Cancel</a>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              {{ saving ? 'Saving...' : (isEditMode ? 'Update Expense' : 'Create Expense') }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`.page-container { padding: 1.5rem; max-width: 900px; margin: 0 auto; }`]
})
export class ExpenseFormComponent implements OnInit {
  form!: FormGroup;
  vehicles: Vehicle[] = [];
  expenseId: string | null = null;
  isEditMode = false;
  saving = false;
  errorMessage = '';

  constructor(
    private fb: FormBuilder,
    private fuelExpenseService: FuelExpenseService,
    private vehiclesService: VehiclesService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    const today = new Date().toISOString().slice(0, 10);
    this.form = this.fb.group({
      vehicle: ['', Validators.required],
      category: ['toll', Validators.required],
      amount: [0, [Validators.required, Validators.min(0)]],
      date: [today, Validators.required],
      notes: ['']
    });
    this.expenseId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = !!this.expenseId;

    forkJoin({
      vehiclesRes: this.vehiclesService.list({ limit: 200 }),
      expRes: this.expenseId ? this.fuelExpenseService.listExpenses({ limit: 200 }) : of(null)
    }).subscribe(({ vehiclesRes, expRes }) => {
      this.vehicles = vehiclesRes.data || [];
      if (this.expenseId && expRes?.data) {
        const found = (expRes.data as Expense[]).find(e => e._id === this.expenseId);
        if (found) {
          this.form.patchValue({
            vehicle: typeof found.vehicle === 'string' ? found.vehicle : found.vehicle?._id,
            category: found.category,
            amount: found.amount,
            date: found.date ? new Date(found.date).toISOString().slice(0, 10) : today,
            notes: found.notes || ''
          });
        }
      }
    });
  }

  isInvalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    const v = this.form.value;
    const payload = {
      vehicle: v.vehicle,
      category: v.category,
      amount: Number(v.amount),
      date: v.date,
      notes: String(v.notes || '').trim()
    };
    const req$ = this.isEditMode && this.expenseId
      ? this.fuelExpenseService.updateExpense(this.expenseId, payload)
      : this.fuelExpenseService.createExpense(payload);
    req$.subscribe({
      next: () => {
        this.saving = false;
        this.router.navigate(['/fuel-expense']);
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to save expense.';
      }
    });
  }
}
