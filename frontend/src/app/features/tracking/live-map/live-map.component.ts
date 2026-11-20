import {
  Component,
  OnInit,
  OnDestroy,
  AfterViewInit,
  ChangeDetectorRef,
  ChangeDetectionStrategy
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { io, Socket } from 'socket.io-client';
import { environment } from '../../../../environments/environment';

interface VehicleLocation {
  vehicleId: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: 'active' | 'moving' | 'idle' | 'stopped' | 'offline' | 'maintenance';
  plate?: string;
  plateNumber?: string;
  lastUpdated?: string;
}

@Component({
  selector: 'app-live-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <div class="live-map-container">
      <!-- Control Panel -->
      <div class="map-controls">
        <button class="btn btn-secondary ctrl-btn" (click)="zoomIn()" title="Zoom In">+</button>
        <button class="btn btn-secondary ctrl-btn" (click)="zoomOut()" title="Zoom Out">−</button>
        <button class="btn btn-secondary ctrl-btn" (click)="centreMap()" title="Centre Map">⊕</button>
        <button class="btn btn-secondary ctrl-btn" (click)="toggleLayer()" title="Toggle Satellite/Streets">
          {{ isSatellite ? '🗺️' : '🛰️' }}
        </button>
      </div>

      <!-- Map -->
      <div id="live-map" class="map-view"></div>

      <!-- Side Panel -->
      <div class="side-panel">
        <div class="panel-header">
          <h3>Live Vehicles</h3>
          <span class="badge" [class]="'badge-' + (socketConnected ? 'success' : 'danger')">
            {{ socketConnected ? 'CONNECTED' : 'DISCONNECTED' }}
          </span>
        </div>
        <div class="vehicle-list">
          <div
            *ngFor="let v of vehicleList"
            class="vehicle-item"
            [class.selected]="selectedVehicle?.vehicleId === v.vehicleId"
            (click)="focusVehicle(v)"
          >
            <div class="vehicle-icon">🚛</div>
            <div class="vehicle-info">
              <div class="vehicle-plate">{{ v.plate || v.plateNumber || v.vehicleId }}</div>
              <div class="vehicle-meta">
                <span class="badge" [ngClass]="statusClass(v.status)">{{ v.status }}</span>
                <span class="speed">{{ v.speed | number:'1.0-0' }} km/h</span>
              </div>
              <div class="last-seen" *ngIf="v.lastUpdated">
                {{ formatTime(v.lastUpdated) }}
              </div>
            </div>
          </div>
          <div *ngIf="vehicleList.length === 0" class="empty-state">
            No vehicles tracked yet
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .live-map-container {
      display: flex;
      height: calc(100vh - 64px);
      position: relative;
      background: #0f172a;
    }
    .map-view {
      flex: 1;
      z-index: 1;
    }
    .map-controls {
      position: absolute;
      top: 16px;
      left: 16px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .ctrl-btn {
      width: 36px;
      height: 36px;
      padding: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 18px;
      border-radius: 6px;
      background: white;
      color: #1a2744;
      border: 1px solid #cbd5e1;
      cursor: pointer;
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
    }
    .ctrl-btn:hover { background: #f1f5f9; }
    .side-panel {
      width: 280px;
      background: #1e293b;
      color: #e2e8f0;
      display: flex;
      flex-direction: column;
      z-index: 10;
      border-left: 1px solid #334155;
    }
    .panel-header {
      padding: 16px;
      border-bottom: 1px solid #334155;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .panel-header h3 { margin: 0; font-size: 15px; font-weight: 600; }
    .vehicle-list { flex: 1; overflow-y: auto; padding: 8px; }
    .vehicle-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 10px;
      border-radius: 8px;
      cursor: pointer;
      margin-bottom: 4px;
      transition: background 0.15s;
    }
    .vehicle-item:hover { background: #334155; }
    .vehicle-item.selected { background: #0ea5e920; border: 1px solid #0ea5e9; }
    .vehicle-icon { font-size: 22px; line-height: 1; }
    .vehicle-info { flex: 1; min-width: 0; }
    .vehicle-plate { font-weight: 600; font-size: 13px; }
    .vehicle-meta { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
    .speed { font-size: 11px; color: #94a3b8; }
    .last-seen { font-size: 11px; color: #64748b; margin-top: 2px; }
    .empty-state { text-align: center; color: #64748b; padding: 32px 16px; font-size: 13px; }
    .badge { padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 600; text-transform: uppercase; }
    .badge-success { background: #dcfce7; color: #16a34a; }
    .badge-danger { background: #fee2e2; color: #dc2626; }
    .badge-active { background: #dcfce7; color: #16a34a; }
    .badge-idle { background: #fef9c3; color: #ca8a04; }
    .badge-offline { background: #f1f5f9; color: #64748b; }
    .badge-maintenance { background: #fee2e2; color: #dc2626; }
  `]
})
export class LiveMapComponent implements OnInit, AfterViewInit, OnDestroy {
  private map: any;
  private markers: Map<string, any> = new Map();
  private socket?: Socket;
  private tileLayer: any;
  private satLayer: any;

  isSatellite = false;
  socketConnected = false;
  vehicleList: VehicleLocation[] = [];
  selectedVehicle: VehicleLocation | null = null;

  constructor(
    private http: HttpClient,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    this.initMap();
    this.loadVehicles();
    this.connectSocket();
  }

  ngOnDestroy(): void {
    if (this.socket) {
      this.socket.disconnect();
    }
    if (this.map) {
      this.map.remove();
    }
  }

  private initMap(): void {
    this.map = L.map('live-map', { zoomControl: false }).setView([19.07, 72.87], 11);

    this.tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19
    }).addTo(this.map);

    this.satLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: '© Esri', maxZoom: 19 }
    );
  }

  private loadVehicles(): void {
    this.http.get<{ success: boolean; data: VehicleLocation[] }>(`${environment.apiUrl}/api/tracking/vehicles`)
      .subscribe({
        next: (res) => {
          if (res.success && res.data) {
            res.data.forEach(v => this.updateMarker(v));
            this.cdr.markForCheck();
          }
        },
        error: () => console.warn('Could not load initial vehicle positions')
      });
  }

  private connectSocket(): void {
    try {
      this.socket = io(environment.socketUrl, {
        auth: { token: localStorage.getItem('fp_access_token') },
        transports: ['websocket', 'polling']
      });

      this.socket.on('connect', () => {
        this.socketConnected = true;
        this.cdr.markForCheck();
      });

      this.socket.on('disconnect', () => {
        this.socketConnected = false;
        this.cdr.markForCheck();
      });

      this.socket.on('connect_error', () => {
        this.socketConnected = false;
        this.cdr.markForCheck();
      });

      const handleUpdate = (data: VehicleLocation) => {
        this.updateMarker(data);
        this.cdr.markForCheck();
      };

      this.socket.on('location:broadcast', handleUpdate);
      this.socket.on('vehicle:location', handleUpdate);
    } catch (e) {
      console.warn('Socket.IO not available:', e);
    }
  }

  private updateMarker(v: VehicleLocation): void {
    v.lastUpdated = v.lastUpdated || new Date().toISOString();

    const idx = this.vehicleList.findIndex(x => x.vehicleId === v.vehicleId);
    if (idx >= 0) {
      this.vehicleList[idx] = { ...this.vehicleList[idx], ...v };
    } else {
      this.vehicleList = [...this.vehicleList, v];
    }

    const icon = L.divIcon({
      html: `<div style="font-size:24px;line-height:1;transform:rotate(${v.heading ?? 0}deg)">🚛</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      className: ''
    });

    if (this.markers.has(v.vehicleId)) {
      const marker = this.markers.get(v.vehicleId);
      marker.setLatLng([v.lat, v.lng]);
      marker.setIcon(icon);
      marker.getPopup()?.setContent(this.buildPopup(v));
    } else {
      const marker = L.marker([v.lat, v.lng], { icon })
        .addTo(this.map)
        .bindPopup(this.buildPopup(v));
      this.markers.set(v.vehicleId, marker);
    }
  }

  private buildPopup(v: VehicleLocation): string {
    return `
      <div style="min-width:160px;font-family:Inter,sans-serif">
        <strong style="font-size:14px">🚛 ${v.plate || v.plateNumber || v.vehicleId}</strong><br/>
        <table style="width:100%;margin-top:8px;font-size:12px">
          <tr><td style="color:#64748b">Speed:</td><td><strong>${v.speed} km/h</strong></td></tr>
          <tr><td style="color:#64748b">Status:</td><td><strong>${v.status}</strong></td></tr>
          <tr><td style="color:#64748b">Updated:</td><td>${this.formatTime(v.lastUpdated!)}</td></tr>
        </table>
      </div>`;
  }

  zoomIn(): void { this.map?.zoomIn(); }
  zoomOut(): void { this.map?.zoomOut(); }

  centreMap(): void {
    if (this.selectedVehicle) {
      this.map.setView([this.selectedVehicle.lat, this.selectedVehicle.lng], 14);
    } else {
      this.map.setView([19.07, 72.87], 11);
    }
  }

  toggleLayer(): void {
    this.isSatellite = !this.isSatellite;
    if (this.isSatellite) {
      this.map.removeLayer(this.tileLayer);
      this.satLayer.addTo(this.map);
    } else {
      this.map.removeLayer(this.satLayer);
      this.tileLayer.addTo(this.map);
    }
  }

  focusVehicle(v: VehicleLocation): void {
    this.selectedVehicle = v;
    this.map.setView([v.lat, v.lng], 15);
    this.markers.get(v.vehicleId)?.openPopup();
  }

  statusClass(status: string): Record<string, boolean> {
    return {
      'badge-active': status === 'active' || status === 'moving',
      'badge-idle': status === 'idle',
      'badge-offline': status === 'offline' || status === 'stopped',
      'badge-maintenance': status === 'maintenance'
    };
  }

  formatTime(iso: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}
