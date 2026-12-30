import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  ClientMembership,
  MembershipPlan,
  PaymentMethodConfig,
} from '../../core/models';
import { SettingsStore } from '../../core/settings.store';
import { ToastService } from '../../core/toast.service';
import { isValidEmail, isValidPhone } from '../../core/validators';
import { MouseSpotlightDirective } from '../../shared/mouse-spotlight.directive';
import { PhoneOnlyDirective } from '../../shared/phone-only.directive';
import { RevealOnScrollDirective } from '../../shared/reveal-on-scroll.directive';

@Component({
  selector: 'app-memberships',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    PhoneOnlyDirective,
    RevealOnScrollDirective,
    MouseSpotlightDirective,
  ],
  template: `
    <div class="max-w-6xl mx-auto px-4 py-6 sm:py-8">
      <div class="text-center max-w-2xl mx-auto mb-8 animate-step-in">
        <span class="text-xs uppercase tracking-[0.22em] text-gold font-semibold">Club Exclusivo</span>
        <h1 class="font-display text-3xl sm:text-5xl font-bold text-white mt-1.5">
          Membresías <span class="text-gold-shimmer">VIP</span>
        </h1>
        <p class="text-sm sm:text-base text-zinc-400 mt-3">
          Ahorra en tus cortes del mes, disfruta prioridad en horarios y accede a beneficios exclusivos en {{ settingsStore.settings().shopName }}.
        </p>

        @if (!auth.isLoggedIn()) {
          <div class="mt-4 inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gold/10 border border-gold/35 text-xs text-gold-light">
            <span>Para solicitar una membresía debes tener tu cuenta iniciada.</span>
            <a routerLink="/auth" class="font-bold underline hover:text-white">
              Iniciar sesión / Registrarme →
            </a>
          </div>
        }
      </div>

      <!-- Success Confirmation -->
      @if (createdSub(); as sub) {
        <div class="card-dark animate-step-in max-w-xl mx-auto p-6 sm:p-8 border-gold/45 text-center space-y-4">
          <div class="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 text-2xl flex items-center justify-center mx-auto">
            ✓
          </div>
          <h2 class="font-display text-2xl font-bold text-white">¡Solicitud de Membresía Enviada!</h2>
          <p class="text-sm text-zinc-400">
            Elegiste <strong class="text-gold-light">{{ sub.plan?.name }}</strong>. El administrador validará tu pago para activarla de inmediato.
          </p>
          <div class="p-4 rounded-xl bg-obsidian border border-zinc-800 text-sm text-left space-y-2">
            <div class="flex justify-between">
              <span class="text-zinc-400">Cliente:</span>
              <span class="text-white font-medium">{{ sub.clientName }} ({{ sub.clientPhone }})</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Plan:</span>
              <span class="text-gold-light font-semibold">{{ sub.plan?.name }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Método:</span>
              <span class="text-zinc-200">{{ sub.paymentMethod || 'N/A' }} {{ sub.paymentReference ? '• Ref ' + sub.paymentReference : '' }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Monto:</span>
              <span class="text-white font-semibold">
                {{ settingsStore.formatUsd(sub.priceUsd) }}
                @if (settingsStore.settings().showBsCurrency) {
                  <span class="text-xs text-zinc-400 font-normal">({{ settingsStore.formatBs(sub.priceBs) }})</span>
                }
              </span>
            </div>
          </div>

          <div class="flex flex-col sm:flex-row gap-3 pt-2">
            @if (sub.whatsappUrl) {
              <a
                [href]="sub.whatsappUrl"
                target="_blank"
                rel="noopener"
                class="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl px-5 py-3 transition text-sm"
              >
                Confirmar por WhatsApp
              </a>
            }
            <a routerLink="/mis-citas" class="btn-outline flex-1 text-sm text-center">
              Ver mi Membresía
            </a>
          </div>
        </div>
      } @else {
        <!-- Plans Grid -->
        @if (loading()) {
          <div class="grid md:grid-cols-2 gap-6">
            <div class="card-dark h-80 animate-pulse"></div>
            <div class="card-dark h-80 animate-pulse"></div>
          </div>
        } @else if (plans().length === 0) {
          <div class="card-dark p-10 text-center text-zinc-400">
            Pronto anunciaremos nuestros planes de membresía.
          </div>
        } @else {
          <div class="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            @for (plan of plans(); track plan.id; let i = $index) {
              <article
                appRevealOnScroll
                appMouseSpotlight
                [revealDelay]="i * 110"
                class="card-dark card-hover p-6 flex flex-col justify-between relative"
                [class.border-gold]="plan.isFeatured"
              >
                <div>
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs uppercase tracking-wider text-zinc-400 font-semibold">
                      {{ plan.durationDays }} días de vigencia
                    </span>
                    @if (plan.isFeatured) {
                      <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-gold/20 border border-gold/50 text-gold-light font-semibold">
                        ★ Más popular
                      </span>
                    }
                  </div>

                  <h2 class="font-display text-2xl font-bold text-white mt-2">
                    {{ plan.name }}
                  </h2>
                  <p class="text-sm text-zinc-400 mt-1.5 leading-relaxed">
                    {{ plan.description }}
                  </p>

                  <div class="mt-5 pb-5 border-b border-zinc-800/80">
                    <div class="flex items-baseline gap-1.5">
                      <span class="text-4xl font-bold text-gold">
                        {{ settingsStore.formatUsd(plan.priceUsd) }}
                      </span>
                      <span class="text-xs text-zinc-500">/ {{ plan.durationDays }} días</span>
                    </div>
                    @if (settingsStore.settings().showBsCurrency) {
                      <div class="text-xs text-zinc-400 mt-1">
                        {{ settingsStore.formatBs(settingsStore.calcBs(plan.priceUsd)) }} (Tasa BCV)
                      </div>
                    }
                    <div class="mt-3 inline-block px-3 py-1 rounded-lg bg-obsidian border border-zinc-800 text-xs text-gold-light font-medium">
                      {{ plan.cutsIncluded ? plan.cutsIncluded + ' cortes incluidos' : '∞ Cortes ilimitados' }}
                    </div>
                  </div>

                  @if (planBenefits(plan).length > 0) {
                    <ul class="mt-5 space-y-2 text-sm text-zinc-300">
                      @for (b of planBenefits(plan); track $index) {
                        <li class="flex items-start gap-2">
                          <span class="text-gold mt-0.5">✓</span>
                          <span>{{ b }}</span>
                        </li>
                      }
                    </ul>
                  }
                </div>

                <button
                  type="button"
                  (click)="choosePlan(plan)"
                  class="mt-6 w-full py-3 rounded-xl font-semibold text-sm transition"
                  [class]="plan.isFeatured ? 'btn-gold btn-gold-shine' : 'btn-outline hover:bg-gold hover:text-obsidian hover:border-gold'"
                >
                  {{ auth.isLoggedIn() ? 'Elegir esta Membresía' : 'Inicia sesión para elegir' }}
                </button>
              </article>
            }
          </div>
        }

        <!-- Subscription Modal / Form (Logged-in users only) -->
        @if (selectedPlan(); as sp) {
          <div
            (click)="selectedPlan.set(null)"
            class="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <form
              (click)="$event.stopPropagation()"
              (ngSubmit)="submitSubscription()"
              novalidate
              class="card-dark animate-step-in max-w-lg w-full p-5 sm:p-6 space-y-4 border-gold/45 max-h-[92vh] overflow-y-auto"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <span class="text-xs uppercase tracking-wider text-gold font-semibold">Solicitar Membresía</span>
                  <h3 class="font-display text-2xl font-bold text-white">{{ sp.name }}</h3>
                  <div class="text-xs text-zinc-400 mt-0.5">
                    {{ settingsStore.formatUsd(sp.priceUsd) }}
                    @if (settingsStore.settings().showBsCurrency) {
                      <span> • {{ settingsStore.formatBs(settingsStore.calcBs(sp.priceUsd)) }}</span>
                    }
                  </div>
                </div>
                <button type="button" (click)="selectedPlan.set(null)" class="text-zinc-400 hover:text-white text-xl leading-none">
                  ×
                </button>
              </div>

              <div>
                <label class="block text-xs text-zinc-400 mb-1">Nombre completo *</label>
                <input type="text" [(ngModel)]="form.clientName" name="mName" required class="input-dark text-sm" placeholder="Ej. Carlos Pérez" />
              </div>

              <div class="grid sm:grid-cols-2 gap-3">
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Teléfono / WhatsApp *</label>
                  <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="form.clientPhone" name="mPhone" required class="input-dark text-sm" placeholder="+584121234567" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Correo electrónico *</label>
                  <input type="email" [(ngModel)]="form.clientEmail" name="mEmail" required class="input-dark text-sm" placeholder="tu@correo.com" />
                </div>
              </div>

              <!-- Dynamic Payment Method Selector -->
              <div>
                <label class="block text-xs text-zinc-400 mb-1">Método de pago *</label>
                <select
                  [ngModel]="selectedPaymentMethodId()"
                  (ngModelChange)="selectedPaymentMethodId.set($event)"
                  name="mMethodId"
                  required
                  class="input-dark text-sm"
                >
                  @for (pm of paymentMethods(); track pm.id) {
                    <option [value]="pm.id">{{ pm.name }}</option>
                  }
                </select>
              </div>

              <!-- Dynamic Payment Details Box (Admin-configured) -->
              @if (activePaymentMethod(); as pm) {
                <div class="p-4 rounded-xl bg-obsidian border border-gold/40 space-y-3 animate-step-in">
                  <div class="flex flex-col sm:flex-row items-center gap-4">
                    @if (pm.qrUrl) {
                      <a
                        [href]="pm.qrUrl"
                        target="_blank"
                        rel="noopener"
                        title="Tocar para ampliar QR"
                        class="shrink-0 bg-white p-2 rounded-xl border border-gold/50 hover:scale-105 transition"
                      >
                        <img [src]="pm.qrUrl" alt="QR de pago" class="w-28 h-28 object-contain" />
                      </a>
                    }
                    <div class="flex-1 text-center sm:text-left space-y-1.5">
                      <div class="text-xs uppercase tracking-wider text-gold font-semibold">
                        Datos para pagar con {{ pm.name }}
                      </div>
                      <div class="text-xs sm:text-sm text-zinc-200 whitespace-pre-line leading-relaxed">
                        {{ pm.details }}
                      </div>
                      <div class="text-xs text-zinc-400 pt-1">
                        Monto exacto:
                        @if (pm.currency === 'USD') {
                          <strong class="text-gold">{{ settingsStore.formatUsd(sp.priceUsd) }}</strong>
                        } @else if (pm.currency === 'BS' && settingsStore.settings().showBsCurrency) {
                          <strong class="text-gold-light">{{ settingsStore.formatBs(settingsStore.calcBs(sp.priceUsd)) }}</strong>
                        } @else {
                          <strong class="text-gold">{{ settingsStore.formatUsd(sp.priceUsd) }}</strong>
                          @if (settingsStore.settings().showBsCurrency) {
                            <span> / <strong class="text-zinc-100">{{ settingsStore.formatBs(settingsStore.calcBs(sp.priceUsd)) }}</strong></span>
                          }
                        }
                      </div>
                    </div>
                  </div>
                </div>

                @if (pm.requiresReference) {
                  <div class="space-y-3">
                    <div>
                      <label class="block text-xs text-zinc-400 mb-1">Número de referencia del pago *</label>
                      <input
                        type="text"
                        [(ngModel)]="form.paymentReference"
                        name="mRef"
                        required
                        class="input-dark text-sm"
                        placeholder="Ej. 482910"
                      />
                    </div>
                    <div class="flex flex-wrap items-center gap-3">
                      <label class="btn-outline text-xs py-2 px-3 cursor-pointer inline-flex items-center gap-1.5">
                        <span>{{ uploadingProof() ? 'Subiendo...' : '📎 Adjuntar captura (opcional)' }}</span>
                        <input
                          type="file"
                          accept="image/*"
                          class="hidden"
                          [disabled]="uploadingProof()"
                          (change)="onUploadProof($event)"
                        />
                      </label>
                      @if (form.paymentProofUrl) {
                        <a [href]="form.paymentProofUrl" target="_blank" class="text-xs text-emerald-400 underline">
                          ✓ Comprobante adjunto (ver)
                        </a>
                      }
                    </div>
                  </div>
                }
              }

              <div class="flex flex-col sm:flex-row gap-2.5 pt-2">
                <button type="submit" [disabled]="submitting() || uploadingProof()" class="btn-gold flex-1 py-3 text-sm">
                  {{ submitting() ? 'Enviando...' : 'Solicitar Membresía' }}
                </button>
                <button type="button" (click)="selectedPlan.set(null)" class="btn-outline text-sm">
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        }
      }

      <div class="mt-12 text-center">
        <a routerLink="/reservar" class="text-sm text-gold-light hover:underline">
          ¿Prefieres agendar un corte individual? Ir a Reservar →
        </a>
      </div>
    </div>
  `,
})
export class MembershipsComponent implements OnInit {
  private api = inject(ApiService);
  private router = inject(Router);
  private toast = inject(ToastService);
  auth = inject(AuthService);
  settingsStore = inject(SettingsStore);

  plans = signal<MembershipPlan[]>([]);
  paymentMethods = signal<PaymentMethodConfig[]>([]);
  selectedPaymentMethodId = signal('');
  loading = signal(true);
  selectedPlan = signal<MembershipPlan | null>(null);
  createdSub = signal<ClientMembership | null>(null);
  submitting = signal(false);
  uploadingProof = signal(false);

  activePaymentMethod = computed(() =>
    this.paymentMethods().find((m) => m.id === this.selectedPaymentMethodId()) || null,
  );

  form = {
    clientName: '',
    clientPhone: '',
    clientEmail: '',
    paymentReference: '',
    paymentProofUrl: '',
  };

  ngOnInit() {
    const user = this.auth.user();
    if (user) {
      this.form.clientName = user.name;
      this.form.clientPhone = user.phone || '';
      this.form.clientEmail = user.email;
    }

    this.api.getMembershipPlans().subscribe({
      next: (data) => {
        this.plans.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    this.api.getPaymentMethods().subscribe({
      next: (methods) => {
        this.paymentMethods.set(methods);
        if (methods.length > 0) {
          this.selectedPaymentMethodId.set(methods[0].id);
        }
      },
    });
  }

  planBenefits(plan: MembershipPlan): string[] {
    return (plan.benefits || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  choosePlan(plan: MembershipPlan) {
    if (!this.auth.isLoggedIn()) {
      this.toast.warning(
        'Inicia sesión para continuar',
        'Debes iniciar sesión o crear tu cuenta para solicitar una membresía.',
        4500,
      );
      this.router.navigate(['/auth']);
      return;
    }
    this.selectedPlan.set(plan);
    this.toast.info(
      `Membresía: ${plan.name}`,
      'Selecciona tu método de pago para ver los datos y solicitarla.',
      3000,
    );
  }

  onUploadProof(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingProof.set(true);
    this.api.uploadPaymentProof(file).subscribe({
      next: (res) => {
        this.uploadingProof.set(false);
        this.form.paymentProofUrl = res.url;
        this.toast.success('Comprobante adjunto', 'Imagen subida correctamente.');
        input.value = '';
      },
      error: (err) => {
        this.uploadingProof.set(false);
        this.toast.error('Error al subir', err?.error?.message || 'No se pudo subir la captura.');
        input.value = '';
      },
    });
  }

  submitSubscription() {
    const sp = this.selectedPlan();
    if (!sp) return;

    if (this.form.clientName.trim().length < 2) {
      this.toast.error('Campo vacío', 'Ingresa tu nombre completo.');
      return;
    }
    if (!isValidPhone(this.form.clientPhone)) {
      this.toast.error('Teléfono inválido', 'Ingresa solo + y números (mínimo 7 dígitos).');
      return;
    }
    if (!isValidEmail(this.form.clientEmail)) {
      this.toast.error('Correo inválido', 'Ingresa un correo electrónico válido.');
      return;
    }

    const pm = this.activePaymentMethod();
    if (pm?.requiresReference && !this.form.paymentReference.trim()) {
      this.toast.error(
        'Referencia requerida',
        `Para pagar con ${pm.name} debes ingresar el número de referencia.`,
      );
      return;
    }

    this.submitting.set(true);
    this.api
      .subscribeMembership({
        planId: sp.id,
        clientName: this.form.clientName.trim(),
        clientPhone: this.form.clientPhone.trim(),
        clientEmail: this.form.clientEmail.trim(),
        paymentMethod: pm?.name || 'Pago Móvil',
        paymentReference: this.form.paymentReference.trim() || undefined,
        paymentProofUrl: this.form.paymentProofUrl || undefined,
      })
      .subscribe({
        next: (sub) => {
          this.submitting.set(false);
          this.selectedPlan.set(null);
          this.form.paymentReference = '';
          this.form.paymentProofUrl = '';
          this.createdSub.set(sub);
          this.toast.success(
            '¡Solicitud enviada!',
            `Tu membresía ${sp.name} fue registrada. Puedes confirmarla por WhatsApp.`,
            5000,
          );
        },
        error: (err) => {
          this.submitting.set(false);
          this.toast.error(
            'Error al solicitar',
            err?.error?.message || 'No se pudo enviar la solicitud.',
          );
        },
      });
  }
}
