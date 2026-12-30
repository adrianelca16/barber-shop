import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { Appointment, ClientMembership } from '../../core/models';
import { SettingsStore } from '../../core/settings.store';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { RevealOnScrollDirective } from '../../shared/reveal-on-scroll.directive';

@Component({
  selector: 'app-my-appointments',
  standalone: true,
  imports: [CommonModule, RouterLink, RevealOnScrollDirective],
  template: `
    <div class="max-w-4xl mx-auto px-4 py-10">
      <div class="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Portal del Cliente</span>
          <h1 class="font-display text-3xl font-bold text-white mt-1">
            Mis Citas — {{ auth.user()?.name }}
          </h1>
          <p class="text-sm text-zinc-400 mt-1">
            Revisa tus próximas citas, historial y enlaces directos a WhatsApp.
          </p>
        </div>
        <a routerLink="/reservar" class="btn-gold text-sm">
          + Nueva Cita
        </a>
      </div>

      @if (message()) {
        <div class="mb-5 p-3.5 rounded-xl bg-gold/10 border border-gold/40 text-gold-light text-sm">
          {{ message() }}
        </div>
      }

      <!-- Client Memberships Section -->
      @if (memberships().length > 0) {
        <div class="mb-8 space-y-3">
          <div class="flex items-center justify-between">
            <h2 class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Mi Membresía</h2>
            <a routerLink="/membresias" class="text-xs text-gold-light hover:underline">Ver planes →</a>
          </div>
          @for (m of memberships(); track m.id) {
            <div class="card-dark p-5 border-gold/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div class="flex items-center gap-2">
                  <span class="font-display text-xl font-bold text-white">{{ m.plan?.name }}</span>
                  <span class="text-xs px-2.5 py-0.5 rounded-full font-medium" [class]="membershipBadge(m.status)">
                    {{ membershipLabel(m.status) }}
                  </span>
                </div>
                <div class="text-xs text-zinc-400 mt-1">
                  {{ m.cutsTotal ? 'Cortes usados: ' + m.cutsUsed + ' / ' + m.cutsTotal : 'Cortes ilimitados (' + m.cutsUsed + ' usados)' }}
                  @if (m.expiresAt) {
                    <span> • Vence: {{ m.expiresAt | date: 'dd/MM/yyyy' }}</span>
                  }
                </div>
              </div>
              <div class="text-right text-xs">
                <div class="text-gold font-bold text-base">{{ settingsStore.formatUsd(m.priceUsd) }}</div>
                @if (settingsStore.settings().showBsCurrency) {
                  <div class="text-zinc-400">{{ settingsStore.formatBs(m.priceBs) }}</div>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (loading()) {
        <div class="card-dark p-10 text-center text-zinc-400">Cargando tus citas...</div>
      } @else if (appointments().length === 0) {
        <div class="card-dark p-10 text-center">
          <div class="text-4xl mb-3">✂</div>
          <h3 class="font-display text-xl font-bold text-white">Aún no tienes citas registradas</h3>
          <p class="text-sm text-zinc-400 mt-1">Reserva tu próximo corte en menos de 1 minuto.</p>
          <a routerLink="/reservar" class="btn-gold inline-block mt-5">Agendar ahora</a>
        </div>
      } @else {
        <div class="space-y-4">
          @for (apt of appointments(); track apt.id; let i = $index) {
            <div
              appRevealOnScroll
              [revealDelay]="i * 70"
              class="card-dark card-hover p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div class="flex items-start gap-4">
                <img
                  [src]="apt.barber?.avatarUrl"
                  class="w-14 h-14 rounded-xl object-cover border border-gold/30 shrink-0"
                />
                <div>
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="font-mono text-xs px-2 py-0.5 rounded bg-obsidian border border-zinc-700 text-gold">
                      {{ apt.code }}
                    </span>
                    <span class="text-xs px-2.5 py-0.5 rounded-full font-medium" [class]="statusBadge(apt.status)">
                      {{ statusLabel(apt.status) }}
                    </span>
                    @if (apt.paymentStatus && apt.paymentStatus !== 'UNPAID') {
                      <span class="text-xs px-2.5 py-0.5 rounded-full font-medium" [class]="paymentBadge(apt.paymentStatus)">
                        {{ paymentLabel(apt.paymentStatus) }}
                        @if (apt.paymentReference) {
                          <span> • Ref {{ apt.paymentReference }}</span>
                        }
                      </span>
                    }
                    @if (apt.isCourtesy) {
                      <span class="text-xs px-2.5 py-0.5 rounded-full font-medium bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/40">
                        Cortesía{{ apt.courtesyNote ? ': ' + apt.courtesyNote : '' }}
                      </span>
                    }
                  </div>
                  <div class="font-semibold text-white text-lg mt-1">
                    {{ apt.service?.name }}
                  </div>
                  <div class="text-sm text-zinc-400">
                    Con <strong class="text-zinc-200">{{ apt.barber?.displayName }}</strong> •
                    <span class="text-gold-light font-medium">{{ apt.date }} a las {{ apt.startTimeLabel }}</span>
                  </div>
                  <div class="text-xs text-zinc-400 mt-1">
                    {{ settingsStore.formatUsd(apt.priceUsd) }}
                    @if (settingsStore.settings().showBsCurrency) {
                      <span> • {{ settingsStore.formatBs(apt.priceBs) }} (Tasa {{ apt.bcvRateAtBooking.toFixed(2) }})</span>
                    }
                  </div>
                </div>
              </div>

              <div class="flex items-center gap-2 shrink-0">
                @if (apt.whatsappUrl && apt.status === 'CONFIRMED') {
                  <a
                    [href]="apt.whatsappUrl"
                    target="_blank"
                    rel="noopener"
                    class="px-3.5 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs font-medium transition"
                  >
                    WhatsApp
                  </a>
                }
                @if (apt.status === 'CONFIRMED') {
                  <button
                    (click)="cancelAppointment(apt)"
                    class="px-3.5 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 text-xs font-medium transition"
                  >
                    Cancelar
                  </button>
                }
              </div>
            </div>
          }
        </div>
      }
    </div>
  `,
})
export class MyAppointmentsComponent implements OnInit {
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private confirmModal = inject(ConfirmService);
  auth = inject(AuthService);
  settingsStore = inject(SettingsStore);

  appointments = signal<Appointment[]>([]);
  memberships = signal<ClientMembership[]>([]);
  loading = signal(true);
  message = signal('');

  ngOnInit() {
    this.load();
    this.api.getMyMemberships().subscribe({
      next: (data) => this.memberships.set(data),
    });
  }

  load() {
    this.loading.set(true);
    this.api.getMyAppointments().subscribe({
      next: (data) => {
        this.appointments.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  async cancelAppointment(apt: Appointment) {
    const ok = await this.confirmModal.ask({
      title: '¿Cancelar esta cita?',
      message: `Se cancelará tu cita ${apt.code} del ${apt.date} a las ${apt.startTimeLabel} y el horario quedará disponible para otros clientes.`,
      confirmText: 'Sí, cancelar cita',
      cancelText: 'Mantener cita',
      variant: 'danger',
    });
    if (!ok) return;
    this.message.set('');
    this.api.cancelMyAppointment(apt.id).subscribe({
      next: () => {
        this.message.set(`Cita ${apt.code} cancelada correctamente.`);
        this.toast.success('Cita cancelada', `El horario de la cita ${apt.code} fue liberado.`);
        this.load();
      },
      error: (err) => {
        const msg = err?.error?.message || 'No se pudo cancelar la cita.';
        this.message.set(msg);
        this.toast.error('No se pudo cancelar', msg);
      },
    });
  }

  statusLabel(status: string) {
    const map: Record<string, string> = {
      CONFIRMED: 'Confirmada',
      COMPLETED: 'Completada',
      CANCELLED: 'Cancelada',
      NO_SHOW: 'No asistió',
    };
    return map[status] || status;
  }

  statusBadge(status: string) {
    switch (status) {
      case 'CONFIRMED':
        return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30';
      case 'COMPLETED':
        return 'bg-gold/15 text-gold-light border border-gold/30';
      case 'CANCELLED':
        return 'bg-rose-500/15 text-rose-300 border border-rose-500/30';
      default:
        return 'bg-zinc-800 text-zinc-400';
    }
  }

  paymentLabel(status: string) {
    const map: Record<string, string> = {
      PENDING_VERIFICATION: 'Pago por verificar',
      PAID: 'Pagado adelantado ✓',
      REJECTED: 'Pago rechazado',
    };
    return map[status] || status;
  }

  paymentBadge(status: string) {
    switch (status) {
      case 'PAID':
        return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
      case 'PENDING_VERIFICATION':
        return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
      case 'REJECTED':
        return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
      default:
        return 'bg-zinc-800 text-zinc-400';
    }
  }

  membershipLabel(status: string) {
    const map: Record<string, string> = {
      PENDING: 'Pendiente de activación',
      ACTIVE: 'Activa ✓',
      EXPIRED: 'Vencida',
      CANCELLED: 'Cancelada',
    };
    return map[status] || status;
  }

  membershipBadge(status: string) {
    switch (status) {
      case 'ACTIVE':
        return 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/40';
      case 'PENDING':
        return 'bg-amber-500/15 text-amber-300 border border-amber-500/40';
      case 'CANCELLED':
        return 'bg-rose-500/15 text-rose-300 border border-rose-500/40';
      default:
        return 'bg-zinc-800 text-zinc-400';
    }
  }
}
