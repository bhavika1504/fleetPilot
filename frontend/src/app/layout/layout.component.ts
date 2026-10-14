import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './navbar/navbar.component';
import { SidebarComponent } from './sidebar/sidebar.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet, NavbarComponent, SidebarComponent],
  template: `
    <div class="app-layout">
      <div class="app-sidebar" [class.collapsed]="sidebarCollapsed">
        <app-sidebar
          [collapsed]="sidebarCollapsed"
          [mobileOpen]="mobileSidebarOpen"
          (closeMobile)="mobileSidebarOpen = false">
        </app-sidebar>
      </div>

      <div class="app-main">
        <div class="app-navbar">
          <app-navbar (toggleSidebar)="onToggleSidebar()"></app-navbar>
        </div>

        <main class="app-content">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    .app-layout {
      height: 100vh;
    }

    @media (max-width: 768px) {
      .app-sidebar {
        width: 0 !important;
      }
    }
  `]
})
export class LayoutComponent {
  sidebarCollapsed = false;
  mobileSidebarOpen = false;

  onToggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      this.mobileSidebarOpen = !this.mobileSidebarOpen;
    } else {
      this.sidebarCollapsed = !this.sidebarCollapsed;
    }
  }
}
