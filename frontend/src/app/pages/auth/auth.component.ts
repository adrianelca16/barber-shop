import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { ToastService } from '../../core/toast.service';
import { isValidEmail, isValidPhone } from '../../core/validators';
import { PhoneOnlyDirective } from '../../shared/phone-only.directive';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PhoneOnlyDirective],
  template: `
    <div class="max-w-md mx-auto px-4 py-7 animate-step-in">
      <div class="card-dark p-6 sm:p-8">
        <div class="text-center mb-6">
          <div class="w-12 h-12 rounded-2xl bg-gold/15 border border-gold/40 text-gold flex items-center justify-center text-2xl mx-auto">
            ✂
          </div>
          <h1 class="font-display text-3xl font-bold text-white mt-3">
            {{ mode() === 'login' ? 'Iniciar Sesión' : 'Crear Cuenta de Cliente' }}
          </h1>
          <p class="text-xs text-zinc-400 mt-1">
            {{
              mode() === 'login'
                ? 'Accede para ver tus citas o gestionar tu agenda de barbero.'
                : 'Tus citas previas hechas sin registro se vincularán automáticamente.'
            }}
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2 p-1 rounded-xl bg-obsidian border border-zinc-800 mb-6">
          <button
            type="button"
            (click)="mode.set('login'); error.set('')"
            class="py-2 rounded-lg text-sm font-medium transition"
            [class]="mode() === 'login' ? 'bg-gold text-obsidian font-semibold' : 'text-zinc-400 hover:text-white'"
          >
            Ingresar
          </button>
          <button
            type="button"
            (click)="mode.set('register'); error.set('')"
            class="py-2 rounded-lg text-sm font-medium transition"
            [class]="mode() === 'register' ? 'bg-gold text-obsidian font-semibold' : 'text-zinc-400 hover:text-white'"
          >
            Registrarme
          </button>
        </div>

        @if (error()) {
          <div class="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
            {{ error() }}
          </div>
        }

        @if (mode() === 'login') {
          <form (ngSubmit)="submitLogin()" class="space-y-4" novalidate>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Correo electrónico *</label>
              <input type="email" [(ngModel)]="email" name="email" required class="input-dark" placeholder="correo@ejemplo.com" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Contraseña *</label>
              <div class="relative">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  [(ngModel)]="password"
                  name="password"
                  required
                  class="input-dark pr-11"
                  placeholder="••••••"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute inset-y-0 right-0 px-3 flex items-center text-zinc-400 hover:text-gold-light transition"
                  [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Ver contraseña'"
                >
                  @if (showPassword()) {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 102.83 2.83M9.88 5.09A9.77 9.77 0 0112 4.88c5.05 0 9.27 3.11 10.5 7.12a10.52 10.52 0 01-4.13 5.27M6.53 6.53A10.48 10.48 0 001.5 12c1.23 4.01 5.45 7.12 10.5 7.12 1.56 0 3.04-.31 4.38-.88" />
                    </svg>
                  } @else {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.75-7.125 9.75-7.125S21.75 12 21.75 12s-3.75 7.125-9.75 7.125S2.25 12 2.25 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  }
                </button>
              </div>
            </div>
            <button type="submit" [disabled]="loading()" class="btn-gold w-full py-3">
              {{ loading() ? 'Ingresando...' : 'Entrar' }}
            </button>
          </form>
        } @else {
          <form (ngSubmit)="submitRegister()" class="space-y-4" novalidate>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Nombre completo *</label>
              <input type="text" [(ngModel)]="name" name="name" required class="input-dark" placeholder="Ej. Juan Pérez" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Teléfono / WhatsApp * (solo + y números)</label>
              <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="phone" name="phone" required class="input-dark" placeholder="+584121234567" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Correo electrónico *</label>
              <input type="email" [(ngModel)]="email" name="email" required class="input-dark" placeholder="correo@ejemplo.com" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Contraseña * (mínimo 6 caracteres)</label>
              <div class="relative">
                <input
                  [type]="showPassword() ? 'text' : 'password'"
                  [(ngModel)]="password"
                  name="password"
                  required
                  minlength="6"
                  class="input-dark pr-11"
                  placeholder="••••••"
                />
                <button
                  type="button"
                  (click)="showPassword.set(!showPassword())"
                  class="absolute inset-y-0 right-0 px-3 flex items-center text-zinc-400 hover:text-gold-light transition"
                  [attr.aria-label]="showPassword() ? 'Ocultar contraseña' : 'Ver contraseña'"
                >
                  @if (showPassword()) {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 102.83 2.83M9.88 5.09A9.77 9.77 0 0112 4.88c5.05 0 9.27 3.11 10.5 7.12a10.52 10.52 0 01-4.13 5.27M6.53 6.53A10.48 10.48 0 001.5 12c1.23 4.01 5.45 7.12 10.5 7.12 1.56 0 3.04-.31 4.38-.88" />
                    </svg>
                  } @else {
                    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.75-7.125 9.75-7.125S21.75 12 21.75 12s-3.75 7.125-9.75 7.125S2.25 12 2.25 12z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  }
                </button>
              </div>
            </div>
            <button type="submit" [disabled]="loading()" class="btn-gold w-full py-3">
              {{ loading() ? 'Creando cuenta...' : 'Crear Cuenta' }}
            </button>
          </form>
        }

        <!-- Quick Demo Credentials -->
        <div class="mt-6 pt-5 border-t border-zinc-800">
          <div class="text-[11px] uppercase tracking-wider text-zinc-500 mb-2 font-semibold">
            Accesos rápidos de demostración
          </div>
          <div class="grid gap-1.5 text-xs">
            <button
              type="button"
              (click)="fillDemo('carlos@barberstudio.com', 'barber123')"
              class="text-left px-3 py-2 rounded-lg bg-obsidian border border-zinc-800 hover:border-gold/50 text-zinc-300 flex justify-between"
            >
              <span>Admin / Barbero 1 (Carlos)</span>
              <span class="text-gold">Usar →</span>
            </button>
            <button
              type="button"
              (click)="fillDemo('mateo@barberstudio.com', 'barber123')"
              class="text-left px-3 py-2 rounded-lg bg-obsidian border border-zinc-800 hover:border-gold/50 text-zinc-300 flex justify-between"
            >
              <span>Barbero 2 (Mateo)</span>
              <span class="text-gold">Usar →</span>
            </button>
            <button
              type="button"
              (click)="fillDemo('cliente@demo.com', 'cliente123')"
              class="text-left px-3 py-2 rounded-lg bg-obsidian border border-zinc-800 hover:border-gold/50 text-zinc-300 flex justify-between"
            >
              <span>Cliente Demo</span>
              <span class="text-gold">Usar →</span>
            </button>
          </div>
        </div>

        <div class="mt-5 text-center text-xs text-zinc-500">
          ¿Solo quieres agendar rápido?
          <a routerLink="/reservar" class="text-gold-light hover:underline">Reserva sin cuenta →</a>
        </div>
      </div>
    </div>
  `,
})
export class AuthComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private toast = inject(ToastService);

  mode = signal<'login' | 'register'>('login');
  showPassword = signal(false);
  name = '';
  phone = '';
  email = '';
  password = '';
  loading = signal(false);
  error = signal('');

  fillDemo(email: string, password: string) {
    this.mode.set('login');
    this.email = email;
    this.password = password;
    this.error.set('');
    this.toast.info('Acceso demo cargado', 'Pulsa "Entrar" para iniciar sesión.');
  }

  submitLogin() {
    if (!isValidEmail(this.email)) {
      const msg = 'Ingresa un correo electrónico válido.';
      this.error.set(msg);
      this.toast.error('Correo inválido', msg);
      return;
    }
    if (!this.password.trim()) {
      const msg = 'Ingresa tu contraseña.';
      this.error.set(msg);
      this.toast.error('Campo vacío', msg);
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: (res) => {
        this.loading.set(false);
        this.toast.success(
          `¡Bienvenido, ${res.user.name.split(' ')[0]}!`,
          res.user.role === 'CLIENT'
            ? 'Ya puedes revisar y gestionar tus citas.'
            : 'Accediendo al panel de gestión.',
        );
        if (res.user.role === 'ADMIN' || res.user.role === 'BARBER') {
          this.router.navigate(['/panel']);
        } else {
          this.router.navigate(['/mis-citas']);
        }
      },
      error: (err) => {
        this.loading.set(false);
        const msg = err?.error?.message || 'Credenciales incorrectas';
        this.error.set(msg);
        this.toast.error('No se pudo iniciar sesión', msg);
      },
    });
  }

  submitRegister() {
    if (this.name.trim().length < 2) {
      const msg = 'Ingresa tu nombre completo.';
      this.error.set(msg);
      this.toast.error('Campo requerido', msg);
      return;
    }
    if (!isValidPhone(this.phone)) {
      const msg = 'Ingresa un teléfono válido (solo + y números, mínimo 7 dígitos).';
      this.error.set(msg);
      this.toast.error('Teléfono inválido', msg);
      return;
    }
    if (!isValidEmail(this.email)) {
      const msg = 'Ingresa un correo electrónico válido.';
      this.error.set(msg);
      this.toast.error('Correo inválido', msg);
      return;
    }
    if (this.password.length < 6) {
      const msg = 'La contraseña debe tener al menos 6 caracteres.';
      this.error.set(msg);
      this.toast.error('Contraseña muy corta', msg);
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.auth
      .register({
        name: this.name.trim(),
        email: this.email.trim(),
        phone: this.phone.trim(),
        password: this.password,
      })
      .subscribe({
        next: (res) => {
          this.loading.set(false);
          this.toast.success(
            `¡Cuenta creada, ${res.user.name.split(' ')[0]}!`,
            'Vinculamos automáticamente tus citas previas.',
          );
          this.router.navigate(['/mis-citas']);
        },
        error: (err) => {
          this.loading.set(false);
          const msg = err?.error?.message || 'No se pudo crear la cuenta';
          this.error.set(msg);
          this.toast.error('Error al registrarte', msg);
        },
      });
  }
}
