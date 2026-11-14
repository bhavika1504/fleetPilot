import { Component, EventEmitter, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { NotificationsService } from '../../core/services/notifications.service';
import { User } from '../../core/models/user.model';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <header class="navbar">
      <div class="navbar-left">
        <button type="button" class="btn btn-icon btn-ghost menu-btn" (click)="toggleSidebar.emit()" title="Toggle navigation">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="3" y1="6" x2="21" y2="6"></line>
            <line x1="3" y1="12" x2="21" y2="12"></line>
            <line x1="3" y1="18" x2="21" y2="18"></line>
          </svg>
        </button>

        <a routerLink="/dashboard" class="navbar-brand">
          <span class="brand-mark">FP</span>
          <span class="brand-text">FleetPilot</span>
        </a>
      </div>

      <div class="navbar-right">
        <a routerLink="/notifications" class="btn btn-icon btn-ghost bell-link" title="Notifications">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
          </svg>
          <span class="bell-badge" *ngIf="(unreadCount$ | async) as count">{{ count > 9 ? '9+' : count }}</span>
        </a>

        <div class="user-info" *ngIf="currentUser$ | async as user">
          <div class="avatar avatar-sm">{{ getInitials(user.name) }}</div>
          <div class="user-meta">
            <span class="user-name">{{ user.name }}</span>
            <span class="user-role badge badge-accent">{{ user.role }}</span>
          </div>
        </div>

        <button type="button" class="btn btn-secondary btn-sm" (click)="logout()">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
          Logout
        </button>
      </div>
    </header>
  `,
  styles: [`
    .navbar {
      height: var(--navbar-height);
      background: var(--navbar-bg);
      border-bottom: 1px solid var(--navbar-border);
      box-shadow: var(--navbar-shadow);
      padding: 0 var(--space-6);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-4);
    }

    .navbar-left {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    .navbar-brand {
      display: inline-flex;
      align-items: center;
      gap: var(--space-2);
      font-weight: var(--font-weight-bold);
      color: var(--color-primary);
      text-decoration: none;
    }

    .brand-mark {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      border-radius: var(--radius-md);
      background: var(--color-accent);
      color: var(--color-white);
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-bold);
    }

    .brand-text {
      font-size: var(--font-size-lg);
      color: var(--color-primary);
    }

    .navbar-right {
      display: flex;
      align-items: center;
      gap: var(--space-3);
    }

    .bell-link {
      position: relative;
    }

    .bell-badge {
      position: absolute;
      top: 0;
      right: 0;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      border-radius: var(--radius-full);
      background: var(--color-danger);
      color: var(--color-white);
      font-size: 10px;
      font-weight: var(--font-weight-bold);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      line-height: 1;
    }

    .user-info {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding: 0 var(--space-2);
    }

    .user-meta {
      display: flex;
      align-items: center;
      gap: var(--space-2);
    }

    .user-name {
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
      color: var(--color-gray-800);
    }

    .user-role {
      text-transform: capitalize;
    }

    @media (max-width: 640px) {
      .navbar {
        padding: 0 var(--space-3);
      }
      .user-meta {
        display: none;
      }
    }
  `]
})
export class NavbarComponent implements OnInit {
  @Output() toggleSidebar = new EventEmitter<void>();
  currentUser$: Observable<User | null>;
  unreadCount$: Observable<number>;

  constructor(
    private authService: AuthService,
    private notificationsService: NotificationsService
  ) {
    this.currentUser$ = this.authService.currentUser$;
    this.unreadCount$ = this.notificationsService.unreadCount$;
  }

  ngOnInit(): void {
    this.notificationsService.ensureLoaded();
  }

  getInitials(name: string): string {
    return (name || 'U')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part[0].toUpperCase())
      .join('');
  }

  logout(): void {
    this.authService.logout();
  }
}
