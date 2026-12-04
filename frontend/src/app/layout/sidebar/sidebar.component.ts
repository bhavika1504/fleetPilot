import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { UserRole } from '../../core/models/user.model';

interface NavItem {
  label: string;
  route: string;
  short: string;
  exact?: boolean;
  roles?: UserRole[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="sidebar-backdrop" *ngIf="mobileOpen" (click)="closeMobile.emit()"></div>
    <aside class="sidebar" [class.collapsed]="collapsed" [class.mobile-open]="mobileOpen">
      <div class="sidebar-header">
        <a routerLink="/dashboard" class="sidebar-brand" (click)="closeMobile.emit()">
          <span class="brand-badge">FP</span>
          <span class="brand-label" *ngIf="!collapsed">FleetPilot</span>
        </a>
      </div>

      <nav class="sidebar-nav" aria-label="Primary navigation">
        <a *ngFor="let item of visibleNavItems; trackBy: trackByRoute"
           [routerLink]="item.route"
           routerLinkActive="active"
           [routerLinkActiveOptions]="{ exact: !!item.exact }"
           class="nav-item"
           [title]="item.label"
           (click)="closeMobile.emit()">
          <span class="nav-icon">{{ item.short }}</span>
          <span class="nav-label" *ngIf="!collapsed">{{ item.label }}</span>
        </a>
      </nav>
    </aside>
  `,
  styles: [`
    .sidebar {
      width: 100%;
      height: 100%;
      background: var(--sidebar-bg);
      color: var(--sidebar-text);
      border-right: 1px solid var(--sidebar-border);
      display: flex;
      flex-direction: column;
      overflow-y: auto;
    }

    .sidebar-header {
      height: var(--navbar-height);
      padding: 0 var(--space-4);
      border-bottom: 1px solid var(--sidebar-border);
      display: flex;
      align-items: center;
      flex-shrink: 0;
    }

    .sidebar-brand {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      color: var(--sidebar-text-active);
      font-weight: var(--font-weight-bold);
      font-size: var(--font-size-lg);
      text-decoration: none;
    }

    .brand-badge {
      width: 32px;
      height: 32px;
      border-radius: var(--radius-lg);
      background: var(--sidebar-accent);
      color: var(--color-white);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-bold);
      flex-shrink: 0;
    }

    .sidebar-nav {
      padding: var(--space-3);
      display: flex;
      flex-direction: column;
      gap: var(--space-1);
    }

    .nav-item {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      padding: var(--space-2) var(--space-3);
      border-radius: var(--radius-md);
      color: var(--sidebar-text);
      font-size: var(--font-size-sm);
      font-weight: var(--font-weight-medium);
      text-decoration: none;
      transition: background-color var(--transition-fast), color var(--transition-fast);
      white-space: nowrap;
    }

    .nav-item:hover {
      background: var(--sidebar-bg-hover);
      color: var(--sidebar-text-hover);
    }

    .nav-item.active {
      background: var(--sidebar-bg-active);
      color: var(--sidebar-text-active);
      border-left: 3px solid var(--sidebar-accent);
    }

    .nav-icon {
      width: 24px;
      height: 24px;
      border-radius: var(--radius-sm);
      background: rgba(255, 255, 255, 0.06);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: var(--font-size-xs);
      font-weight: var(--font-weight-semibold);
      flex-shrink: 0;
    }

    .sidebar.collapsed .nav-item {
      justify-content: center;
      padding: var(--space-2);
    }

    .sidebar-backdrop {
      display: none;
    }

    @media (max-width: 768px) {
      .sidebar-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(15, 23, 42, 0.5);
        z-index: 900;
      }

      .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        bottom: 0;
        width: var(--sidebar-width);
        z-index: 950;
        transform: translateX(-100%);
        transition: transform var(--transition-base);
      }

      .sidebar.mobile-open {
        transform: translateX(0);
      }
    }
  `]
})
export class SidebarComponent {
  @Input() collapsed = false;
  @Input() mobileOpen = false;
  @Output() closeMobile = new EventEmitter<void>();

  private readonly baseNavItems: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', short: 'DB', exact: true },
    { label: 'Vehicles', route: '/vehicles', short: 'VH' },
    { label: 'Drivers', route: '/drivers', short: 'DR' },
    { label: 'Tracking', route: '/tracking', short: 'TR' },
    { label: 'Trips', route: '/trips', short: 'TP' },
    { label: 'Fuel & Expenses', route: '/fuel-expense', short: 'FE' },
    { label: 'Maintenance', route: '/maintenance', short: 'MN' },
    { label: 'Route Planner', route: '/route-planner', short: 'RP' },
    { label: 'Analytics', route: '/analytics', short: 'AN' },
    { label: 'Notifications', route: '/notifications', short: 'NT' }
  ];

  private readonly adminNavItems: NavItem[] = [
    ...this.baseNavItems,
    { label: 'Admin', route: '/admin', short: 'AD', roles: ['admin'] }
  ];

  private readonly driverNavItems: NavItem[] = this.baseNavItems.map(item => {
    if (item.route === '/vehicles') return { ...item, label: 'My Vehicle' };
    if (item.route === '/drivers') return { ...item, label: 'My Profile' };
    if (item.route === '/trips') return { ...item, label: 'My Trips' };
    return item;
  });

  constructor(private authService: AuthService) {}

  get visibleNavItems(): NavItem[] {
    if (this.authService.hasRole('admin')) return this.adminNavItems;
    if (this.authService.hasRole('driver')) return this.driverNavItems;
    return this.baseNavItems;
  }

  trackByRoute(_index: number, item: NavItem): string {
    return item.route;
  }
}
