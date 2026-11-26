import { environment } from '../../../../environments/environment';
import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ChangeDetectorRef,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

declare const L: any;

interface Geofence {
  id: string;
  name: string;
  type: 'circle' | 'rectangle';
  coordinates: any;
  alertType: 'enter' | 'exit' | 'both';
  active: boolean;
  createdAt: string;
}

@Component({
  selector: 'app-geofence',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="geofence-container">
      <!-- Left: Map -->
      <div class="map-section">
        <div class="map-toolbar">
          <span class="toolbar-label">Draw:</span>
          <button class="btn btn-secondary tool-btn" [class.active]="drawMode === 'rectangle'"
            (click)="setDrawMode('rectangle')">⬜ Rectangle</button>
          <button class="btn btn-secondary tool-btn" [class.active]="drawMode === 'circle'"
            (click)="setDrawMode('circle')">⭕ Circle</button>
          <button class="btn btn-secondary tool-btn" (click)="clearDraw()">✖ Clear</button>
          <span class="draw-hint" *ngIf="drawMode">Click on map to draw {{ drawMode }}</span>
        </div>
        <div id="geofence-map" class="map-view"></div>
      </div>

      <!-- Right: Panel -->
      <div class="panel-section">
        <!-- Create Form -->
        <div class="card create-form">
          <h3 class="panel-title">Create Geofence</h3>
          <form [formGroup]="geofenceForm" (ngSubmit)="createGeofence()">
            <div class="form-group">
              <label>Name</label>
              <input class="form-control" formControlName="name" placeholder="e.g. Mumbai Depot Zone" />
              <span class="err" *ngIf="geofenceForm.get('name')?.invalid && geofenceForm.get('name')?.touched">
                Name is required
              </span>
            </div>
            <div class="form-group">
              <label>Alert Type</label>
              <select class="form-control" formControlName="alertType">
                <option value="enter">On Enter</option>
                <option value="exit">On Exit</option>
                <option value="both">Both</option>
              </select>
            </div>
            <div class="form-group draw-preview" *ngIf="drawnShape">
              <label>Drawn Shape</label>
              <div class="shape-info">
                <span class="badge badge-primary">{{ drawnType }}</span>
                <span class="shape-desc">{{ shapeDescription }}</span>
              </div>
            </div>
            <div class="no-shape" *ngIf="!drawnShape">
              ⚠ Draw a shape on the map first
            </div>
            <div class="alert alert-danger" *ngIf="errorMsg">{{ errorMsg }}</div>
            <div class="alert alert-success" *ngIf="successMsg">{{ successMsg }}</div>
            <button class="btn btn-primary full-width" type="submit"
              [disabled]="geofenceForm.invalid || !drawnShape || saving">
              {{ saving ? 'Saving…' : '+ Create Geofence' }}
            </button>
          </form>
        </div>

        <!-- Geofence List -->
        <div class="card geofence-list-card">
          <h3 class="panel-title">Existing Geofences <span class="count">({{ geofences.length }})</span></h3>
          <div class="loading-row" *ngIf="loading">Loading…</div>
          <div class="empty-state" *ngIf="!loading && geofences.length === 0">No geofences defined</div>
          <div class="geofence-item" *ngFor="let gf of geofences">
            <div class="gf-header">
              <span class="gf-name">{{ gf.name }}</span>
              <div class="gf-actions">
                <button class="icon-btn" (click)="toggleActive(gf)" [title]="gf.active ? 'Deactivate' : 'Activate'">
                  {{ gf.active ? '🟢' : '⚫' }}
                </button>
                <button class="icon-btn danger" (click)="deleteGeofence(gf.id)" title="Delete">🗑</button>
              </div>
            </div>
            <div class="gf-meta">
              <span class="badge badge-outline">{{ gf.type }}</span>
              <span class="badge badge-outline">{{ gf.alertType }}</span>
              <span class="badge" [class]="gf.active ? 'badge-success' : 'badge-muted'">
                {{ gf.active ? 'Active' : 'Inactive' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .geofence-container { display: flex; height: calc(100vh - 64px); background: #f8fafc; }
    .map-section { flex: 1; display: flex; flex-direction: column; }
    .map-toolbar {
      background: white; border-bottom: 1px solid #e2e8f0; padding: 10px 16px;
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
    }
    .toolbar-label { font-size: 12px; color: #64748b; font-weight: 600; }
    .tool-btn { padding: 6px 12px; font-size: 12px; }
    .tool-btn.active { background: #0ea5e9; color: white; border-color: #0ea5e9; }
    .draw-hint { font-size: 12px; color: #0ea5e9; font-style: italic; }
    .map-view { flex: 1; }
    .panel-section { width: 320px; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
    .card { background: white; border-radius: 10px; padding: 16px; border: 1px solid #e2e8f0; }
    .panel-title { margin: 0 0 16px; font-size: 14px; font-weight: 700; color: #1a2744; }
    .form-group { margin-bottom: 12px; }
    .form-group label { display: block; font-size: 12px; font-weight: 600; color: #64748b; margin-bottom: 4px; }
    .form-control { width: 100%; padding: 8px 10px; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 13px; box-sizing: border-box; }
    .err { font-size: 11px; color: #dc2626; }
    .full-width { width: 100%; }
    .no-shape { font-size: 12px; color: #f59e0b; background: #fef9c3; padding: 8px; border-radius: 6px; margin-bottom: 12px; }
    .draw-preview { background: #f0f9ff; padding: 8px; border-radius: 6px; }
    .shape-info { display: flex; align-items: center; gap: 8px; }
    .shape-desc { font-size: 12px; color: #64748b; }
    .loading-row { text-align: center; padding: 20px; color: #94a3b8; font-size: 13px; }
    .empty-state { text-align: center; color: #94a3b8; padding: 24px 0; font-size: 13px; }
    .geofence-item { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; margin-bottom: 8px; }
    .gf-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
    .gf-name { font-size: 13px; font-weight: 600; color: #1a2744; }
    .gf-actions { display: flex; gap: 4px; }
    .icon-btn { background: none; border: none; font-size: 16px; cursor: pointer; padding: 2px 4px; border-radius: 4px; }
    .icon-btn:hover { background: #f1f5f9; }
    .icon-btn.danger:hover { background: #fee2e2; }
    .gf-meta { display: flex; gap: 6px; flex-wrap: wrap; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 600; text-transform: uppercase; }
    .badge-primary { background: #dbeafe; color: #2563eb; }
    .badge-outline { background: transparent; border: 1px solid #cbd5e1; color: #64748b; }
    .badge-success { background: #dcfce7; color: #16a34a; }
    .badge-muted { background: #f1f5f9; color: #94a3b8; }
    .count { font-weight: 400; color: #94a3b8; }
    .alert { padding: 10px; border-radius: 6px; font-size: 12px; margin-bottom: 10px; }
    .alert-danger { background: #fee2e2; color: #dc2626; }
    .alert-success { background: #dcfce7; color: #16a34a; }
    .btn { cursor: pointer; border: 1px solid transparent; border-radius: 6px; padding: 8px 14px; font-size: 13px; font-weight: 500; }
    .btn-primary { background: #0ea5e9; color: white; border-color: #0ea5e9; }
    .btn-primary:disabled { opacity: 0.6; cursor: not-allowed; }
    .btn-secondary { background: white; color: #1a2744; border-color: #cbd5e1; }
  `]
})
export class GeofenceComponent implements OnInit, AfterViewInit, OnDestroy {
  geofenceForm: FormGroup;
  geofences: Geofence[] = [];
  loading = false;
  saving = false;
  errorMsg = '';
  successMsg = '';

  drawMode: 'rectangle' | 'circle' | null = null;
  drawnShape: any = null;
  drawnType: 'rectangle' | 'circle' | null = null;
  shapeDescription = '';

  private map: any;
  private drawnLayer: any;
  private mapClickListener: any;
  private circleFirstClick: [number, number] | null = null;
  private rectFirstClick: [number, number] | null = null;
  private geofenceLayers: Map<string, any> = new Map();

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {
    this.geofenceForm = this.fb.group({
      name: ['', Validators.required],
      alertType: ['enter', Validators.required]
    });
  }

  ngOnInit(): void {
    this.loadGeofences();
  }

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnDestroy(): void {
    if (this.map) this.map.remove();
  }

  private initMap(): void {
    this.map = L.map('geofence-map').setView([19.07, 72.87], 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors'
    }).addTo(this.map);

    this.mapClickListener = (e: any) => this.handleMapClick(e);
    this.map.on('click', this.mapClickListener);
  }

  private handleMapClick(e: any): void {
    if (!this.drawMode) return;
    const { lat, lng } = e.latlng;

    if (this.drawMode === 'circle') {
      if (!this.circleFirstClick) {
        this.circleFirstClick = [lat, lng];
      } else {
        const center = this.circleFirstClick;
        const radius = this.map.distance(center, [lat, lng]);
        this.clearDraw(false);
        this.drawnLayer = L.circle(center, { radius, color: '#0ea5e9', fillOpacity: 0.2 }).addTo(this.map);
        this.drawnShape = { center, radius };
        this.drawnType = 'circle';
        this.shapeDescription = `Centre: (${center[0].toFixed(4)}, ${center[1].toFixed(4)}), R: ${(radius/1000).toFixed(2)}km`;
        this.circleFirstClick = null;
        this.drawMode = null;
        this.cdr.markForCheck();
      }
    } else if (this.drawMode === 'rectangle') {
      if (!this.rectFirstClick) {
        this.rectFirstClick = [lat, lng];
      } else {
        const bounds = [[this.rectFirstClick[0], this.rectFirstClick[1]], [lat, lng]];
        this.clearDraw(false);
        this.drawnLayer = L.rectangle(bounds, { color: '#0ea5e9', fillOpacity: 0.2 }).addTo(this.map);
        this.drawnShape = bounds;
        this.drawnType = 'rectangle';
        this.shapeDescription = `SW: (${this.rectFirstClick[0].toFixed(4)}, ${this.rectFirstClick[1].toFixed(4)}) → NE: (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        this.rectFirstClick = null;
        this.drawMode = null;
        this.cdr.markForCheck();
      }
    }
  }

  setDrawMode(mode: 'rectangle' | 'circle'): void {
    this.drawMode = mode;
    this.circleFirstClick = null;
    this.rectFirstClick = null;
    this.map.getContainer().style.cursor = 'crosshair';
  }

  clearDraw(resetMode = true): void {
    if (this.drawnLayer) { this.map.removeLayer(this.drawnLayer); this.drawnLayer = null; }
    this.drawnShape = null;
    this.drawnType = null;
    this.shapeDescription = '';
    this.circleFirstClick = null;
    this.rectFirstClick = null;
    if (resetMode) {
      this.drawMode = null;
      this.map.getContainer().style.cursor = '';
    }
  }

  private loadGeofences(): void {
    this.loading = true;
    this.http.get<{ success: boolean; data: Geofence[] }>(`${environment.apiUrl}/api/tracking/geofences`)
      .subscribe({
        next: (res) => {
          this.loading = false;
          if (res.success) {
            this.geofences = res.data;
            this.renderExistingGeofences();
          }
          this.cdr.markForCheck();
        },
        error: () => { this.loading = false; this.cdr.markForCheck(); }
      });
  }

  private renderExistingGeofences(): void {
    this.geofences.forEach(gf => {
      if (this.map && !this.geofenceLayers.has(gf.id)) {
        let layer: any;
        const color = gf.active ? '#0ea5e9' : '#94a3b8';
        if (gf.type === 'circle' && gf.coordinates?.center) {
          layer = L.circle(gf.coordinates.center, { radius: gf.coordinates.radius, color, fillOpacity: 0.15 });
        } else if (gf.type === 'rectangle') {
          layer = L.rectangle(gf.coordinates, { color, fillOpacity: 0.15 });
        }
        if (layer) {
          layer.addTo(this.map).bindTooltip(gf.name);
          this.geofenceLayers.set(gf.id, layer);
        }
      }
    });
  }

  createGeofence(): void {
    if (this.geofenceForm.invalid || !this.drawnShape) return;
    this.saving = true;
    this.errorMsg = '';
    this.successMsg = '';

    const coordinates = this.drawnType === 'circle'
      ? { center: this.drawnShape.center, radius: this.drawnShape.radius }
      : this.drawnShape;

    const payload = {
      name: this.geofenceForm.value.name,
      type: this.drawnType,
      coordinates,
      alertType: this.geofenceForm.value.alertType
    };

    this.http.post<{ success: boolean; data: Geofence; message: string }>(
      `${environment.apiUrl}/api/tracking/geofences`, payload
    ).subscribe({
      next: (res) => {
        this.saving = false;
        if (res.success) {
          this.geofences = [...this.geofences, res.data];
          this.successMsg = 'Geofence created successfully!';
          this.geofenceForm.reset({ alertType: 'enter' });
          this.clearDraw();
          setTimeout(() => { this.successMsg = ''; this.cdr.markForCheck(); }, 3000);
        } else {
          this.errorMsg = res.message;
        }
        this.cdr.markForCheck();
      },
      error: (err) => {
        this.saving = false;
        this.errorMsg = err?.error?.message || 'Failed to create geofence';
        this.cdr.markForCheck();
      }
    });
  }

  toggleActive(gf: Geofence): void {
    this.http.patch<{ success: boolean; data: Geofence }>(
      `${environment.apiUrl}/api/tracking/geofences/${gf.id}`,
      { active: !gf.active }
    ).subscribe({
      next: (res) => {
        if (res.success) {
          const idx = this.geofences.findIndex(g => g.id === gf.id);
          if (idx >= 0) {
            this.geofences = [
              ...this.geofences.slice(0, idx),
              { ...this.geofences[idx], active: res.data.active },
              ...this.geofences.slice(idx + 1)
            ];
          }
          this.cdr.markForCheck();
        }
      }
    });
  }

  deleteGeofence(id: string): void {
    if (!confirm('Delete this geofence?')) return;
    this.http.delete<{ success: boolean }>(`${environment.apiUrl}/api/tracking/geofences/${id}`)
      .subscribe({
        next: (res) => {
          if (res.success) {
            this.geofences = this.geofences.filter(g => g.id !== id);
            const layer = this.geofenceLayers.get(id);
            if (layer) { this.map.removeLayer(layer); this.geofenceLayers.delete(id); }
            this.cdr.markForCheck();
          }
        }
      });
  }
}
