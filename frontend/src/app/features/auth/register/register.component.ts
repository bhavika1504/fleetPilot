import { environment } from '../../../../environments/environment';
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  if (password && confirmPassword && password.value !== confirmPassword.value) {
    confirmPassword.setErrors({ passwordMismatch: true });
    return { passwordMismatch: true };
  } else if (confirmPassword?.errors?.['passwordMismatch']) {
    confirmPassword.setErrors(null);
  }
  return null;
}

interface StrengthLevel {
  label: string;
  color: string;
  width: string;
  score: number;
}

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule],
  template: `
    <div class="register-wrapper">
      <div class="register-card">
        <div class="brand">
          <div class="brand-icon">
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
              <rect width="40" height="40" rx="10" fill="#0ea5e9"/>
              <path d="M8 28L14 12L20 22L26 16L32 28H8Z" fill="white" opacity="0.9"/>
            </svg>
          </div>
          <h1 class="brand-name">FleetPilot</h1>
        </div>

        <div class="header-row">
          <div>
            <h2 class="form-title">Driver Registration</h2>
            <p class="form-subtitle">Create your driver account and register your vehicle</p>
          </div>
          <span class="role-pill">Driver Account</span>
        </div>

        <div *ngIf="errorMessage" class="alert alert-danger">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
          {{ errorMessage }}
        </div>

        <div *ngIf="successMessage" class="alert alert-success">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>
          {{ successMessage }}
        </div>

        <form [formGroup]="registerForm" (ngSubmit)="onSubmit()" novalidate>
          <!-- Account Details -->
          <div class="section-heading">Account Details</div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input type="text" class="form-control" [class.is-invalid]="isFieldInvalid('name')"
                formControlName="name" placeholder="John Doe" autocomplete="name"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('name')">
                <span *ngIf="registerForm.get('name')?.errors?.['required']">Full name is required.</span>
                <span *ngIf="registerForm.get('name')?.errors?.['minlength']">Name must be at least 2 characters.</span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Phone (optional)</label>
              <input type="tel" class="form-control" formControlName="phone"
                placeholder="+91 98765 43210" autocomplete="tel"/>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Email address *</label>
            <input type="email" class="form-control" [class.is-invalid]="isFieldInvalid('email')"
              formControlName="email" placeholder="driver@example.com" autocomplete="email"/>
            <div class="invalid-feedback" *ngIf="isFieldInvalid('email')">
              <span *ngIf="registerForm.get('email')?.errors?.['required']">Email is required.</span>
              <span *ngIf="registerForm.get('email')?.errors?.['email']">Please enter a valid email address.</span>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Password *</label>
              <div class="input-group">
                <input [type]="showPassword ? 'text' : 'password'" class="form-control"
                  [class.is-invalid]="isFieldInvalid('password')"
                  formControlName="password" placeholder="Min 8 characters"
                  autocomplete="new-password" (input)="onPasswordInput()"/>
                <button type="button" class="input-addon" (click)="showPassword = !showPassword">
                  <svg *ngIf="!showPassword" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                  <svg *ngIf="showPassword" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>
                </button>
              </div>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('password')">
                <span *ngIf="registerForm.get('password')?.errors?.['required']">Password is required.</span>
                <span *ngIf="registerForm.get('password')?.errors?.['minlength']">Password must be at least 8 characters.</span>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Confirm Password *</label>
              <div class="input-group">
                <input [type]="showConfirm ? 'text' : 'password'" class="form-control"
                  [class.is-invalid]="isFieldInvalid('confirmPassword')"
                  formControlName="confirmPassword" placeholder="Re-enter password"
                  autocomplete="new-password"/>
                <button type="button" class="input-addon" (click)="showConfirm = !showConfirm">
                  <svg *ngIf="!showConfirm" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                  <svg *ngIf="showConfirm" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>
                </button>
              </div>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('confirmPassword')">
                <span *ngIf="registerForm.get('confirmPassword')?.errors?.['required']">Please confirm your password.</span>
                <span *ngIf="registerForm.get('confirmPassword')?.errors?.['passwordMismatch']">Passwords do not match.</span>
              </div>
            </div>
          </div>

          <div class="strength-meter" *ngIf="registerForm.get('password')?.value">
            <div class="strength-bar">
              <div class="strength-fill" [style.width]="passwordStrength.width" [style.background]="passwordStrength.color"></div>
            </div>
            <span class="strength-label" [style.color]="passwordStrength.color">{{ passwordStrength.label }}</span>
          </div>
          <ul class="password-hints" *ngIf="registerForm.get('password')?.value">
            <li [class.met]="hasLength">At least 8 characters</li>
            <li [class.met]="hasUpper">Uppercase letter</li>
            <li [class.met]="hasNumber">Number</li>
            <li [class.met]="hasSpecial">Special character</li>
          </ul>

          <!-- Driver & Vehicle Details -->
          <div class="section-heading mt-section">Driver License &amp; Vehicle Details</div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Driving License # *</label>
              <input type="text" class="form-control uppercase-input" [class.is-invalid]="isFieldInvalid('licenseNumber')"
                formControlName="licenseNumber" placeholder="MH12-2026-001234"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('licenseNumber')">
                Driving license number is required.
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">License Expiry Date *</label>
              <input type="date" class="form-control" [class.is-invalid]="isFieldInvalid('licenseExpiry')"
                formControlName="licenseExpiry"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('licenseExpiry')">
                License expiry date is required.
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Vehicle Type *</label>
              <select class="form-control" [class.is-invalid]="isFieldInvalid('vehicleType')" formControlName="vehicleType">
                <option value="truck">Truck</option>
                <option value="van">Van</option>
                <option value="pickup">Pickup</option>
                <option value="trailer">Trailer</option>
                <option value="car">Car</option>
                <option value="bike">Bike / Two-Wheeler</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Vehicle Plate / Reg # *</label>
              <input type="text" class="form-control uppercase-input" [class.is-invalid]="isFieldInvalid('registrationNumber')"
                formControlName="registrationNumber" placeholder="MH12AB1234"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('registrationNumber')">
                Vehicle registration number is required.
              </div>
            </div>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label">Vehicle Make *</label>
              <input type="text" class="form-control" [class.is-invalid]="isFieldInvalid('make')"
                formControlName="make" placeholder="e.g. Tata, Ashok Leyland, Volvo"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('make')">
                Vehicle make is required.
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Vehicle Model *</label>
              <input type="text" class="form-control" [class.is-invalid]="isFieldInvalid('model')"
                formControlName="model" placeholder="e.g. Prima, Ace, Dost"/>
              <div class="invalid-feedback" *ngIf="isFieldInvalid('model')">
                Vehicle model is required.
              </div>
            </div>
          </div>

          <div class="form-row form-row-3">
            <div class="form-group">
              <label class="form-label">Year</label>
              <input type="number" class="form-control" formControlName="year" min="1950" max="2100" placeholder="2024"/>
            </div>

            <div class="form-group">
              <label class="form-label">Fuel Type</label>
              <select class="form-control" formControlName="fuelType">
                <option value="diesel">Diesel</option>
                <option value="petrol">Petrol</option>
                <option value="cng">CNG</option>
                <option value="electric">Electric</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>

            <div class="form-group">
              <label class="form-label">Odometer (km)</label>
              <input type="number" class="form-control" formControlName="currentOdometer" min="0" placeholder="0"/>
            </div>
          </div>

          <button type="submit" class="btn btn-primary btn-full" [disabled]="loading">
            <span *ngIf="loading" class="spinner spinner-sm"></span>
            <span>{{ loading ? 'Creating driver account...' : 'Create Driver Account' }}</span>
          </button>
        </form>

        <p class="form-footer">
          Already have an account?
          <a routerLink="/auth/login" class="link-accent">Sign in</a>
        </p>
      </div>
    </div>
  `,
  styles: [`
    .register-wrapper {
      min-height: 100vh;
      background: linear-gradient(135deg, #1a2744 0%, #0f172a 50%, #1e3a5f 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 2rem 1.5rem;
    }

    .register-card {
      background: white;
      border-radius: 16px;
      padding: 2.25rem;
      width: 100%;
      max-width: 640px;
      box-shadow: 0 25px 50px rgba(0,0,0,0.3);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
    }

    .brand-name {
      font-size: 1.5rem;
      font-weight: 700;
      color: #1a2744;
      margin: 0;
    }

    .header-row {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .role-pill {
      padding: 0.25rem 0.75rem;
      border-radius: 9999px;
      background: #e0f2fe;
      color: #0369a1;
      font-size: 0.75rem;
      font-weight: 600;
      white-space: nowrap;
    }

    .form-title {
      font-size: 1.375rem;
      font-weight: 600;
      color: #111827;
      margin: 0 0 0.25rem;
    }

    .form-subtitle {
      font-size: 0.875rem;
      color: #6b7280;
      margin: 0;
    }

    .section-heading {
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 0.4rem;
      margin-bottom: 0.9rem;
    }

    .mt-section {
      margin-top: 1.25rem;
    }

    .form-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 1rem;
    }

    .form-row-3 {
      grid-template-columns: 1fr 1fr 1fr;
    }

    .form-group { margin-bottom: 1rem; }

    .form-label {
      display: block;
      font-size: 0.85rem;
      font-weight: 500;
      color: #374151;
      margin-bottom: 0.35rem;
    }

    .form-control {
      width: 100%;
      padding: 0.6rem 0.85rem;
      border: 1.5px solid #d1d5db;
      border-radius: 8px;
      font-size: 0.9rem;
      color: #111827;
      background: white;
      transition: border-color 0.15s, box-shadow 0.15s;
      box-sizing: border-box;
      outline: none;
      font-family: inherit;
    }

    .uppercase-input { text-transform: uppercase; }

    .form-control:focus {
      border-color: #0ea5e9;
      box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.15);
    }

    .form-control.is-invalid { border-color: #ef4444; }

    .input-group {
      display: flex;
      border: 1.5px solid #d1d5db;
      border-radius: 8px;
      overflow: hidden;
      transition: border-color 0.15s, box-shadow 0.15s;
    }

    .input-group:focus-within {
      border-color: #0ea5e9;
      box-shadow: 0 0 0 3px rgba(14, 165, 233, 0.15);
    }

    .input-group .form-control {
      border: none;
      border-radius: 0;
      flex: 1;
      box-shadow: none !important;
    }

    .input-addon {
      background: #f9fafb;
      border: none;
      border-left: 1.5px solid #d1d5db;
      padding: 0 0.75rem;
      cursor: pointer;
      color: #6b7280;
      display: flex;
      align-items: center;
    }

    .input-addon:hover { background: #f3f4f6; color: #374151; }

    .invalid-feedback {
      font-size: 0.8rem;
      color: #ef4444;
      margin-top: 0.35rem;
    }

    .strength-meter {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-top: 0.25rem;
    }

    .strength-bar {
      flex: 1;
      height: 4px;
      background: #e5e7eb;
      border-radius: 2px;
      overflow: hidden;
    }

    .strength-fill {
      height: 100%;
      border-radius: 2px;
      transition: width 0.3s, background 0.3s;
    }

    .strength-label {
      font-size: 0.75rem;
      font-weight: 500;
      white-space: nowrap;
    }

    .password-hints {
      list-style: none;
      padding: 0;
      margin: 0.4rem 0 0;
      display: flex;
      flex-wrap: wrap;
      gap: 0.35rem 1rem;
    }

    .password-hints li {
      font-size: 0.75rem;
      color: #9ca3af;
      display: flex;
      align-items: center;
      gap: 0.25rem;
    }

    .password-hints li::before { content: '○'; font-size: 0.625rem; }
    .password-hints li.met { color: #16a34a; }
    .password-hints li.met::before { content: '●'; color: #16a34a; }

    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      padding: 0.65rem 1.25rem;
      border-radius: 8px;
      font-size: 0.9375rem;
      font-weight: 500;
      border: none;
      cursor: pointer;
      transition: background 0.15s;
      font-family: inherit;
    }

    .btn-primary { background: #1a2744; color: white; }
    .btn-primary:hover:not(:disabled) { background: #0ea5e9; }
    .btn-primary:disabled { opacity: 0.65; cursor: not-allowed; }
    .btn-full { width: 100%; margin-top: 0.5rem; }

    .alert {
      padding: 0.75rem 1rem;
      border-radius: 8px;
      font-size: 0.875rem;
      margin-bottom: 1.25rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .alert-danger { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .alert-success { background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; }

    .spinner {
      display: inline-block;
      border: 2px solid rgba(255,255,255,0.3);
      border-top-color: white;
      border-radius: 50%;
      animation: spin 0.7s linear infinite;
    }

    .spinner-sm { width: 16px; height: 16px; }

    @keyframes spin { to { transform: rotate(360deg); } }

    .form-footer {
      text-align: center;
      margin-top: 1.25rem;
      font-size: 0.875rem;
      color: #6b7280;
    }

    .link-accent { color: #0ea5e9; font-weight: 500; text-decoration: none; }
    .link-accent:hover { text-decoration: underline; }

    @media (max-width: 600px) {
      .form-row, .form-row-3 { grid-template-columns: 1fr; }
      .header-row { flex-direction: column; }
    }
  `]
})
export class RegisterComponent implements OnInit {
  registerForm!: FormGroup;
  loading = false;
  showPassword = false;
  showConfirm = false;
  errorMessage = '';
  successMessage = '';
  passwordStrength: StrengthLevel = { label: '', color: '#e5e7eb', width: '0%', score: 0 };
  hasLength = false;
  hasUpper = false;
  hasNumber = false;
  hasSpecial = false;

  constructor(
    private fb: FormBuilder,
    private http: HttpClient,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.registerForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', Validators.required],
      licenseNumber: ['', Validators.required],
      licenseExpiry: ['', Validators.required],
      vehicleType: ['truck', Validators.required],
      registrationNumber: ['', Validators.required],
      make: ['', Validators.required],
      model: ['', Validators.required],
      year: [new Date().getFullYear()],
      fuelType: ['diesel'],
      currentOdometer: [0]
    }, { validators: passwordMatchValidator });
  }

  isFieldInvalid(field: string): boolean {
    const control = this.registerForm.get(field);
    return !!(control && control.invalid && (control.dirty || control.touched));
  }

  onPasswordInput(): void {
    const pwd = this.registerForm.get('password')?.value || '';
    this.hasLength = pwd.length >= 8;
    this.hasUpper = /[A-Z]/.test(pwd);
    this.hasNumber = /[0-9]/.test(pwd);
    this.hasSpecial = /[^A-Za-z0-9]/.test(pwd);
    const score = [this.hasLength, this.hasUpper, this.hasNumber, this.hasSpecial].filter(Boolean).length;

    const levels: Record<number, StrengthLevel> = {
      0: { label: 'Very Weak', color: '#ef4444', width: '10%', score: 0 },
      1: { label: 'Weak', color: '#f97316', width: '25%', score: 1 },
      2: { label: 'Fair', color: '#eab308', width: '50%', score: 2 },
      3: { label: 'Good', color: '#22c55e', width: '75%', score: 3 },
      4: { label: 'Strong', color: '#16a34a', width: '100%', score: 4 }
    };
    this.passwordStrength = levels[score] || levels[0];
  }

  onSubmit(): void {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const v = this.registerForm.value;
    const payload: Record<string, unknown> = {
      name: v.name,
      email: v.email,
      password: v.password,
      role: 'driver',
      licenseNumber: String(v.licenseNumber || '').trim().toUpperCase(),
      licenseExpiry: v.licenseExpiry,
      vehicle: {
        type: v.vehicleType || 'truck',
        registrationNumber: String(v.registrationNumber || '').trim().toUpperCase(),
        make: String(v.make || '').trim(),
        model: String(v.model || '').trim(),
        year: v.year ? Number(v.year) : undefined,
        fuelType: v.fuelType || 'diesel',
        currentOdometer: v.currentOdometer ? Number(v.currentOdometer) : 0
      }
    };
    if (v.phone) payload['phone'] = v.phone;

    this.http.post<{ success: boolean; message: string; data: unknown }>(
      `${environment.apiUrl}/api/auth/register`, payload
    ).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success) {
          this.successMessage = 'Driver account & vehicle registered! Redirecting to login...';
          setTimeout(() => this.router.navigate(['/auth/login']), 1800);
        } else {
          this.errorMessage = res.message || 'Registration failed. Please try again.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err.error?.message || 'Registration failed. Please try again.';
      }
    });
  }
}
