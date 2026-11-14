import { Injectable } from '@angular/core';
import { BehaviorSubject, catchError, forkJoin, map, of } from 'rxjs';
import { ApiService } from './api.service';
import { MaintenanceRecord, MaintenanceService, MaintenanceVehicleRef } from './maintenance.service';
import { Trip, TripsService } from './trips.service';
import { Driver } from '../../features/drivers/driver.model';

export type NotificationType = 'maintenance_due' | 'trip_update' | 'license_expiry' | 'system';

export interface FleetNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  severity: 'danger' | 'warning' | 'info';
  route: string;
  read: boolean;
  timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private _notifications$ = new BehaviorSubject<FleetNotification[]>([]);
  readonly notifications$ = this._notifications$.asObservable();
  readonly unreadCount$ = this.notifications$.pipe(
    map(list => list.filter(n => !n.read).length)
  );

  private readIds = new Set<string>();
  private deletedIds = new Set<string>();
  private loadedOnce = false;

  constructor(
    private maintenanceService: MaintenanceService,
    private tripsService: TripsService,
    private api: ApiService
  ) {}

  ensureLoaded(): void {
    if (!this.loadedOnce) {
      this.refresh().subscribe();
    }
  }

  refresh() {
    this.loadedOnce = true;
    return forkJoin({
      maintRes: this.maintenanceService.list({ limit: 200 }).pipe(
        catchError(() => of({ success: true, data: [] as MaintenanceRecord[], message: '' }))
      ),
      driversRes: this.api.get<Driver[]>('/api/drivers', { limit: 200 }).pipe(
        catchError(() => of({ success: true, data: [] as Driver[], message: '' }))
      ),
      tripsRes: this.tripsService.list({ limit: 200 }).pipe(
        catchError(() => of({ success: true, data: [] as Trip[], message: '' }))
      )
    }).pipe(
      map(({ maintRes, driversRes, tripsRes }) => {
        const items: FleetNotification[] = [];
        const now = Date.now();
        const sevenDays = now + 7 * 24 * 60 * 60 * 1000;
        const thirtyDays = now + 30 * 24 * 60 * 60 * 1000;

        for (const m of maintRes.data || []) {
          if (m.status === 'completed' || !m.scheduledDate) continue;
          const ts = new Date(m.scheduledDate).getTime();
          if (ts > sevenDays) continue;
          const v = m.vehicle as MaintenanceVehicleRef;
          const plate = typeof m.vehicle === 'object' ? (v.registrationNumber || v.plateNumber || 'Vehicle') : 'Vehicle';
          const overdue = ts < now;
          items.push({
            id: `maint-${m._id}`,
            type: 'maintenance_due',
            title: overdue ? `Overdue Maintenance: ${plate}` : `Maintenance Due Soon: ${plate}`,
            message: `${m.type.replace(/_/g, ' ')} scheduled for ${new Date(m.scheduledDate).toLocaleDateString()}.`,
            severity: overdue ? 'danger' : 'warning',
            route: '/maintenance',
            read: this.readIds.has(`maint-${m._id}`),
            timestamp: m.scheduledDate
          });
        }

        for (const d of driversRes.data || []) {
          if (!d.licenseExpiry) continue;
          const ts = new Date(d.licenseExpiry).getTime();
          if (ts > thirtyDays) continue;
          const expired = ts < now;
          items.push({
            id: `license-${d._id}`,
            type: 'license_expiry',
            title: expired ? `Expired License: ${d.name}` : `License Expiring Soon: ${d.name}`,
            message: `License ${d.licenseNumber} ${expired ? 'expired' : 'expires'} on ${new Date(d.licenseExpiry).toLocaleDateString()}.`,
            severity: expired ? 'danger' : 'warning',
            route: '/drivers',
            read: this.readIds.has(`license-${d._id}`),
            timestamp: d.licenseExpiry
          });
        }

        for (const t of tripsRes.data || []) {
          if (t.status !== 'in_progress') continue;
          items.push({
            id: `trip-${t._id}`,
            type: 'trip_update',
            title: `Active Trip: ${t.origin} → ${t.destination}`,
            message: `Trip is currently in progress.`,
            severity: 'info',
            route: `/trips/${t._id}`,
            read: this.readIds.has(`trip-${t._id}`),
            timestamp: t.actualStart || t.scheduledStart
          });
        }

        items.push({
          id: 'system-ready',
          type: 'system',
          title: 'FleetPilot Monitoring Active',
          message: 'Automated checks for maintenance due and driver license expiry are up to date.',
          severity: 'info',
          route: '/dashboard',
          read: this.readIds.has('system-ready'),
          timestamp: new Date().toISOString()
        });

        const visible = items
          .filter(item => !this.deletedIds.has(item.id))
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

        this._notifications$.next(visible);
        return visible;
      })
    );
  }

  markAsRead(id: string): void {
    this.readIds.add(id);
    this._notifications$.next(
      this._notifications$.value.map(item => (item.id === id ? { ...item, read: true } : item))
    );
  }

  markAllAsRead(): void {
    const next = this._notifications$.value.map(item => {
      this.readIds.add(item.id);
      return { ...item, read: true };
    });
    this._notifications$.next(next);
  }

  deleteNotification(id: string): void {
    this.deletedIds.add(id);
    this._notifications$.next(this._notifications$.value.filter(item => item.id !== id));
  }
}
