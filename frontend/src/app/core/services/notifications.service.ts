import { Injectable } from '@angular/core';
import { BehaviorSubject, map, Observable, tap } from 'rxjs';
import { ApiService } from './api.service';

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

interface NotificationApiDoc {
  _id: string;
  type: NotificationType;
  title: string;
  message: string;
  severity?: 'danger' | 'warning' | 'info';
  route?: string;
  read: boolean;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private _notifications$ = new BehaviorSubject<FleetNotification[]>([]);
  readonly notifications$ = this._notifications$.asObservable();
  readonly unreadCount$ = this.notifications$.pipe(
    map(list => list.filter(n => !n.read).length)
  );

  private loadedOnce = false;

  constructor(private api: ApiService) {}

  ensureLoaded(): void {
    if (!this.loadedOnce) {
      this.refresh().subscribe({ error: () => {} });
    }
  }

  private toViewModel(doc: NotificationApiDoc): FleetNotification {
    return {
      id: doc._id,
      type: doc.type,
      title: doc.title,
      message: doc.message,
      severity: doc.severity || 'info',
      route: doc.route || '/dashboard',
      read: !!doc.read,
      timestamp: doc.createdAt
    };
  }

  refresh(): Observable<FleetNotification[]> {
    this.loadedOnce = true;
    return this.api.get<NotificationApiDoc[]>('/api/notifications').pipe(
      map(res => (res.data || []).map(doc => this.toViewModel(doc))),
      tap(list => this._notifications$.next(list))
    );
  }

  markAsRead(id: string): void {
    this.api.patch<NotificationApiDoc>(`/api/notifications/${id}/read`, {}).subscribe({
      next: () => {
        this._notifications$.next(
          this._notifications$.value.map(item => (item.id === id ? { ...item, read: true } : item))
        );
      }
    });
  }

  markAllAsRead(): void {
    this.api.patch<null>('/api/notifications/read-all', {}).subscribe({
      next: () => {
        this._notifications$.next(
          this._notifications$.value.map(item => ({ ...item, read: true }))
        );
      }
    });
  }

  deleteNotification(id: string): void {
    this.api.delete<null>(`/api/notifications/${id}`).subscribe({
      next: () => {
        this._notifications$.next(this._notifications$.value.filter(item => item.id !== id));
      }
    });
  }
}
