import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { OsrmRouteResult } from '../route-planner.model';

@Component({
  selector: 'app-route-result',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Route Result</h1>
          <p class="page-subtitle">Distance, duration, fuel estimate, and stop sequence</p>
        </div>
        <a routerLink="/route-planner" class="btn btn-secondary">Back to Route Planner</a>
      </div>

      <div class="card" *ngIf="!route">
        <div class="empty-state">
          <h3>No route calculated yet</h3>
          <p>Use the Route Planner to calculate a multi-stop route.</p>
          <a routerLink="/route-planner" class="btn btn-primary">Open Route Planner</a>
        </div>
      </div>

      <ng-container *ngIf="route">
        <div class="grid grid-cols-3 mb-6">
          <div class="stat-card">
            <div class="stat-label">Total Distance</div>
            <div class="stat-value">{{ route.distanceKm }} km</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Estimated Duration</div>
            <div class="stat-value">{{ route.durationMinutes }} min</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Est. Fuel Cost</div>
            <div class="stat-value text-accent">₹{{ fuelCost | number:'1.0-0' }}</div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h3>Stops</h3></div>
          <div class="table-wrapper">
            <table class="table">
              <thead>
                <tr><th>#</th><th>Location</th><th>Coordinates</th></tr>
              </thead>
              <tbody>
                <tr *ngFor="let wp of route.waypoints; let i = index">
                  <td>{{ i + 1 }}</td>
                  <td class="font-semibold">{{ wp.label }}</td>
                  <td class="text-xs text-muted">{{ wp.lat | number:'1.4-4' }}, {{ wp.lng | number:'1.4-4' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>
    </div>
  `,
  styles: [`.page-container { padding: 1.5rem; max-width: 1000px; margin: 0 auto; }`]
})
export class RouteResultComponent implements OnInit {
  route: OsrmRouteResult | null = null;
  fuelCost = 0;

  ngOnInit(): void {
    const state = history.state as { route?: OsrmRouteResult; fuelCost?: number };
    if (state?.route) {
      this.route = state.route;
      this.fuelCost = state.fuelCost ?? (state.route.distanceKm / 12) * 100;
    }
  }
}
