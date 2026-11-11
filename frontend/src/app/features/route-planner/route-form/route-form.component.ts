import { AfterViewInit, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, of, switchMap, takeUntil, catchError } from 'rxjs';
import * as L from 'leaflet';
import { VehiclesService, Vehicle } from '../../../core/services/vehicles.service';
import { RoutePlannerService } from '../route-planner.service';
import { GeoLocation, NominatimResult, OsrmRouteResult, RouteStopField } from '../route-planner.model';

interface SearchEvent {
  target: 'start' | 'destination' | number;
  query: string;
}

@Component({
  selector: 'app-route-form',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Route Planner</h1>
          <p class="page-subtitle">Plan multi-stop routes, estimate fuel cost, and dispatch trips</p>
        </div>
      </div>

      <div class="alert alert-danger" *ngIf="errorMessage">{{ errorMessage }}</div>

      <div class="planner-grid">
        <!-- Left Column: Form + Results -->
        <div class="planner-left">
          <div class="card mb-6">
            <div class="card-header">
              <h3>Route Details</h3>
            </div>
            <div class="card-body">
              <!-- Vehicle & Fuel Price -->
              <div class="grid grid-cols-2">
                <div class="form-group">
                  <label for="vehicleSelect">Vehicle</label>
                  <select id="vehicleSelect" class="form-control" [(ngModel)]="selectedVehicleId">
                    <option value="">Select vehicle (optional)</option>
                    <option *ngFor="let v of vehicles" [value]="v._id">
                      {{ v.registrationNumber || v.plateNumber }} — {{ v.make }} {{ v.model }}
                    </option>
                  </select>
                  <span class="form-hint">Mileage: {{ activeMileage }} km/l</span>
                </div>

                <div class="form-group">
                  <label for="fuelPrice">Fuel Price (per litre)</label>
                  <input id="fuelPrice" type="number" min="0" step="0.5" class="form-control" [(ngModel)]="fuelPricePerLitre" />
                </div>
              </div>

              <!-- Start Location -->
              <div class="form-group autocomplete-group">
                <label for="startInput">Start Location *</label>
                <input id="startInput" type="text" class="form-control"
                  [(ngModel)]="startField.query"
                  (ngModelChange)="onQueryChange('start', $event)"
                  placeholder="Search start city, depot or address..." autocomplete="off" />
                <span class="form-hint" *ngIf="startField.searching">Searching...</span>
                <span class="form-error" *ngIf="startField.noResults">Location not found.</span>
                <div class="suggestions" *ngIf="startField.suggestions.length > 0">
                  <button type="button" class="suggestion-item" *ngFor="let item of startField.suggestions"
                    (click)="selectSuggestion('start', item)">
                    {{ item.display_name }}
                  </button>
                </div>
              </div>

              <!-- Intermediate Stops -->
              <div class="stops-section">
                <div class="flex items-center justify-between mb-4">
                  <span class="text-sm font-semibold">Intermediate Stops ({{ stopFields.length }}/5)</span>
                  <button type="button" class="btn btn-secondary btn-sm" (click)="addStop()" [disabled]="stopFields.length >= 5">
                    + Add Stop
                  </button>
                </div>

                <div class="stop-row" *ngFor="let stop of stopFields; let i = index">
                  <div class="form-group autocomplete-group flex-1">
                    <div class="flex gap-2">
                      <input type="text" class="form-control"
                        [(ngModel)]="stop.query"
                        (ngModelChange)="onQueryChange(stop.id, $event)"
                        [placeholder]="'Stop ' + (i + 1) + ' location...'" autocomplete="off" />
                      <button type="button" class="btn btn-secondary btn-sm" (click)="removeStop(i)" title="Remove stop">✕</button>
                    </div>
                    <span class="form-hint" *ngIf="stop.searching">Searching...</span>
                    <span class="form-error" *ngIf="stop.noResults">Location not found.</span>
                    <div class="suggestions" *ngIf="stop.suggestions.length > 0">
                      <button type="button" class="suggestion-item" *ngFor="let item of stop.suggestions"
                        (click)="selectSuggestion(stop.id, item)">
                        {{ item.display_name }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <!-- Destination -->
              <div class="form-group autocomplete-group">
                <label for="destInput">Destination *</label>
                <input id="destInput" type="text" class="form-control"
                  [(ngModel)]="destField.query"
                  (ngModelChange)="onQueryChange('destination', $event)"
                  placeholder="Search destination..." autocomplete="off" />
                <span class="form-hint" *ngIf="destField.searching">Searching...</span>
                <span class="form-error" *ngIf="destField.noResults">Location not found.</span>
                <div class="suggestions" *ngIf="destField.suggestions.length > 0">
                  <button type="button" class="suggestion-item" *ngFor="let item of destField.suggestions"
                    (click)="selectSuggestion('destination', item)">
                    {{ item.display_name }}
                  </button>
                </div>
              </div>
            </div>

            <div class="card-footer flex flex-wrap gap-3 justify-between">
              <button type="button" class="btn btn-secondary"
                (click)="optimizeStops()"
                [disabled]="routing || validIntermediateStops().length < 2">
                Optimize stop order
              </button>
              <button type="button" class="btn btn-primary" (click)="calculateRoute()" [disabled]="routing">
                <span *ngIf="routing" class="spinner spinner-sm spinner-white"></span>
                {{ routing ? 'Calculating...' : 'Calculate Route' }}
              </button>
            </div>
          </div>

          <!-- Results Card -->
          <div class="card" *ngIf="routeResult">
            <div class="card-header">
              <h3>Route Summary</h3>
              <button type="button" class="btn btn-primary btn-sm" (click)="createTripFromRoute()">
                Create Trip from Route
              </button>
            </div>
            <div class="card-body">
              <div class="results-grid">
                <div class="stat-card">
                  <div class="stat-label">Total Distance</div>
                  <div class="stat-value text-xl">{{ routeResult.distanceKm }} km</div>
                </div>
                <div class="stat-card">
                  <div class="stat-label">Est. Duration</div>
                  <div class="stat-value text-xl">{{ formatDuration(routeResult.durationMinutes) }}</div>
                </div>
                <div class="stat-card">
                  <div class="stat-label">Est. Fuel Needed</div>
                  <div class="stat-value text-xl">{{ estimatedFuelLitres | number:'1.1-1' }} L</div>
                </div>
                <div class="stat-card">
                  <div class="stat-label">Est. Fuel Cost</div>
                  <div class="stat-value text-xl text-accent">₹{{ estimatedFuelCost | number:'1.0-0' }}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Leaflet Map -->
        <div class="card map-card">
          <div id="route-planner-map" class="planner-map"></div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container { padding: 1.5rem; max-width: 1400px; margin: 0 auto; }
    .planner-grid {
      display: grid;
      grid-template-columns: 460px minmax(0, 1fr);
      gap: var(--space-6);
      align-items: start;
    }
    @media (max-width: 1024px) {
      .planner-grid { grid-template-columns: 1fr; }
    }
    .autocomplete-group { position: relative; }
    .suggestions {
      position: absolute;
      left: 0;
      right: 0;
      top: 100%;
      z-index: 500;
      background: var(--color-white);
      border: 1px solid var(--color-gray-300);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-lg);
      max-height: 200px;
      overflow-y: auto;
    }
    .suggestion-item {
      display: block;
      width: 100%;
      text-align: left;
      padding: var(--space-2) var(--space-3);
      font-size: var(--font-size-xs);
      color: var(--color-gray-700);
      border-bottom: 1px solid var(--color-gray-100);
    }
    .suggestion-item:hover { background: var(--color-gray-50); color: var(--color-primary); }
    .stops-section { margin-bottom: var(--space-4); }
    .results-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
    }
    .map-card { overflow: hidden; }
    .planner-map { width: 100%; height: 600px; min-height: 420px; }
    @media (max-width: 1024px) { .planner-map { height: 420px; } }
  `]
})
export class RouteFormComponent implements OnInit, AfterViewInit, OnDestroy {
  vehicles: Vehicle[] = [];
  selectedVehicleId = '';
  fuelPricePerLitre = 100;

  startField: RouteStopField = this.createField(0);
  destField: RouteStopField = this.createField(-1);
  stopFields: RouteStopField[] = [];
  private nextStopId = 1;

  routing = false;
  errorMessage = '';
  routeResult: OsrmRouteResult | null = null;

  private map?: L.Map;
  private routeLayer?: L.LayerGroup;
  private search$ = new Subject<SearchEvent>();
  private destroy$ = new Subject<void>();

  constructor(
    private vehiclesService: VehiclesService,
    private routePlanner: RoutePlannerService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.vehiclesService.list({ limit: 200 }).subscribe({
      next: (res) => { this.vehicles = res.data || []; }
    });

    this.search$.pipe(
      debounceTime(350),
      distinctUntilChanged((a, b) => a.target === b.target && a.query === b.query),
      switchMap(evt => {
        const field = this.getField(evt.target);
        if (!field || evt.query.trim().length < 2) {
          if (field) {
            field.suggestions = [];
            field.searching = false;
            field.noResults = false;
          }
          return of({ target: evt.target, results: [] as NominatimResult[], skipped: true });
        }
        field.searching = true;
        field.noResults = false;
        return this.routePlanner.searchLocation(evt.query).pipe(
          switchMap(results => of({ target: evt.target, results, skipped: false })),
          catchError(() => of({ target: evt.target, results: [] as NominatimResult[], skipped: false, failed: true }))
        );
      }),
      takeUntil(this.destroy$)
    ).subscribe((res: any) => {
      const field = this.getField(res.target);
      if (!field) return;
      field.searching = false;
      if (res.skipped) return;
      field.suggestions = res.results || [];
      field.noResults = !res.failed && field.suggestions.length === 0;
      if (res.failed) {
        this.errorMessage = 'Location search failed. Please check your connection and try again.';
      }
    });
  }

  ngAfterViewInit(): void {
    this.map = L.map('route-planner-map').setView([20.5937, 78.9629], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(this.map);
    this.routeLayer = L.layerGroup().addTo(this.map);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.map?.remove();
  }

  get activeMileage(): number {
    const v = this.vehicles.find(item => item._id === this.selectedVehicleId) as any;
    return Number(v?.mileage) > 0 ? Number(v.mileage) : 12;
  }

  get estimatedFuelLitres(): number {
    if (!this.routeResult) return 0;
    return this.routeResult.distanceKm / this.activeMileage;
  }

  get estimatedFuelCost(): number {
    return this.estimatedFuelLitres * Math.max(0, Number(this.fuelPricePerLitre) || 0);
  }

  private createField(id: number): RouteStopField {
    return { id, query: '', location: null, suggestions: [], searching: false, noResults: false };
  }

  private getField(target: 'start' | 'destination' | number): RouteStopField | undefined {
    if (target === 'start') return this.startField;
    if (target === 'destination') return this.destField;
    return this.stopFields.find(s => s.id === target);
  }

  onQueryChange(target: 'start' | 'destination' | number, query: string): void {
    const field = this.getField(target);
    if (field) field.location = null;
    this.search$.next({ target, query });
  }

  selectSuggestion(target: 'start' | 'destination' | number, item: NominatimResult): void {
    const field = this.getField(target);
    if (!field) return;
    field.query = item.display_name;
    field.location = {
      label: item.display_name,
      lat: Number(item.lat),
      lng: Number(item.lon)
    };
    field.suggestions = [];
    field.noResults = false;
  }

  addStop(): void {
    if (this.stopFields.length >= 5) return;
    this.stopFields.push(this.createField(this.nextStopId++));
  }

  removeStop(index: number): void {
    this.stopFields.splice(index, 1);
  }

  validIntermediateStops(): GeoLocation[] {
    return this.stopFields.map(s => s.location).filter((loc): loc is GeoLocation => !!loc);
  }

  optimizeStops(): void {
    if (!this.startField.location) {
      this.errorMessage = 'Please select a start location from the suggestions first.';
      return;
    }
    const validStops = this.validIntermediateStops();
    if (validStops.length < 2) return;

    const optimized = this.routePlanner.optimizeStopOrder(this.startField.location, validStops);
    this.stopFields = optimized.map((loc, idx) => ({
      id: idx + 1,
      query: loc.label,
      location: loc,
      suggestions: [],
      searching: false,
      noResults: false
    }));
    this.nextStopId = this.stopFields.length + 1;
    if (this.destField.location) {
      this.calculateRoute();
    }
  }

  calculateRoute(): void {
    this.errorMessage = '';
    if (!this.startField.location || !this.destField.location) {
      this.errorMessage = 'Location not found or not selected. Please pick both start and destination from autocomplete.';
      return;
    }

    const waypoints: GeoLocation[] = [
      this.startField.location,
      ...this.validIntermediateStops(),
      this.destField.location
    ];

    this.routing = true;
    this.routePlanner.getRoute(waypoints).subscribe({
      next: (result) => {
        this.routing = false;
        this.routeResult = result;
        this.renderRouteOnMap(result);
      },
      error: (err) => {
        this.routing = false;
        this.errorMessage = err?.message || 'Failed to calculate route from OSRM.';
      }
    });
  }

  private renderRouteOnMap(result: OsrmRouteResult): void {
    if (!this.map || !this.routeLayer) return;
    this.routeLayer.clearLayers();

    const polyline = L.polyline(result.geometry, { color: '#0ea5e9', weight: 5, opacity: 0.9 });
    polyline.addTo(this.routeLayer);

    result.waypoints.forEach((wp, idx) => {
      const isStart = idx === 0;
      const isEnd = idx === result.waypoints.length - 1;
      const badge = isStart ? 'S' : isEnd ? 'D' : String(idx);
      const bg = isStart ? '#22c55e' : isEnd ? '#ef4444' : '#1a2744';
      const icon = L.divIcon({
        className: 'fp-route-pin',
        html: `<div style="background:${bg};color:#fff;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${badge}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13]
      });
      L.marker([wp.lat, wp.lng], { icon }).bindPopup(wp.label).addTo(this.routeLayer!);
    });

    this.map.fitBounds(polyline.getBounds(), { padding: [36, 36] });
  }

  formatDuration(minutes: number): string {
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }

  createTripFromRoute(): void {
    if (!this.routeResult || !this.startField.location || !this.destField.location) return;
    this.router.navigate(['/trips/new'], {
      queryParams: {
        origin: this.startField.location.label.split(',')[0].trim(),
        destination: this.destField.location.label.split(',')[0].trim(),
        vehicle: this.selectedVehicleId || undefined,
        distanceKm: this.routeResult.distanceKm
      }
    });
  }
}
