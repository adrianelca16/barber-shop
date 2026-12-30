import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';
import { SettingsStore } from './core/settings.store';
import { SocketService } from './core/socket.service';
import { ToastService } from './core/toast.service';
import { ToastContainerComponent } from './shared/toast-container.component';
import { ConfirmModalComponent } from './shared/confirm-modal.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    ToastContainerComponent,
    ConfirmModalComponent,
  ],
  template: `
    <div class="min-h-screen flex flex-col bg-obsidian text-zinc-100">
      <!-- Top BCV Rate Ticker -->
      @if (settingsStore.settings().showBsCurrency) {
        <div
          class="bg-charcoal border-b border-zinc-800/80 text-[11px] py-1 px-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-zinc-400"
        >
          <span class="flex items-center gap-1.5">
            <span class="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <strong class="text-gold-light">Tasa BCV del día:</strong>
            <span class="text-zinc-100 font-semibold">
              {{ settingsStore.formatBs(settingsStore.settings().bcvRate) }} / USD
            </span>
          </span>
          <span class="hidden sm:inline text-zinc-600">•</span>
          <span class="text-zinc-500">
            Actualizado: {{ settingsStore.settings().bcvRateUpdatedAt | date: 'dd/MM/yyyy hh:mm a' }}
          </span>
        </div>
      }

      <!-- Navbar -->
      <header class="sticky top-0 z-40 bg-obsidian/95 backdrop-blur-md border-b border-zinc-800/80">
        <div class="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          <a routerLink="/" (click)="mobileMenuOpen.set(false)" class="flex items-center gap-2.5 group min-w-0">
            <div
              class="w-9 h-9 rounded-xl bg-gradient-to-br from-gold to-gold-dark flex items-center justify-center text-obsidian font-display font-bold text-lg shadow-lg shadow-gold/20 shrink-0"
            >
              ✂
            </div>
            <div class="min-w-0">
              <div class="font-display font-bold text-base sm:text-lg leading-none text-zinc-100 group-hover:text-gold-light transition truncate">
                {{ settingsStore.settings().shopName }}
              </div>
              <div class="text-[11px] text-zinc-500 hidden sm:block truncate">
                {{ settingsStore.settings().tagline }}
              </div>
            </div>
          </a>

          <!-- Desktop Nav -->
          <nav class="hidden md:flex items-center gap-2 text-sm">
            <a
              routerLink="/"
              routerLinkActive="text-gold-light bg-surface"
              [routerLinkActiveOptions]="{ exact: true }"
              class="px-3 py-1.5 rounded-lg text-zinc-300 hover:text-gold-light transition"
            >
              Inicio
            </a>
            <a
              routerLink="/membresias"
              routerLinkActive="text-gold-light bg-surface"
              class="px-3 py-1.5 rounded-lg text-zinc-300 hover:text-gold-light transition"
            >
              Membresías
            </a>
            <a
              routerLink="/reservar"
              routerLinkActive="ring-2 ring-gold-light"
              class="px-3.5 py-1.5 rounded-lg bg-gold text-obsidian font-semibold hover:bg-gold-light transition"
            >
              Reservar
            </a>

            @if (auth.isLoggedIn()) {
              @if (auth.isStaff()) {
                <a
                  routerLink="/panel"
                  routerLinkActive="text-gold-light bg-surface border-gold/40"
                  class="px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-200 hover:border-gold/50 transition"
                >
                  Panel
                </a>
              } @else {
                <a
                  routerLink="/mis-citas"
                  routerLinkActive="text-gold-light bg-surface border-gold/40"
                  class="px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-200 hover:border-gold/50 transition"
                >
                  Mis Citas
                </a>
              }
              <button
                (click)="logout()"
                class="px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-rose-400 text-xs transition"
                title="Cerrar sesión"
              >
                Salir
              </button>
            } @else {
              <a
                routerLink="/auth"
                routerLinkActive="text-gold-light border-gold/40"
                class="px-3 py-1.5 rounded-lg border border-zinc-800 text-zinc-300 hover:text-gold-light hover:border-gold/40 transition"
              >
                Ingresar
              </a>
            }
          </nav>

          <!-- Mobile Actions -->
          <div class="flex md:hidden items-center gap-2 shrink-0">
            <a
              routerLink="/reservar"
              (click)="mobileMenuOpen.set(false)"
              class="px-3 py-1.5 rounded-lg bg-gold text-obsidian font-semibold text-xs hover:bg-gold-light transition"
            >
              Reservar
            </a>
            <button
              type="button"
              (click)="mobileMenuOpen.set(!mobileMenuOpen())"
              class="w-9 h-9 rounded-lg border border-zinc-800 bg-surface/80 flex items-center justify-center text-zinc-200 hover:border-gold/60 hover:text-gold-light transition"
              [attr.aria-label]="mobileMenuOpen() ? 'Cerrar menú' : 'Abrir menú'"
            >
              @if (mobileMenuOpen()) {
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              } @else {
                <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              }
            </button>
          </div>
        </div>

        <!-- Mobile Dropdown Drawer -->
        @if (mobileMenuOpen()) {
          <nav class="md:hidden border-t border-zinc-800/80 bg-charcoal/95 backdrop-blur-md px-4 py-3 space-y-1.5 animate-step-in text-sm">
            <a
              routerLink="/"
              (click)="mobileMenuOpen.set(false)"
              routerLinkActive="text-gold-light bg-obsidian border-gold/40"
              [routerLinkActiveOptions]="{ exact: true }"
              class="block px-3.5 py-2.5 rounded-xl border border-transparent text-zinc-200 hover:bg-obsidian transition"
            >
              Inicio
            </a>
            <a
              routerLink="/membresias"
              (click)="mobileMenuOpen.set(false)"
              routerLinkActive="text-gold-light bg-obsidian border-gold/40"
              class="block px-3.5 py-2.5 rounded-xl border border-transparent text-zinc-200 hover:bg-obsidian transition"
            >
              Membresías VIP
            </a>
            <a
              routerLink="/reservar"
              (click)="mobileMenuOpen.set(false)"
              routerLinkActive="text-gold-light bg-obsidian border-gold/40"
              class="block px-3.5 py-2.5 rounded-xl border border-transparent text-zinc-200 hover:bg-obsidian transition"
            >
              Agendar Cita
            </a>
            @if (auth.isLoggedIn()) {
              @if (auth.isStaff()) {
                <a
                  routerLink="/panel"
                  (click)="mobileMenuOpen.set(false)"
                  routerLinkActive="text-gold-light bg-obsidian border-gold/40"
                  class="block px-3.5 py-2.5 rounded-xl border border-transparent text-zinc-200 hover:bg-obsidian transition"
                >
                  Panel de Gestión
                </a>
              } @else {
                <a
                  routerLink="/mis-citas"
                  (click)="mobileMenuOpen.set(false)"
                  routerLinkActive="text-gold-light bg-obsidian border-gold/40"
                  class="block px-3.5 py-2.5 rounded-xl border border-transparent text-zinc-200 hover:bg-obsidian transition"
                >
                  Mis Citas
                </a>
              }
              <button
                type="button"
                (click)="mobileMenuOpen.set(false); logout()"
                class="w-full text-left px-3.5 py-2.5 rounded-xl text-rose-400 hover:bg-rose-500/10 transition"
              >
                Cerrar sesión
              </button>
            } @else {
              <a
                routerLink="/auth"
                (click)="mobileMenuOpen.set(false)"
                routerLinkActive="text-gold-light bg-obsidian border-gold/40"
                class="block px-3.5 py-2.5 rounded-xl border border-zinc-800 text-gold-light text-center font-medium hover:bg-obsidian transition"
              >
                Ingresar / Registrarme
              </a>
            }
          </nav>
        }
      </header>

      <!-- Main content -->
      <main class="flex-1">
        <router-outlet></router-outlet>
      </main>

      <!-- Footer -->
      <footer class="border-t border-zinc-800/80 bg-charcoal/50 py-7 mt-12">
        <div class="max-w-6xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <div>
            <span class="text-gold font-semibold">{{ settingsStore.settings().shopName }}</span>
            — {{ settingsStore.settings().address }}
          </div>

          <div class="flex items-center gap-2.5">
            @if (settingsStore.settings().whatsappNumber) {
              <a
                [href]="shopWhatsappUrl()"
                target="_blank"
                rel="noopener"
                title="WhatsApp"
                class="w-9 h-9 rounded-xl bg-surface border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-emerald-300 hover:border-emerald-500/60 hover:bg-emerald-500/15 hover:-translate-y-0.5 transition"
              >
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.88 11.88 0 0 0 5.76 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42zM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.52-5.25c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.45 9.88-9.9 9.88zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
                </svg>
              </a>
            }
            <a
              href="https://instagram.com"
              target="_blank"
              rel="noopener"
              title="Instagram"
              class="w-9 h-9 rounded-xl bg-surface border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-pink-300 hover:border-pink-500/60 hover:bg-pink-500/15 hover:-translate-y-0.5 transition"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm8.95 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8A3.2 3.2 0 1 0 12 15.2 3.2 3.2 0 0 0 12 8.8z" />
              </svg>
            </a>
            <a
              href="https://tiktok.com"
              target="_blank"
              rel="noopener"
              title="TikTok"
              class="w-9 h-9 rounded-xl bg-surface border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-gold-light hover:border-gold/60 hover:bg-gold/15 hover:-translate-y-0.5 transition"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298 0 .593.046.87.14V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1.04-.1z" />
              </svg>
            </a>
            <a
              href="https://facebook.com"
              target="_blank"
              rel="noopener"
              title="Facebook"
              class="w-9 h-9 rounded-xl bg-surface border border-zinc-800 flex items-center justify-center text-zinc-300 hover:text-sky-300 hover:border-sky-500/60 hover:bg-sky-500/15 hover:-translate-y-0.5 transition"
            >
              <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.87.24-1.46 1.49-1.46H16.7V4.95c-.3-.04-1.32-.13-2.5-.13-2.48 0-4.18 1.51-4.18 4.29V11H7.3v3h2.72v8h3.48z" />
              </svg>
            </a>
          </div>

          <div class="text-center sm:text-right">
            <div>
              Reservas en tiempo real • Precios en {{ settingsStore.settings().currencySymbol }} y Bs. (Tasa BCV)
            </div>
            <div class="mt-1 text-zinc-400">
              Desarrollado por <span class="text-gold-light font-semibold">Adrian Hernandez</span>
            </div>
          </div>
        </div>
      </footer>
      <!-- Global Confirmation Modal -->
      <app-confirm-modal></app-confirm-modal>

      <!-- Global Animated Toasts -->
      <app-toast-container></app-toast-container>
    </div>
  `,
})
export class AppComponent implements OnInit {
  auth = inject(AuthService);
  settingsStore = inject(SettingsStore);
  mobileMenuOpen = signal(false);
  private socket = inject(SocketService);
  private toast = inject(ToastService);

  ngOnInit() {
    this.auth.refreshMe();
    this.socket.onRateUpdated().subscribe(({ bcvRate }) => {
      this.toast.info(
        'Tasa BCV actualizada en vivo',
        `Nueva tasa oficial: ${this.settingsStore.formatBs(bcvRate)} / USD`,
      );
    });
  }

  logout() {
    const name = this.auth.user()?.name?.split(' ')[0];
    this.auth.logout();
    this.toast.info('Sesión cerrada', name ? `¡Hasta pronto, ${name}!` : undefined);
  }

  shopWhatsappUrl(): string {
    const digits = (this.settingsStore.settings().whatsappNumber || '').replace(/\D/g, '');
    return `https://wa.me/${digits}`;
  }
}
