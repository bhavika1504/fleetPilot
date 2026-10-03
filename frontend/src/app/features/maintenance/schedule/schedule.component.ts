import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';

interface MaintenanceRecord {
  _id: string;
  vehicleId: string;
  vehiclePlate: string;
  serviceType: string;
  scheduledDate: string;
  scheduledOdometer: number;
  lastDoneDate: string | null;
  lastDoneOdometer: number | null;
  workshop: string;
  estimatedCost: number;
  actualCost?: number;
  technicianName?: string;
  status: 'scheduled' | 'overdue' | 'due-soon' | 'completed';
  notes?: string;
}

interface Vehicle {
  _id: string;
  plate: string;
  make: string;
  model: string;
}

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
}

@Component({
  selector: 'app-schedule',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, DatePipe],
  template: `
    <div class="schedule-container">
      <div class="page-header">
        <div>
          <h1>Maintenance Schedule</h1>
          <p class="subtitle">Track upcoming and overdue vehicle maintenance</p>
        </div>
        <button class="btn btn-primary" (click)="toggleScheduleForm()">
          <span>+</span> Schedule Service
        </button>
      </div>

      <!-- Toast -->
      <div *ngIf="toast" class="toast" [class.toast-success]="toast.type === 'success'" [class.toast-error]="toast.type === 'error'">
        {{ toast.message }}
      </div>

      <!-- Schedule Form -->
      <div *ngIf="showScheduleForm" class="card schedule-form-card">
        <h3>Schedule New Service</h3>
        <form [formGroup]="scheduleForm" (ngSubmit)="submitSchedule()">
          <div class="form-row">
            <div class="form-group">
              <label>Vehicle</label>
              <select class="form-control" formControlName="vehicleId">
                <option value="">Select Vehicle</option>
                <option *ngFor="let v of vehicles" [value]="v._id">{{ v.plate }} – {{ v.make }} {{ v.model }}</option>
              </select>
            </div>
            <div class="form-group">
              <label>Service Type</label>
              <select class="form-control" formControlName="serviceType">
                <option value="">Select Type</option>
                <option value="oil-change">Oil Change</option>
                <option value="tyre-rotation">Tyre Rotation</option>
                <option value="brake-service">Brake Service</option>
                <option value="engine-check">Engine Check</option>
                <option value="full-service">Full Service</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Scheduled Date</label>
              <input class="form-control" type="date" formControlName="scheduledDate" />
            </div>
            <div class="form-group">
              <label>Scheduled Odometer (km)</label>
              <input class="form-control" type="number" formControlName="scheduledOdometer" placeholder="150000" />
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label>Workshop / Mechanic</label>
              <input class="form-control" type="text" formControlName="workshop" placeholder="Workshop name" />
            </div>
            <div class="form-group">
              <label>Estimated Cost (R)</label>
              <input class="form-control" type="number" formControlName="estimatedCost" placeholder="1500" />
            </div>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <textarea class="form-control" formControlName="notes" rows="3" placeholder="Additional notes..."></textarea>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-secondary" (click)="toggleScheduleForm()">Cancel</button>
            <button type="submit" class="btn btn-primary" [disabled]="scheduleForm.invalid || submitting">
              {{ submitting ? 'Scheduling...' : 'Schedule Service' }}
            </button>
          </div>
        </form>
      </div>

      <!-- Completion Form Modal -->
      <div *ngIf="completingRecord" class="modal-overlay" (click)="closeCompleteForm()">
        <div class="modal-card card" (click)="$event.stopPropagation()">
          <h3>Mark Service Complete</h3>
          <p class="modal-subtitle">{{ completingRecord.vehiclePlate }} — {{ formatServiceType(completingRecord.serviceType) }}</p>
          <form [formGroup]="completeForm" (ngSubmit)="submitComplete()">
            <div class="form-row">
              <div class="form-group">
                <label>Actual Date</label>
                <input class="form-control" type="date" formControlName="actualDate" />
              </div>
              <div class="form-group">
                <label>Actual Cost (R)</label>
                <input class="form-control" type="number" formControlName="actualCost" placeholder="1200" />
              </div>
            </div>
            <div class="form-group">
              <label>Technician Name</label>
              <input class="form-control" type="text" formControlName="technicianName" placeholder="John Smith" />
            </div>
            <div class="form-group">
              <label>Notes</label>
              <textarea class="form-control" formControlName="notes" rows="3" placeholder="Service notes..."></textarea>
            </div>
            <div class="form-actions">
              <button type="button" class="btn btn-secondary" (click)="closeCompleteForm()">Cancel</button>
              <button type="submit" class="btn btn-primary" [disabled]="completeForm.invalid || submitting">
                {{ submitting ? 'Saving...' : 'Mark Complete' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Loading -->
      <div *ngIf="loading" class="loading-state">
        <div class="spinner"></div>
        <p>Loading maintenance schedule...</p>
      </div>

      <!-- Error -->
      <div *ngIf="error && !loading" class="alert alert-danger">{{ error }}</div>

      <!-- Content -->
      <div *ngIf="!loading" class="schedule-content">
        <!-- Summary Stats -->
        <div class="stats-row">
          <div class="stat-card">
            <div class="stat-value">{{ upcomingRecords.length }}</div>
            <div class="stat-label">Upcoming</div>
          </div>
          <div class="stat-card stat-warning">
            <div class="stat-value">{{ dueSoonRecords.length }}</div>
            <div class="stat-label">Due Soon</div>
          </div>
          <div class="stat-card stat-danger">
            <div class="stat-value">{{ overdueRecords.length }}</div>
            <div class="stat-label">Overdue</div>
          </div>
          <div class="stat-card stat-info">
            <div class="stat-value">R {{ totalEstimatedCost | number }}</div>
            <div class="stat-label">Est. Total Cost</div>
          </div>
        </div>

        <!-- Overdue Section -->
        <div *ngIf="overdueRecords.length > 0" class="section overdue-section">
          <h2 class="section-title"><span class="dot dot-danger"></span> Overdue ({{ overdueRecords.length }})</h2>
          <div class="cards-grid">
            <div *ngFor="let record of overdueRecords" class="maintenance-card overdue-card">
              <div class="card-header">
                <div class="vehicle-info">
                  <span class="plate">{{ record.vehiclePlate }}</span>
                  <span class="badge badge-danger">Overdue</span>
                </div>
                <div class="service-type">{{ formatServiceType(record.serviceType) }}</div>
              </div>
              <div class="card-body">
                <div class="detail-row">
                  <span class="detail-label">📅 Due Date</span>
                  <span class="detail-value overdue-text">{{ record.scheduledDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">🛣️ Due Odometer</span>
                  <span class="detail-value">{{ record.scheduledOdometer | number }} km</span>
                </div>
                <div class="detail-row" *ngIf="record.lastDoneDate">
                  <span class="detail-label">✅ Last Done</span>
                  <span class="detail-value">{{ record.lastDoneDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row" *ngIf="record.workshop">
                  <span class="detail-label">🔧 Workshop</span>
                  <span class="detail-value">{{ record.workshop }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">💰 Est. Cost</span>
                  <span class="detail-value">R {{ record.estimatedCost | number }}</span>
                </div>
                <div class="detail-row" *ngIf="record.notes">
                  <span class="detail-label">📝 Notes</span>
                  <span class="detail-value">{{ record.notes }}</span>
                </div>
              </div>
              <div class="card-footer">
                <button class="btn btn-primary btn-sm" (click)="openCompleteForm(record)">✓ Mark Complete</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Due Soon Section -->
        <div *ngIf="dueSoonRecords.length > 0" class="section due-soon-section">
          <h2 class="section-title"><span class="dot dot-warning"></span> Due Soon ({{ dueSoonRecords.length }})</h2>
          <div class="cards-grid">
            <div *ngFor="let record of dueSoonRecords" class="maintenance-card due-soon-card">
              <div class="card-header">
                <div class="vehicle-info">
                  <span class="plate">{{ record.vehiclePlate }}</span>
                  <span class="badge badge-warning">Due Soon</span>
                </div>
                <div class="service-type">{{ formatServiceType(record.serviceType) }}</div>
              </div>
              <div class="card-body">
                <div class="detail-row">
                  <span class="detail-label">📅 Due Date</span>
                  <span class="detail-value warning-text">{{ record.scheduledDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">🛣️ Due Odometer</span>
                  <span class="detail-value">{{ record.scheduledOdometer | number }} km</span>
                </div>
                <div class="detail-row" *ngIf="record.lastDoneDate">
                  <span class="detail-label">✅ Last Done</span>
                  <span class="detail-value">{{ record.lastDoneDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row" *ngIf="record.workshop">
                  <span class="detail-label">🔧 Workshop</span>
                  <span class="detail-value">{{ record.workshop }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">💰 Est. Cost</span>
                  <span class="detail-value">R {{ record.estimatedCost | number }}</span>
                </div>
              </div>
              <div class="card-footer">
                <button class="btn btn-primary btn-sm" (click)="openCompleteForm(record)">✓ Mark Complete</button>
              </div>
            </div>
          </div>
        </div>

        <!-- Upcoming Section -->
        <div class="section upcoming-section">
          <h2 class="section-title"><span class="dot dot-primary"></span> Upcoming ({{ upcomingRecords.length }})</h2>
          <div *ngIf="upcomingRecords.length === 0 && overdueRecords.length === 0 && dueSoonRecords.length === 0" class="empty-state">
            <div class="empty-icon">🔧</div>
            <p>No maintenance scheduled. Click "Schedule Service" to add one.</p>
          </div>
          <div class="cards-grid">
            <div *ngFor="let record of upcomingRecords" class="maintenance-card upcoming-card">
              <div class="card-header">
                <div class="vehicle-info">
                  <span class="plate">{{ record.vehiclePlate }}</span>
                  <span class="badge badge-info">Upcoming</span>
                </div>
                <div class="service-type">{{ formatServiceType(record.serviceType) }}</div>
              </div>
              <div class="card-body">
                <div class="detail-row">
                  <span class="detail-label">📅 Due Date</span>
                  <span class="detail-value">{{ record.scheduledDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">🛣️ Due Odometer</span>
                  <span class="detail-value">{{ record.scheduledOdometer | number }} km</span>
                </div>
                <div class="detail-row" *ngIf="record.lastDoneDate">
                  <span class="detail-label">✅ Last Done</span>
                  <span class="detail-value">{{ record.lastDoneDate | date:'mediumDate' }}</span>
                </div>
                <div class="detail-row" *ngIf="record.workshop">
                  <span class="detail-label">🔧 Workshop</span>
                  <span class="detail-value">{{ record.workshop }}</span>
                </div>
                <div class="detail-row">
                  <span class="detail-label">💰 Est. Cost</span>
                  <span class="detail-value">R {{ record.estimatedCost | number }}</span>
                </div>
              </div>
              <div class="card-footer">
                <button class="btn btn-primary btn-sm" (click)="openCompleteForm(record)">✓ Mark Complete</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .schedule-container {
      padding: 24px;
      max-width: 1400px;
      margin: 0 auto;
    }
    .page-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      margin-bottom: 24px;
    }
    .page-header h1 {
      font-size: 1.75rem;
      font-weight: 700;
      color: #1a2744;
      margin: 0 0 4px;
    }
    .subtitle {
      color: #6b7280;
      margin: 0;
      font-size: 0.9rem;
    }
    .toast {
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 20px;
      border-radius: 8px;
      color: white;
      font-weight: 500;
      z-index: 9999;
      animation: slideIn 0.3s ease;
    }
    .toast-success { background: #10b981; }
    .toast-error { background: #ef4444; }
    @keyframes slideIn { from { transform: translateX(100px); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    .schedule-form-card {
      margin-bottom: 24px;
      padding: 24px;
      border-left: 4px solid #0ea5e9;
    }
    .schedule-form-card h3 {
      margin: 0 0 20px;
      color: #1a2744;
    }
    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
    }
    @media (max-width: 640px) { .form-row { grid-template-columns: 1fr; } }
    .form-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      margin-top: 20px;
    }
    .modal-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0,0,0,0.5);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .modal-card {
      width: 100%;
      max-width: 520px;
      padding: 28px;
      margin: 16px;
    }
    .modal-card h3 { margin: 0 0 4px; color: #1a2744; }
    .modal-subtitle { color: #6b7280; margin: 0 0 20px; font-size: 0.9rem; }
    .loading-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 60px;
      color: #6b7280;
      gap: 16px;
    }
    .stats-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 16px;
      margin-bottom: 28px;
    }
    @media (max-width: 768px) { .stats-row { grid-template-columns: repeat(2, 1fr); } }
    .stat-card {
      background: white;
      border-radius: 12px;
      padding: 20px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      text-align: center;
      border-top: 4px solid #0ea5e9;
    }
    .stat-card.stat-warning { border-top-color: #f59e0b; }
    .stat-card.stat-danger { border-top-color: #ef4444; }
    .stat-card.stat-info { border-top-color: #6366f1; }
    .stat-value { font-size: 1.75rem; font-weight: 700; color: #1a2744; }
    .stat-label { font-size: 0.8rem; color: #6b7280; margin-top: 4px; text-transform: uppercase; letter-spacing: 0.05em; }
    .section { margin-bottom: 32px; }
    .section-title {
      font-size: 1.1rem;
      font-weight: 600;
      color: #1a2744;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      display: inline-block;
    }
    .dot-danger { background: #ef4444; }
    .dot-warning { background: #f59e0b; }
    .dot-primary { background: #0ea5e9; }
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 16px;
    }
    .maintenance-card {
      background: white;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      overflow: hidden;
      transition: box-shadow 0.2s;
    }
    .maintenance-card:hover { box-shadow: 0 4px 12px rgba(0,0,0,0.15); }
    .overdue-card { border-left: 4px solid #ef4444; }
    .due-soon-card { border-left: 4px solid #f59e0b; }
    .upcoming-card { border-left: 4px solid #0ea5e9; }
    .card-header {
      padding: 16px 16px 12px;
      border-bottom: 1px solid #f3f4f6;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .vehicle-info { display: flex; align-items: center; gap: 8px; }
    .plate {
      font-size: 1rem;
      font-weight: 700;
      color: #1a2744;
      font-family: 'Courier New', monospace;
      background: #f1f5f9;
      padding: 2px 8px;
      border-radius: 4px;
    }
    .service-type { font-size: 0.85rem; color: #6b7280; margin-top: 2px; }
    .card-body { padding: 16px; }
    .detail-row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding: 6px 0;
      border-bottom: 1px solid #f9fafb;
      font-size: 0.875rem;
      gap: 8px;
    }
    .detail-row:last-child { border-bottom: none; }
    .detail-label { color: #6b7280; white-space: nowrap; }
    .detail-value { font-weight: 500; color: #374151; text-align: right; }
    .overdue-text { color: #ef4444; font-weight: 600; }
    .warning-text { color: #d97706; font-weight: 600; }
    .card-footer {
      padding: 12px 16px;
      background: #f9fafb;
      border-top: 1px solid #f3f4f6;
    }
    .btn-sm { padding: 6px 14px; font-size: 0.8rem; }
    .badge { padding: 3px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .badge-danger { background: #fee2e2; color: #dc2626; }
    .badge-warning { background: #fef3c7; color: #d97706; }
    .badge-info { background: #e0f2fe; color: #0369a1; }
    .empty-state {
      text-align: center;
      padding: 60px 20px;
      color: #9ca3af;
    }
    .empty-icon { font-size: 3rem; margin-bottom: 12px; }
  `]
})
export class ScheduleComponent implements OnInit {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);

  records: MaintenanceRecord[] = [];
  vehicles: Vehicle[] = [];
  loading = true;
  error: string | null = null;
  submitting = false;
  showScheduleForm = false;
  completingRecord: MaintenanceRecord | null = null;
  toast: { message: string; type: 'success' | 'error' } | null = null;

  scheduleForm: FormGroup = this.fb.group({
    vehicleId: ['', Validators.required],
    serviceType: ['', Validators.required],
    scheduledDate: ['', Validators.required],
    scheduledOdometer: ['', [Validators.required, Validators.min(0)]],
    workshop: [''],
    estimatedCost: ['', [Validators.required, Validators.min(0)]],
    notes: ['']
  });

  completeForm: FormGroup = this.fb.group({
    actualDate: ['', Validators.required],
    actualCost: ['', [Validators.required, Validators.min(0)]],
    technicianName: ['', Validators.required],
    notes: ['']
  });

  get overdueRecords(): MaintenanceRecord[] {
    return this.records.filter(r => r.status === 'overdue');
  }
  get dueSoonRecords(): MaintenanceRecord[] {
    return this.records.filter(r => r.status === 'due-soon');
  }
  get upcomingRecords(): MaintenanceRecord[] {
    return this.records.filter(r => r.status === 'scheduled');
  }
  get totalEstimatedCost(): number {
    return this.records.reduce((sum, r) => sum + (r.estimatedCost || 0), 0);
  }

  private get authHeaders(): HttpHeaders {
    const token = localStorage.getItem('fp_access_token');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }

  ngOnInit(): void {
    this.loadMaintenance();
    this.loadVehicles();
  }

  loadMaintenance(): void {
    this.loading = true;
    this.error = null;
    this.http.get<ApiResponse<MaintenanceRecord[]>>(
      'http://localhost:3000/api/maintenance?status=scheduled,overdue',
      { headers: this.authHeaders }
    ).subscribe({
      next: (res) => {
        if (res.success) {
          this.records = res.data.sort((a, b) => new Date(a.scheduledDate).getTime() - new Date(b.scheduledDate).getTime());
        } else {
          this.error = res.message;
        }
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Failed to load maintenance schedule';
        this.loading = false;
      }
    });
  }

  loadVehicles(): void {
    this.http.get<ApiResponse<Vehicle[]>>('http://localhost:3000/api/vehicles', { headers: this.authHeaders }).subscribe({
      next: (res) => { if (res.success) this.vehicles = res.data; }
    });
  }

  toggleScheduleForm(): void {
    this.showScheduleForm = !this.showScheduleForm;
    if (!this.showScheduleForm) this.scheduleForm.reset();
  }

  submitSchedule(): void {
    if (this.scheduleForm.invalid) return;
    this.submitting = true;
    this.http.post<ApiResponse<MaintenanceRecord>>(
      'http://localhost:3000/api/maintenance',
      this.scheduleForm.value,
      { headers: this.authHeaders }
    ).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          this.showToast('Service scheduled successfully', 'success');
          this.showScheduleForm = false;
          this.scheduleForm.reset();
          this.loadMaintenance();
        } else {
          this.showToast(res.message, 'error');
        }
      },
      error: (err) => {
        this.submitting = false;
        this.showToast(err.error?.message || 'Failed to schedule service', 'error');
      }
    });
  }

  openCompleteForm(record: MaintenanceRecord): void {
    this.completingRecord = record;
    this.completeForm.reset();
    this.completeForm.patchValue({ actualDate: new Date().toISOString().split('T')[0] });
  }

  closeCompleteForm(): void {
    this.completingRecord = null;
    this.completeForm.reset();
  }

  submitComplete(): void {
    if (this.completeForm.invalid || !this.completingRecord) return;
    this.submitting = true;
    this.http.put<ApiResponse<MaintenanceRecord>>(
      `http://localhost:3000/api/maintenance/${this.completingRecord._id}/complete`,
      this.completeForm.value,
      { headers: this.authHeaders }
    ).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success) {
          this.showToast('Service marked as complete', 'success');
          this.closeCompleteForm();
          this.loadMaintenance();
        } else {
          this.showToast(res.message, 'error');
        }
      },
      error: (err) => {
        this.submitting = false;
        this.showToast(err.error?.message || 'Failed to complete service', 'error');
      }
    });
  }

  formatServiceType(type: string): string {
    return type.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  private showToast(message: string, type: 'success' | 'error'): void {
    this.toast = { message, type };
    setTimeout(() => { this.toast = null; }, 4000);
  }
}
