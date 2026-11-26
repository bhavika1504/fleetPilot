import { environment } from '../../../../environments/environment';
import {
  Component, OnInit, OnDestroy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';

interface Expense {
  id: string;
  date: string;
  type: 'fuel' | 'toll' | 'maintenance' | 'insurance' | 'repair' | 'other';
  vehicle: { id: string; plate: string; make: string; model: string };
  amount: number;
  category: string;
  description: string;
  submittedBy: { id: string; name: string };
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

interface PagedData<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

@Component({
  selector: 'app-expense-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="expense-list-page">
      <div class="page-header">
        <div>
          <h1>All Expenses</h1>
          <p class="page-subtitle">Manage fleet-wide expenses across all categories</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" (click)="exportCSV()">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            Export CSV
          </button>
          <button class="btn btn-primary" (click)="router.navigate(['/fuel-expense/expenses/new'])">
            + Add Expense
          </button>
        </div>
      </div>

      <!-- Monthly Total Card -->
      <div class="card monthly-card">
        <div class="monthly-info">
          <div>
            <span class="monthly-label">This Month's Total</span>
            <span class="monthly-value">₹{{ monthlyTotal | number:'1.0-0' }}</span>
          </div>
          <div class="type-breakdown">
            <span *ngFor="let t of typeBreakdown" class="type-chip" [ngClass]="'type-' + t.type">
              {{ t.type | titlecase }}: ₹{{ t.amount | number:'1.0-0' }}
            </span>
          </div>
        </div>
      </div>

      <!-- Filters -->
      <div class="card filters-card">
        <div class="filters-row">
          <div class="form-group">
            <label>Type</label>
            <select class="form-control" [(ngModel)]="filters.type" (change)="applyFilters()">
              <option value="">All Types</option>
              <option value="fuel">Fuel</option>
              <option value="toll">Toll</option>
              <option value="maintenance">Maintenance</option>
              <option value="insurance">Insurance</option>
              <option value="repair">Repair</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div class="form-group">
            <label>Vehicle</label>
            <select class="form-control" [(ngModel)]="filters.vehicleId" (change)="applyFilters()">
              <option value="">All Vehicles</option>
              <option *ngFor="let v of vehicles" [value]="v.id">{{ v.plate }}</option>
            </select>
          </div>
          <div class="form-group">
            <label>From</label>
            <input type="date" class="form-control" [(ngModel)]="filters.dateFrom" (change)="applyFilters()">
          </div>
          <div class="form-group">
            <label>To</label>
            <input type="date" class="form-control" [(ngModel)]="filters.dateTo" (change)="applyFilters()">
          </div>
          <div class="form-group">
            <label>Min Amount</label>
            <input type="number" class="form-control" placeholder="₹ Min" [(ngModel)]="filters.amountMin" (change)="applyFilters()">
          </div>
          <div class="form-group">
            <label>Max Amount</label>
            <input type="number" class="form-control" placeholder="₹ Max" [(ngModel)]="filters.amountMax" (change)="applyFilters()">
          </div>
          <button class="btn btn-secondary" (click)="clearFilters()">Clear</button>
        </div>
      </div>

      <!-- Table -->
      <div class="card">
        <div class="table-header">
          <span class="table-count">{{ total }} expenses</span>
        </div>
        <div class="table-responsive">
          <table class="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Vehicle</th>
                <th>Amount</th>
                <th>Category</th>
                <th>Description</th>
                <th>Submitted By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngIf="loading">
                <td colspan="8" class="text-center"><div class="spinner"></div></td>
              </tr>
              <tr *ngIf="!loading && expenses.length === 0">
                <td colspan="8" class="text-center empty-state">No expenses found</td>
              </tr>
              <tr *ngFor="let exp of expenses">
                <td>{{ exp.date | date:'dd MMM yyyy' }}</td>
                <td>
                  <span class="badge" [ngClass]="'badge-' + exp.type">{{ exp.type | titlecase }}</span>
                </td>
                <td>
                  <span class="vehicle-plate">{{ exp.vehicle.plate }}</span>
                </td>
                <td class="amount-cell">₹{{ exp.amount | number:'1.0-0' }}</td>
                <td>{{ exp.category || '-' }}</td>
                <td class="description-cell">{{ exp.description || '-' }}</td>
                <td>{{ exp.submittedBy.name }}</td>
                <td class="actions-cell">
                  <button class="btn btn-secondary btn-sm" (click)="editExpense(exp.id)" title="Edit">✏️</button>
                  <button class="btn btn-danger btn-sm" (click)="deleteExpense(exp)" title="Delete">🗑️</button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination -->
        <div class="pagination" *ngIf="total > pageSize">
          <button class="btn btn-secondary page-btn" [disabled]="page === 1" (click)="changePage(page - 1)">←</button>
          <span class="page-info">Page {{ page }} of {{ totalPages }}</span>
          <button class="btn btn-secondary page-btn" [disabled]="page === totalPages" (click)="changePage(page + 1)">→</button>
        </div>
      </div>

      <!-- Delete Confirm Modal -->
      <div class="modal-overlay" *ngIf="deleteTarget" (click)="deleteTarget = null">
        <div class="modal" (click)="$event.stopPropagation()">
          <h3>Delete Expense</h3>
          <p>Are you sure you want to delete this ₹{{ deleteTarget.amount | number:'1.0-0' }} {{ deleteTarget.type }} expense? This action cannot be undone.</p>
          <div class="modal-actions">
            <button class="btn btn-secondary" (click)="deleteTarget = null">Cancel</button>
            <button class="btn btn-danger" (click)="confirmDelete()" [disabled]="deleting">
              {{ deleting ? 'Deleting...' : 'Delete' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .expense-list-page { padding: 24px; max-width: 1400px; margin: 0 auto; }
    .page-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; }
    .page-header h1 { font-size: 28px; font-weight: 700; color: #1a2744; margin: 0; }
    .page-subtitle { color: #64748b; margin: 4px 0 0; font-size: 14px; }
    .header-actions { display: flex; gap: 12px; }
    .monthly-card { margin-bottom: 24px; padding: 20px; }
    .monthly-info { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 16px; }
    .monthly-label { display: block; font-size: 13px; color: #64748b; margin-bottom: 4px; }
    .monthly-value { display: block; font-size: 28px; font-weight: 700; color: #1a2744; }
    .type-breakdown { display: flex; gap: 8px; flex-wrap: wrap; }
    .type-chip { padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 500; background: #f1f5f9; color: #475569; }
    .filters-card { margin-bottom: 24px; }
    .filters-row { display: flex; gap: 12px; align-items: flex-end; flex-wrap: wrap; }
    .filters-row .form-group { flex: 1; min-width: 120px; margin: 0; }
    .table-header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px; border-bottom: 1px solid #e2e8f0; }
    .table-count { font-size: 14px; color: #64748b; }
    .table-responsive { overflow-x: auto; }
    .vehicle-plate { font-weight: 600; color: #1a2744; }
    .amount-cell { font-weight: 600; }
    .description-cell { max-width: 200px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .actions-cell { white-space: nowrap; }
    .btn-sm { padding: 4px 8px; font-size: 12px; margin: 0 2px; }
    .text-center { text-align: center; padding: 32px !important; }
    .empty-state { color: #94a3b8; }
    .pagination { display: flex; align-items: center; justify-content: center; gap: 16px; padding: 16px; }
    .page-info { font-size: 14px; color: #64748b; }
    .page-btn { padding: 6px 14px; }
    .badge-fuel { background: #dbeafe; color: #1d4ed8; }
    .badge-toll { background: #fef3c7; color: #92400e; }
    .badge-maintenance { background: #d1fae5; color: #065f46; }
    .badge-insurance { background: #ede9fe; color: #5b21b6; }
    .badge-repair { background: #fee2e2; color: #991b1b; }
    .badge-other { background: #f1f5f9; color: #475569; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); display: flex; align-items: center; justify-content: center; z-index: 1000; }
    .modal { background: white; border-radius: 12px; padding: 32px; max-width: 440px; width: 90%; }
    .modal h3 { margin: 0 0 12px; color: #1a2744; }
    .modal p { color: #475569; margin: 0 0 24px; }
    .modal-actions { display: flex; gap: 12px; justify-content: flex-end; }
  `]
})
export class ExpenseListComponent implements OnInit, OnDestroy {
  expenses: Expense[] = [];
  vehicles: { id: string; plate: string }[] = [];
  monthlyTotal = 0;
  typeBreakdown: { type: string; amount: number }[] = [];
  loading = false;
  total = 0;
  page = 1;
  pageSize = 20;
  deleteTarget: Expense | null = null;
  deleting = false;
  private destroy$ = new Subject<void>();

  filters = {
    type: '',
    vehicleId: '',
    dateFrom: '',
    dateTo: '',
    amountMin: '',
    amountMax: ''
  };

  constructor(public router: Router, private http: HttpClient) {}

  get totalPages(): number { return Math.ceil(this.total / this.pageSize); }

  ngOnInit(): void {
    this.loadVehicles();
    this.loadExpenses();
    this.loadMonthlySummary();
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadVehicles(): void {
    this.http.get<ApiResponse<{ id: string; plate: string }[]>>(`${environment.apiUrl}/api/vehicles?limit=200`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({ next: res => { if (res.success) this.vehicles = res.data; } });
  }

  loadExpenses(): void {
    this.loading = true;
    const params = this.buildParams();
    this.http.get<ApiResponse<PagedData<Expense>>>(`${environment.apiUrl}/api/fuel-expense?${params}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: res => {
          if (res.success) { this.expenses = res.data.items; this.total = res.data.total; }
          this.loading = false;
        },
        error: () => { this.loading = false; }
      });
  }

  loadMonthlySummary(): void {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    this.http.get<ApiResponse<{ total: number; breakdown: { type: string; amount: number }[] }>>(
      `${environment.apiUrl}/api/fuel-expense/summary?dateFrom=${firstDay}`
    ).pipe(takeUntil(this.destroy$))
      .subscribe({ next: res => { if (res.success) { this.monthlyTotal = res.data.total; this.typeBreakdown = res.data.breakdown; } } });
  }

  buildParams(): string {
    const p = new URLSearchParams();
    p.set('page', String(this.page));
    p.set('pageSize', String(this.pageSize));
    if (this.filters.type) p.set('type', this.filters.type);
    if (this.filters.vehicleId) p.set('vehicleId', this.filters.vehicleId);
    if (this.filters.dateFrom) p.set('dateFrom', this.filters.dateFrom);
    if (this.filters.dateTo) p.set('dateTo', this.filters.dateTo);
    if (this.filters.amountMin) p.set('amountMin', this.filters.amountMin);
    if (this.filters.amountMax) p.set('amountMax', this.filters.amountMax);
    return p.toString();
  }

  applyFilters(): void { this.page = 1; this.loadExpenses(); }
  clearFilters(): void {
    this.filters = { type: '', vehicleId: '', dateFrom: '', dateTo: '', amountMin: '', amountMax: '' };
    this.applyFilters();
  }
  changePage(p: number): void { this.page = p; this.loadExpenses(); }

  editExpense(id: string): void { this.router.navigate(['/fuel-expense/expenses', id, 'edit']); }

  deleteExpense(exp: Expense): void { this.deleteTarget = exp; }

  confirmDelete(): void {
    if (!this.deleteTarget) return;
    this.deleting = true;
    this.http.delete<ApiResponse<void>>(`${environment.apiUrl}/api/fuel-expense/${this.deleteTarget.id}`)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.deleting = false;
          this.deleteTarget = null;
          this.loadExpenses();
          this.loadMonthlySummary();
        },
        error: () => { this.deleting = false; }
      });
  }

  exportCSV(): void {
    const params = this.buildParams();
    const url = `${environment.apiUrl}/api/fuel-expense/export?${params}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `expenses-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  }
}
