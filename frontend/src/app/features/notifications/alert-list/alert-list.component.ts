import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import {
  FleetNotification,
  NotificationsService,
  NotificationType
} from '../../../core/services/notifications.service';

@Component({
  selector: 'app-alert-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Notifications</h1>
          <p class="page-subtitle">Maintenance due, driver license expiry, trip updates, and system alerts</p>
        </div>
        <div class="flex gap-3">
          <button type="button" class="btn btn-secondary" (click)="markAllRead()" [disabled]="(unreadCount$ | async) === 0">
            Mark all as read
          </button>
          <button type="button" class="btn btn-secondary" (click)="loadAlerts()" [disabled]="loading">
            Refresh
          </button>
        </div>
      </div>

      <div class="filter-bar mb-6">
        <div class="flex gap-2">
          <button type="button" class="btn btn-sm" [ngClass]="readFilter === 'all' ? 'btn-primary' : 'btn-secondary'" (click)="readFilter = 'all'">
            All ({{ (notifications$ | async)?.length || 0 }})
          </button>
          <button type="button" class="btn btn-sm" [ngClass]="readFilter === 'unread' ? 'btn-primary' : 'btn-secondary'" (click)="readFilter = 'unread'">
            Unread ({{ (unreadCount$ | async) || 0 }})
          </button>
        </div>

        <select class="filter-select" [(ngModel)]="typeFilter">
          <option value="">All Types</option>
          <option value="maintenance_due">Maintenance Due</option>
          <option value="license_expiry">License Expiry</option>
          <option value="trip_update">Trip Update</option>
          <option value="system">System</option>
        </select>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="loading-container" *ngIf="loading">
        <div class="spinner spinner-lg"></div>
        <p>Checking fleet alerts...</p>
      </div>

      <ng-container *ngIf="!loading && (notifications$ | async) as all">
        <div class="empty-state" *ngIf="filterItems(all).length === 0">
          <h3>No notifications</h3>
          <p>{{ readFilter === 'unread' ? 'All notifications have been read.' : 'No alerts match your current filter.' }}</p>
        </div>

        <div class="alerts-stack" *ngIf="filterItems(all).length > 0">
          <div *ngFor="let alert of filterItems(all)" class="card alert-card" [class.unread]="!alert.read">
            <div class="card-body alert-row">
              <div class="alert-main">
                <div class="type-icon" [ngClass]="'icon-' + alert.severity">
                  {{ typeIcon(alert.type) }}
                </div>
                <div>
                  <div class="flex items-center gap-2 flex-wrap mb-1">
                    <span class="badge" [ngClass]="typeBadgeClass(alert.type)">{{ formatType(alert.type) }}</span>
                    <span class="font-semibold">{{ alert.title }}</span>
                    <span class="text-xs text-muted">{{ alert.timestamp | date:'medium' }}</span>
                  </div>
                  <p class="text-sm text-muted">{{ alert.message }}</p>
                </div>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <a [routerLink]="alert.route" class="btn btn-secondary btn-sm">Open</a>
                <button *ngIf="!alert.read" type="button" class="btn btn-ghost btn-sm" (click)="markRead(alert.id)">
                  Mark as read
                </button>
                <button type="button" class="btn btn-ghost btn-sm text-danger" (click)="remove(alert.id)">
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1100px; margin: 0 auto; }
    .filter-bar { display: flex; justify-content: space-between; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
    .filter-select {
      padding: 0.5rem 0.875rem; border: 1.5px solid var(--color-gray-300); border-radius: var(--radius-lg);
      font-size: 0.875rem; color: var(--color-gray-700); background: var(--color-white); outline: none;
    }
    .loading-container {
      display: flex; flex-direction: column; align-items: center; padding: 4rem;
      gap: 1rem; color: var(--color-gray-500);
    }
    .alerts-stack { display: flex; flex-direction: column; gap: var(--space-3); }
    .alert-card.unread { border-left: 4px solid var(--color-accent); background: #f8fbff; }
    .alert-row { display: flex; align-items: center; justify-content: space-between; gap: var(--space-4); flex-wrap: wrap; }
    .alert-main { display: flex; align-items: flex-start; gap: var(--space-3); flex: 1; min-width: 240px; }
    .type-icon {
      width: 34px; height: 34px; border-radius: var(--radius-lg);
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 0.85rem; font-weight: 700; flex-shrink: 0;
    }
    .icon-danger { background: var(--color-danger-light); color: var(--color-danger-dark); }
    .icon-warning { background: var(--color-warning-light); color: var(--color-warning-dark); }
    .icon-info { background: var(--color-info-light); color: var(--color-info-dark); }
    .mb-1 { margin-bottom: var(--space-1); }
  `]
})
export class AlertListComponent implements OnInit {
  notifications$: Observable<FleetNotification[]>;
  unreadCount$: Observable<number>;
  loading = false;
  errorMessage = '';
  readFilter: 'all' | 'unread' = 'all';
  typeFilter: '' | NotificationType = '';

  constructor(private notificationsService: NotificationsService) {
    this.notifications$ = this.notificationsService.notifications$;
    this.unreadCount$ = this.notificationsService.unreadCount$;
  }

  ngOnInit(): void {
    this.loadAlerts();
  }

  loadAlerts(): void {
    this.loading = true;
    this.errorMessage = '';
    this.notificationsService.refresh().subscribe({
      next: () => { this.loading = false; },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Failed to load notifications.';
      }
    });
  }

  filterItems(items: FleetNotification[]): FleetNotification[] {
    return items.filter(item => {
      if (this.readFilter === 'unread' && item.read) return false;
      if (this.typeFilter && item.type !== this.typeFilter) return false;
      return true;
    });
  }

  typeIcon(type: NotificationType): string {
    switch (type) {
      case 'maintenance_due': return 'M';
      case 'license_expiry': return 'L';
      case 'trip_update': return 'T';
      default: return 'S';
    }
  }

  formatType(type: NotificationType): string {
    return type.replace(/_/g, ' ');
  }

  typeBadgeClass(type: NotificationType): string {
    switch (type) {
      case 'maintenance_due': return 'badge-warning';
      case 'license_expiry': return 'badge-danger';
      case 'trip_update': return 'badge-primary';
      default: return 'badge-gray';
    }
  }

  markRead(id: string): void {
    this.notificationsService.markAsRead(id);
  }

  markAllRead(): void {
    this.notificationsService.markAllAsRead();
  }

  remove(id: string): void {
    this.notificationsService.deleteNotification(id);
  }
}
