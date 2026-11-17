import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { AdminService, AdminOverview, AdminUser, ActivityLogEntry } from '../../../core/services/admin.service';
import { AuthService } from '../../../core/services/auth.service';
import { UserRole } from '../../../core/models/user.model';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Admin Console</h1>
          <p class="page-subtitle">Manage system users, roles, and review recent fleet activity</p>
        </div>
        <button *ngIf="activeTab === 'users'" type="button" class="btn btn-primary" (click)="showAddForm = !showAddForm">
          {{ showAddForm ? 'Close Form' : '+ Add User' }}
        </button>
      </div>

      <!-- Overview Cards -->
      <div class="grid grid-cols-4 mb-6">
        <div class="stat-card">
          <div class="stat-label">Total Users</div>
          <div class="stat-value">{{ overview?.totalUsers ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Active Users</div>
          <div class="stat-value text-success">{{ overview?.activeUsers ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Vehicles</div>
          <div class="stat-value text-accent">{{ overview?.totalVehicles ?? 0 }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Total Drivers</div>
          <div class="stat-value text-primary">{{ overview?.totalDrivers ?? 0 }}</div>
        </div>
      </div>

      <!-- Tabs -->
      <div class="tabs mb-4">
        <button type="button" class="tab-btn" [class.active]="activeTab === 'users'" (click)="activeTab = 'users'">
          Users ({{ users.length }})
        </button>
        <button type="button" class="tab-btn" [class.active]="activeTab === 'activity'" (click)="switchToActivity()">
          Activity Log
        </button>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>
      <div class="alert alert-success" *ngIf="successMessage">{{ successMessage }}</div>

      <!-- Add User Form -->
      <div class="card mb-6" *ngIf="activeTab === 'users' && showAddForm">
        <div class="card-header"><h3>Add User</h3></div>
        <form [formGroup]="addForm" (ngSubmit)="createUser()" novalidate>
          <div class="card-body">
            <div class="grid grid-cols-4">
              <div class="form-group">
                <label>Full Name *</label>
                <input type="text" class="form-control" formControlName="name" [class.is-invalid]="isInvalid('name')" placeholder="Jane Doe" />
                <div class="form-error" *ngIf="isInvalid('name')">Name is required.</div>
              </div>
              <div class="form-group">
                <label>Email *</label>
                <input type="email" class="form-control" formControlName="email" [class.is-invalid]="isInvalid('email')" placeholder="user@fleetpilot.io" />
                <div class="form-error" *ngIf="isInvalid('email')">Valid email is required.</div>
              </div>
              <div class="form-group">
                <label>Password *</label>
                <input type="password" class="form-control" formControlName="password" [class.is-invalid]="isInvalid('password')" placeholder="Min 8 chars" />
                <div class="form-error" *ngIf="isInvalid('password')">At least 8 characters.</div>
              </div>
              <div class="form-group">
                <label>Role *</label>
                <select class="form-control" formControlName="role">
                  <option value="admin">Admin</option>
                  <option value="manager">Manager</option>
                  <option value="driver">Driver</option>
                </select>
              </div>
            </div>
          </div>
          <div class="card-footer flex justify-end gap-3">
            <button type="button" class="btn btn-secondary" (click)="showAddForm = false">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="saving">
              {{ saving ? 'Creating...' : 'Create User' }}
            </button>
          </div>
        </form>
      </div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Loading admin data...</p>
      </div>

      <!-- Users Table -->
      <div class="card" *ngIf="!loading && activeTab === 'users'">
        <div class="empty-state" *ngIf="users.length === 0">
          <h3>No users found</h3>
        </div>
        <div class="table-wrapper" *ngIf="users.length > 0">
          <table class="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr *ngFor="let user of users">
                <td class="font-semibold">
                  {{ user.name }}
                  <span *ngIf="isSelf(user)" class="badge badge-accent ml-2">You</span>
                </td>
                <td>{{ user.email }}</td>
                <td>
                  <select class="role-select" [ngModel]="user.role" [disabled]="isSelf(user)"
                    (ngModelChange)="changeRole(user, $event)">
                    <option value="admin">Admin</option>
                    <option value="manager">Manager</option>
                    <option value="driver">Driver</option>
                  </select>
                </td>
                <td>
                  <span class="badge" [ngClass]="user.active ? 'badge-success' : 'badge-gray'">
                    {{ user.active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="flex gap-2">
                  <button type="button" class="btn btn-secondary btn-sm" [disabled]="isSelf(user)"
                    (click)="toggleActive(user)">
                    {{ user.active ? 'Deactivate' : 'Activate' }}
                  </button>
                  <button type="button" class="btn btn-danger btn-sm" [disabled]="isSelf(user)"
                    (click)="removeUser(user)">
                    Delete
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Activity Log Tab -->
      <div *ngIf="!loading && activeTab === 'activity'">
        <div class="card mb-4">
          <div class="card-body filters-row">
            <div class="form-group">
              <label for="actUser">Filter by User / Target</label>
              <input id="actUser" type="text" class="form-control" [(ngModel)]="activityUserFilter"
                (ngModelChange)="loadActivity()" placeholder="Search user, plate or route..." />
            </div>
            <div class="form-group">
              <label for="actDate">Filter by Date</label>
              <input id="actDate" type="date" class="form-control" [(ngModel)]="activityDateFilter"
                (ngModelChange)="loadActivity()" />
            </div>
            <div class="flex gap-2 items-end">
              <button type="button" class="btn btn-secondary" (click)="clearActivityFilters()">Clear</button>
              <button type="button" class="btn btn-secondary" (click)="loadActivity()">Refresh</button>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="empty-state" *ngIf="activity.length === 0">
            <h3>No activity entries</h3>
            <p>No recent actions match the selected filters.</p>
          </div>
          <div class="table-wrapper" *ngIf="activity.length > 0">
            <table class="table">
              <thead>
                <tr>
                  <th>Who</th>
                  <th>What</th>
                  <th>Target</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let entry of activity">
                  <td class="font-semibold">{{ entry.actor }}</td>
                  <td>{{ entry.action }}</td>
                  <td>{{ entry.target }}</td>
                  <td>{{ entry.timestamp | date:'medium' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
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
    .role-select {
      padding: 0.25rem 0.5rem; border: 1px solid var(--color-gray-300);
      border-radius: var(--radius-md); font-size: var(--font-size-xs); background: var(--color-white);
    }
    .filters-row { display: grid; grid-template-columns: 2fr 1fr auto; gap: var(--space-4); align-items: end; }
    .filters-row .form-group { margin-bottom: 0; }
    @media (max-width: 768px) { .filters-row { grid-template-columns: 1fr; } }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .ml-2 { margin-left: 0.5rem; }
  `]
})
export class UserManagementComponent implements OnInit {
  activeTab: 'users' | 'activity' = 'users';
  overview: AdminOverview | null = null;
  users: AdminUser[] = [];
  activity: ActivityLogEntry[] = [];

  showAddForm = false;
  addForm!: FormGroup;
  loading = false;
  saving = false;
  errorMessage = '';
  successMessage = '';

  activityUserFilter = '';
  activityDateFilter = '';

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.addForm = this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      role: ['manager', Validators.required]
    });
    this.loadInitial();
  }

  isSelf(user: AdminUser): boolean {
    return String(this.authService.currentUser?._id || '') === String(user._id);
  }

  isInvalid(field: string): boolean {
    const c = this.addForm.get(field);
    return !!(c && c.invalid && (c.dirty || c.touched));
  }

  loadInitial(): void {
    this.loading = true;
    this.errorMessage = '';
    forkJoin({
      overviewRes: this.adminService.getOverview(),
      usersRes: this.adminService.listUsers(),
      activityRes: this.adminService.getActivity()
    }).subscribe({
      next: ({ overviewRes, usersRes, activityRes }) => {
        this.loading = false;
        this.overview = overviewRes.data || null;
        this.users = usersRes.data || [];
        this.activity = activityRes.data || [];
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load admin console.';
      }
    });
  }

  switchToActivity(): void {
    this.activeTab = 'activity';
    this.loadActivity();
  }

  loadActivity(): void {
    this.adminService.getActivity({
      user: this.activityUserFilter || undefined,
      date: this.activityDateFilter || undefined
    }).subscribe({
      next: (res) => { this.activity = res.data || []; },
      error: (err) => { this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to load activity.'; }
    });
  }

  clearActivityFilters(): void {
    this.activityUserFilter = '';
    this.activityDateFilter = '';
    this.loadActivity();
  }

  createUser(): void {
    if (this.addForm.invalid) {
      this.addForm.markAllAsTouched();
      return;
    }
    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';
    this.adminService.createUser(this.addForm.value).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.showAddForm = false;
          this.addForm.reset({ name: '', email: '', password: '', role: 'manager' });
          this.successMessage = 'User created.';
          this.loadInitial();
        }
      },
      error: (err) => {
        this.saving = false;
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to create user.';
      }
    });
  }

  changeRole(user: AdminUser, role: UserRole): void {
    if (this.isSelf(user)) return;
    this.errorMessage = '';
    this.adminService.updateUser(user._id, { role }).subscribe({
      next: (res) => {
        if (res.data) user.role = res.data.role;
        this.successMessage = `Updated ${user.name}'s role to ${role}.`;
      },
      error: (err) => {
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to update role.';
      }
    });
  }

  toggleActive(user: AdminUser): void {
    if (this.isSelf(user)) return;
    this.errorMessage = '';
    this.adminService.updateUser(user._id, { active: !user.active }).subscribe({
      next: (res) => {
        if (res.data) user.active = res.data.active;
        this.loadInitial();
      },
      error: (err) => {
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to update status.';
      }
    });
  }

  removeUser(user: AdminUser): void {
    if (this.isSelf(user)) return;
    this.errorMessage = '';
    this.adminService.deleteUser(user._id).subscribe({
      next: () => {
        this.users = this.users.filter(u => u._id !== user._id);
        this.successMessage = `Deleted ${user.name}.`;
        this.loadInitial();
      },
      error: (err) => {
        this.errorMessage = err.friendlyMessage || err.error?.message || 'Failed to delete user.';
      }
    });
  }
}
