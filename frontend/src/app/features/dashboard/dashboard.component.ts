import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { User } from '../../core/models/user.model';

interface QuickLink {
  title: string;
  description: string;
  route: string;
  badge: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">
            Welcome back<span *ngIf="currentUser$ | async as user">, {{ user.name }}</span>
          </h1>
          <p class="page-subtitle">Quick access to your FleetPilot operations</p>
        </div>
      </div>

      <div class="grid grid-cols-2">
        <a *ngFor="let link of quickLinks" [routerLink]="link.route" class="card quick-card">
          <div class="card-body">
            <div class="flex items-center justify-between mb-4">
              <h3 class="quick-title">{{ link.title }}</h3>
              <span class="badge badge-accent">{{ link.badge }}</span>
            </div>
            <p class="text-sm text-muted">{{ link.description }}</p>
          </div>
        </a>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1200px; margin: 0 auto; }
    .quick-card {
      display: block;
      text-decoration: none;
      transition: transform var(--transition-fast), box-shadow var(--transition-fast);
    }
    .quick-card:hover {
      transform: translateY(-2px);
      box-shadow: var(--shadow-md);
    }
    .quick-title {
      color: var(--color-primary);
      font-size: var(--font-size-lg);
      font-weight: var(--font-weight-semibold);
    }
  `]
})
export class DashboardComponent {
  currentUser$: Observable<User | null>;

  readonly quickLinks: QuickLink[] = [
    {
      title: 'Vehicles',
      description: 'View fleet vehicles, statuses, and plates.',
      route: '/vehicles',
      badge: 'Fleet'
    },
    {
      title: 'Drivers',
      description: 'Manage driver profiles, licenses, and vehicle assignments.',
      route: '/drivers',
      badge: 'Roster'
    },
    {
      title: 'Tracking',
      description: 'Monitor live vehicle positions, status, and geofences.',
      route: '/tracking',
      badge: 'Live'
    },
    {
      title: 'Maintenance',
      description: 'Schedule vehicle servicing and review maintenance tasks.',
      route: '/maintenance',
      badge: 'Service'
    }
  ];

  constructor(private authService: AuthService) {
    this.currentUser$ = this.authService.currentUser$;
  }
}
