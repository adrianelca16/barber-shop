import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  AnalyticsSummary,
  Appointment,
  AppointmentStatus,
  Barber,
  BarberSchedule,
  BarberTimeOff,
  ClientMembership,
  MembershipPlan,
  MembershipStatus,
  PaymentMethodConfig,
  PaymentStatus,
  ServiceItem,
  ShopSettings,
} from '../../core/models';
import { SettingsStore } from '../../core/settings.store';
import { SocketService } from '../../core/socket.service';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { isValidEmail, isValidPhone } from '../../core/validators';
import { PhoneOnlyDirective } from '../../shared/phone-only.directive';

type AdminTab = 'agenda' | 'schedules' | 'barbers' | 'services' | 'memberships' | 'analytics' | 'settings';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, PhoneOnlyDirective],
  template: `
    <div class="max-w-6xl mx-auto px-4 py-5">
      <!-- Header -->
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">
            {{ auth.isAdmin() ? 'Panel Administrador' : 'Panel de Barbero' }}
          </span>
          <h1 class="font-display text-3xl font-bold text-white mt-0.5">
            Hola, {{ auth.user()?.name }}
          </h1>
        </div>

        <!-- Quick BCV Sync Pill -->
        <div class="flex flex-wrap items-center gap-2">
          <div class="px-3.5 py-2 rounded-xl bg-charcoal border border-zinc-800 text-xs flex items-center gap-2">
            <span class="text-zinc-400">BCV:</span>
            <strong class="text-gold-light">
              {{ settingsStore.formatBs(settingsStore.settings().bcvRate) }}
            </strong>
            <button
              type="button"
              (click)="syncBcvNow()"
              [disabled]="syncingBcv()"
              class="ml-1 px-2 py-0.5 rounded-lg bg-gold/15 text-gold-light hover:bg-gold/25 transition disabled:opacity-50"
            >
              {{ syncingBcv() ? 'Sincronizando...' : '↻ Actualizar' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Navigation Tabs -->
      <div class="flex overflow-x-auto sm:flex-wrap gap-2 mb-6 border-b border-zinc-800 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0">
        @for (t of visibleTabs(); track t.id) {
          <button
            type="button"
            (click)="setTab(t.id)"
            class="px-4 py-2 rounded-xl text-sm font-medium transition shrink-0 whitespace-nowrap"
            [class]="
              activeTab() === t.id
                ? 'bg-gold text-obsidian font-semibold'
                : 'bg-charcoal text-zinc-300 border border-zinc-800 hover:border-gold/50'
            "
          >
            {{ t.label }}
          </button>
        }
      </div>

      <!-- ==================== TAB 1: AGENDA ==================== -->
      @if (activeTab() === 'agenda') {
        <div class="space-y-6 animate-step-in">
          <!-- Filters & Quick Actions -->
          <div class="card-dark p-4 flex flex-wrap items-end justify-between gap-4">
            <div class="flex flex-wrap items-end gap-3 w-full sm:w-auto">
              @if (auth.isAdmin()) {
                <div class="w-full sm:w-48">
                  <label class="block text-xs text-zinc-400 mb-1">Barbero</label>
                  <select
                    [ngModel]="filterBarberId()"
                    (ngModelChange)="filterBarberId.set($event); loadAgenda()"
                    class="input-dark text-sm w-full"
                  >
                    <option value="">Todos los barberos</option>
                    @for (b of barbers(); track b.id) {
                      <option [value]="b.id">{{ b.displayName }}</option>
                    }
                  </select>
                </div>
              }
              <div class="flex-1 sm:flex-none sm:w-44">
                <label class="block text-xs text-zinc-400 mb-1">Fecha</label>
                <input
                  type="date"
                  [ngModel]="filterDate()"
                  (ngModelChange)="filterDate.set($event); loadAgenda()"
                  class="input-dark text-sm w-full"
                />
              </div>
              <button
                type="button"
                (click)="filterDate.set(todayStr); loadAgenda()"
                class="btn-outline text-xs py-2.5"
              >
                Hoy
              </button>
            </div>

            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                (click)="showWalkInForm.set(!showWalkInForm()); showBlockForm.set(false)"
                class="btn-gold text-xs py-2.5"
              >
                + Cita Manual (Walk-in)
              </button>
              <button
                type="button"
                (click)="showBlockForm.set(!showBlockForm()); showWalkInForm.set(false)"
                class="btn-outline text-xs py-2.5"
              >
                + Bloquear Hora
              </button>
            </div>
          </div>

          <!-- Walk-in Form -->
          @if (showWalkInForm()) {
            <form (ngSubmit)="submitWalkIn()" novalidate class="card-dark p-5 border-gold/40 space-y-4">
              <h3 class="font-semibold text-gold-light">Registrar Cita Manual (Cliente sin cita / WhatsApp)</h3>
              <div class="grid sm:grid-cols-3 gap-3">
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Barbero</label>
                  <select [(ngModel)]="walkIn.barberId" name="wiBarber" required class="input-dark text-sm">
                    @for (b of manageableBarbers(); track b.id) {
                      <option [value]="b.id">{{ b.displayName }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Servicio</label>
                  <select [(ngModel)]="walkIn.serviceId" name="wiService" required class="input-dark text-sm">
                    @for (s of services(); track s.id) {
                      <option [value]="s.id">{{ s.name }} ({{ settingsStore.formatUsd(s.priceUsd) }})</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Hora (HH:mm)</label>
                  <input type="time" [(ngModel)]="walkIn.startTime" name="wiTime" required class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Nombre del Cliente *</label>
                  <input type="text" [(ngModel)]="walkIn.clientName" name="wiName" required class="input-dark text-sm" placeholder="Ej. Pedro" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Teléfono (solo + y números)</label>
                  <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="walkIn.clientPhone" name="wiPhone" class="input-dark text-sm" placeholder="+58412..." />
                </div>
                <div class="flex items-end gap-2">
                  <button type="submit" class="btn-gold text-sm flex-1">Guardar Cita</button>
                  <button type="button" (click)="showWalkInForm.set(false)" class="btn-outline text-sm">Cancelar</button>
                </div>
              </div>
            </form>
          }

          <!-- Block Hour Form -->
          @if (showBlockForm()) {
            <form (ngSubmit)="submitTimeOff()" class="card-dark p-5 border-amber-500/40 space-y-4">
              <h3 class="font-semibold text-amber-300">Bloquear Horario Puntual ({{ filterDate() }})</h3>
              <div class="grid sm:grid-cols-4 gap-3">
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Barbero</label>
                  <select [(ngModel)]="newTimeOff.barberId" name="toBarber" required class="input-dark text-sm">
                    @for (b of manageableBarbers(); track b.id) {
                      <option [value]="b.id">{{ b.displayName }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Desde</label>
                  <input type="time" [(ngModel)]="newTimeOff.startTime" name="toStart" required class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Hasta</label>
                  <input type="time" [(ngModel)]="newTimeOff.endTime" name="toEnd" required class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Motivo</label>
                  <input type="text" [(ngModel)]="newTimeOff.reason" name="toReason" class="input-dark text-sm" placeholder="Ej. Diligencia" />
                </div>
              </div>
              <div class="flex gap-2">
                <button type="submit" class="btn-gold text-sm">Bloquear Horario</button>
                <button type="button" (click)="showBlockForm.set(false)" class="btn-outline text-sm">Cancelar</button>
              </div>
            </form>
          }

          <!-- Active Manual Blocks for Selected Date -->
          @if (timeOffs().length > 0) {
            <div class="card-dark p-4">
              <div class="text-xs uppercase tracking-wider text-amber-400 font-semibold mb-2">
                Bloqueos manuales activos ({{ filterDate() }})
              </div>
              <div class="flex flex-wrap gap-2">
                @for (to of timeOffs(); track to.id) {
                  <div class="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs flex items-center gap-2 text-amber-200">
                    <span>{{ settingsStore.formatTime12h(to.startTime) }} - {{ settingsStore.formatTime12h(to.endTime) }} ({{ to.reason }})</span>
                    <button (click)="removeTimeOff(to)" class="text-rose-300 hover:text-rose-200 font-bold">×</button>
                  </div>
                }
              </div>
            </div>
          }

          <!-- Appointments List -->
          <div class="card-dark overflow-hidden">
            <div class="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 class="font-semibold text-white">Citas del {{ filterDate() }} ({{ appointments().length }})</h3>
              <span class="text-xs text-zinc-400">Actualización automática en vivo</span>
            </div>

            @if (appointments().length === 0) {
              <div class="p-10 text-center text-sm text-zinc-500">
                No hay citas agendadas para esta fecha y filtro.
              </div>
            } @else {
              @if (payingAppointment(); as pa) {
                <form (ngSubmit)="saveManualPayment()" class="p-4 bg-obsidian border-b border-gold/40 space-y-3">
                  <div class="flex items-center justify-between">
                    <div class="text-sm font-semibold text-gold-light">
                      Registrar Pago Adelantado — {{ pa.clientName }} ({{ pa.code }})
                    </div>
                    <button type="button" (click)="payingAppointment.set(null)" class="text-xs text-zinc-400 hover:text-white">
                      Cancelar
                    </button>
                  </div>
                  <div class="grid sm:grid-cols-4 gap-3">
                    <select [(ngModel)]="manualPay.paymentMethod" name="mpMethod" class="input-dark text-xs">
                      <option value="Pago Móvil">Pago Móvil</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Zelle">Zelle</option>
                      <option value="Efectivo">Efectivo</option>
                      <option value="Binance">Binance</option>
                    </select>
                    <select [(ngModel)]="manualPay.paymentCurrency" name="mpCurr" class="input-dark text-xs">
                      <option value="BS">Bs.</option>
                      <option value="USD">USD ($)</option>
                    </select>
                    <input type="text" [(ngModel)]="manualPay.paymentReference" name="mpRef" placeholder="Referencia (opcional)" class="input-dark text-xs" />
                    <input type="number" step="0.01" [(ngModel)]="manualPay.paymentAmount" name="mpAmt" placeholder="Monto" class="input-dark text-xs" />
                  </div>
                  <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-2">
                    {{ saving() ? 'Guardando...' : '✓ Marcar como Pagado' }}
                  </button>
                </form>
              }
              @if (courtesyAppointment(); as ca) {
                <form (ngSubmit)="saveCourtesy()" class="p-4 bg-obsidian border-b border-fuchsia-500/40 space-y-3">
                  <div class="flex items-center justify-between">
                    <div class="text-sm font-semibold text-fuchsia-300">
                      Agregar Cortesía — {{ ca.clientName }} ({{ ca.code }})
                    </div>
                    <button type="button" (click)="courtesyAppointment.set(null)" class="text-xs text-zinc-400 hover:text-white">
                      Cancelar
                    </button>
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      (click)="applyCourtesyPreset('Corte 100% cortesía', ca.priceUsd)"
                      class="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/40 text-fuchsia-200 text-xs hover:bg-fuchsia-500/25"
                    >
                      Corte 100% Gratis ($0)
                    </button>
                    <button
                      type="button"
                      (click)="applyCourtesyPreset('Perfilado de cejas de cortesía', 0)"
                      class="px-2.5 py-1 rounded-lg bg-surface border border-zinc-700 text-zinc-200 text-xs hover:border-gold/50"
                    >
                      Cejas de cortesía
                    </button>
                    <button
                      type="button"
                      (click)="applyCourtesyPreset('Bebida fría y toalla caliente de cortesía', 0)"
                      class="px-2.5 py-1 rounded-lg bg-surface border border-zinc-700 text-zinc-200 text-xs hover:border-gold/50"
                    >
                      Bebida / Toalla caliente
                    </button>
                  </div>
                  <div class="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      [(ngModel)]="courtesyForm.courtesyNote"
                      name="cNote"
                      required
                      placeholder="Detalle de la cortesía *"
                      class="input-dark text-xs sm:col-span-2"
                    />
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      [max]="ca.priceUsd"
                      [(ngModel)]="courtesyForm.courtesyDiscount"
                      name="cDisc"
                      placeholder="Descuento USD ($)"
                      class="input-dark text-xs"
                    />
                  </div>
                  <div class="flex flex-wrap items-center gap-2">
                    <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-2">
                      {{ saving() ? 'Guardando...' : 'Guardar Cortesía' }}
                    </button>
                    @if (ca.isCourtesy) {
                      <button
                        type="button"
                        (click)="removeCourtesy(ca)"
                        class="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs"
                      >
                        Quitar Cortesía
                      </button>
                    }
                  </div>
                </form>
              }
              <div class="divide-y divide-zinc-800/80">
                @for (apt of appointments(); track apt.id) {
                  <div class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface/40 transition">
                    <div class="flex items-start gap-4">
                      <div class="px-3 py-2 rounded-xl bg-obsidian border border-gold/30 text-center shrink-0 min-w-[92px]">
                        <div class="text-sm font-bold text-gold-light">{{ apt.startTimeLabel }}</div>
                        <div class="text-[11px] text-zinc-500">{{ apt.durationMinutes }} min</div>
                      </div>
                      <div>
                        <div class="flex flex-wrap items-center gap-2">
                          <span class="font-semibold text-white">{{ apt.clientName }}</span>
                          <span class="text-xs text-zinc-400">({{ apt.clientPhone }})</span>
                          @if (apt.isWalkIn) {
                            <span class="text-[10px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">Walk-in</span>
                          }
                          <span class="text-[11px] px-2 py-0.5 rounded-full font-medium" [class]="statusBadge(apt.status)">
                            {{ statusLabel(apt.status) }}
                          </span>
                          <span class="text-[11px] px-2 py-0.5 rounded-full font-medium" [class]="paymentBadge(apt.paymentStatus)">
                            {{ paymentLabel(apt.paymentStatus) }}
                          </span>
                          @if (apt.isCourtesy) {
                            <span class="text-[11px] px-2 py-0.5 rounded-full font-medium bg-fuchsia-500/15 text-fuchsia-300 border border-fuchsia-500/40">
                              Cortesía{{ apt.courtesyDiscount ? ' (-$' + apt.courtesyDiscount + ')' : '' }}
                            </span>
                          }
                        </div>
                        <div class="text-xs text-zinc-400 mt-1">
                          <strong class="text-zinc-200">{{ apt.service?.name }}</strong> •
                          Barbero: <strong class="text-zinc-200">{{ apt.barber?.displayName }}</strong> •
                          <span class="text-gold">{{ settingsStore.formatUsd(apt.priceUsd) }}</span>
                          @if (settingsStore.settings().showBsCurrency) {
                            <span> ({{ settingsStore.formatBs(apt.priceBs) }})</span>
                          }
                        </div>
                        @if (apt.isCourtesy && apt.courtesyNote) {
                          <div class="text-xs text-fuchsia-300/90 mt-1">
                            Cortesía: {{ apt.courtesyNote }}
                          </div>
                        }
                        @if (apt.paymentStatus !== 'UNPAID') {
                          <div class="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-2">
                            <span>
                              Pago: <strong class="text-zinc-200">{{ apt.paymentMethod || 'N/A' }}</strong>
                              @if (apt.paymentReference) {
                                <span> • Ref: <strong class="text-gold-light">{{ apt.paymentReference }}</strong></span>
                              }
                              @if (apt.paymentAmount) {
                                <span> • {{ apt.paymentCurrency === 'USD' ? '$' : 'Bs. ' }}{{ apt.paymentAmount }}</span>
                              }
                            </span>
                            @if (apt.paymentProofUrl) {
                              <a [href]="apt.paymentProofUrl" target="_blank" class="text-gold-light underline">
                                Ver comprobante
                              </a>
                            }
                          </div>
                        }
                        @if (apt.notes) {
                          <div class="text-xs text-zinc-500 mt-1 italic">Nota: {{ apt.notes }}</div>
                        }
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                      @if (apt.paymentStatus === 'PENDING_VERIFICATION') {
                        <button
                          (click)="verifyPayment(apt, 'PAID')"
                          class="px-3 py-1.5 rounded-lg bg-emerald-600/25 border border-emerald-500/50 text-emerald-300 hover:bg-emerald-600/40 text-xs font-semibold"
                        >
                          ✓ Aprobar Pago
                        </button>
                        <button
                          (click)="verifyPayment(apt, 'REJECTED')"
                          class="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs"
                        >
                          Rechazar Pago
                        </button>
                      } @else if (apt.paymentStatus === 'UNPAID' || apt.paymentStatus === 'REJECTED') {
                        <button
                          (click)="openManualPayment(apt)"
                          class="px-3 py-1.5 rounded-lg bg-gold/15 border border-gold/40 text-gold-light hover:bg-gold/25 text-xs font-medium"
                        >
                          $ Registrar Pago
                        </button>
                      }
                      <button
                        (click)="openCourtesy(apt)"
                        class="px-3 py-1.5 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/40 text-fuchsia-300 hover:bg-fuchsia-500/25 text-xs font-medium"
                      >
                        Cortesía
                      </button>
                      @if (apt.status === 'CONFIRMED') {
                        <button
                          (click)="changeStatus(apt, 'COMPLETED')"
                          class="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium"
                        >
                          ✓ Completada
                        </button>
                        <button
                          (click)="changeStatus(apt, 'NO_SHOW')"
                          class="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 text-xs font-medium"
                        >
                          No asistió
                        </button>
                        <button
                          (click)="changeStatus(apt, 'CANCELLED')"
                          class="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs font-medium"
                        >
                          Cancelar
                        </button>
                      } @else if (apt.status === 'CANCELLED') {
                        <button
                          (click)="changeStatus(apt, 'CONFIRMED')"
                          class="px-3 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 hover:text-white text-xs"
                        >
                          Reactivar
                        </button>
                      }
                    </div>
                  </div>
                }
              </div>
            }
          </div>

          <!-- Admin-managed Payment Methods for Memberships -->
          @if (auth.isAdmin()) {
            <div class="card-dark p-5 space-y-5 border-gold/30">
              <div>
                <h3 class="font-display text-xl font-bold text-white">Métodos y Datos de Pago para Membresías</h3>
                <p class="text-xs text-zinc-400 mt-0.5">
                  Estos datos y códigos QR se muestran automáticamente al cliente según el método de pago que elija al solicitar su membresía.
                </p>
              </div>

              <!-- Add New Payment Method -->
              <form (ngSubmit)="createPaymentMethod()" novalidate class="p-4 rounded-xl bg-obsidian border border-zinc-800 space-y-3">
                <div class="text-xs uppercase tracking-wider text-gold-light font-semibold">Agregar Método de Pago</div>
                <div class="grid sm:grid-cols-3 gap-3">
                  <input type="text" [(ngModel)]="newPaymentMethod.name" name="pmName" required placeholder="Nombre * (ej. Pago Móvil, Binance)" class="input-dark text-xs" />
                  <select [(ngModel)]="newPaymentMethod.currency" name="pmCurr" class="input-dark text-xs">
                    <option value="BS">Bolívares (Bs.)</option>
                    <option value="USD">Dólares (USD $)</option>
                    <option value="BOTH">Ambas ($ y Bs.)</option>
                  </select>
                  <label class="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer px-2">
                    <input type="checkbox" [(ngModel)]="newPaymentMethod.requiresReference" name="pmReqRef" class="accent-gold" />
                    Exigir número de referencia
                  </label>
                </div>
                <textarea [(ngModel)]="newPaymentMethod.details" name="pmDet" rows="2" required placeholder="Datos de pago * (Banco, teléfono, cédula, correo Zelle, ID Binance, etc.)" class="input-dark text-xs"></textarea>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                    <span>{{ uploadingPhoto() ? 'Subiendo...' : '📱 Subir QR (opcional)' }}</span>
                    <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'new')" />
                  </label>
                  <input type="url" [(ngModel)]="newPaymentMethod.qrUrl" name="pmQr" placeholder="o pega URL del QR..." class="input-dark text-xs flex-1 min-w-[180px] py-1.5" />
                  <button type="submit" class="btn-gold text-xs py-2 px-4">+ Agregar Método</button>
                </div>
              </form>

              <!-- Payment Methods List -->
              <div class="grid sm:grid-cols-2 gap-3">
                @for (pm of paymentMethods(); track pm.id) {
                  @if (editingPaymentMethod()?.id === pm.id && editingPaymentMethod(); as epm) {
                    <form (ngSubmit)="savePaymentMethodEdit()" novalidate class="p-4 rounded-xl bg-obsidian border border-gold/50 space-y-2.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="text-gold-light font-semibold uppercase">Editando Método</span>
                        <label class="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.isActive" name="epmAct" class="accent-gold" />
                          Activo
                        </label>
                      </div>
                      <input type="text" [(ngModel)]="epm.name" name="epmName" required class="input-dark text-xs" />
                      <div class="grid grid-cols-2 gap-2">
                        <select [(ngModel)]="epm.currency" name="epmCurr" class="input-dark text-xs">
                          <option value="BS">Bs.</option>
                          <option value="USD">USD ($)</option>
                          <option value="BOTH">Ambas</option>
                        </select>
                        <label class="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.requiresReference" name="epmRef" class="accent-gold" />
                          Exigir ref.
                        </label>
                      </div>
                      <textarea [(ngModel)]="epm.details" name="epmDet" rows="2" required class="input-dark text-xs"></textarea>
                      <div class="flex flex-wrap items-center gap-2">
                        <label class="btn-outline text-[11px] py-1 px-2.5 cursor-pointer">
                          <span>📱 Subir QR</span>
                          <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'edit')" />
                        </label>
                        <input type="url" [(ngModel)]="epm.qrUrl" name="epmQr" placeholder="URL QR" class="input-dark text-xs flex-1 py-1" />
                      </div>
                      <div class="flex gap-2">
                        <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-1.5 flex-1">Guardar</button>
                        <button type="button" (click)="editingPaymentMethod.set(null)" class="btn-outline text-xs py-1.5">Cancelar</button>
                      </div>
                    </form>
                  } @else {
                    <div class="p-4 rounded-xl bg-obsidian border border-zinc-800 flex flex-col justify-between gap-3" [class.opacity-60]="!pm.isActive">
                      <div class="flex items-start gap-3">
                        @if (pm.qrUrl) {
                          <img [src]="pm.qrUrl" alt="QR" class="w-12 h-12 rounded-lg bg-white p-1 object-contain shrink-0" />
                        }
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="font-semibold text-white text-sm">{{ pm.name }}</span>
                            <span class="text-[10px] px-2 py-0.5 rounded bg-surface border border-zinc-700 text-gold-light">{{ pm.currency }}</span>
                            @if (!pm.isActive) {
                              <span class="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">Inactivo</span>
                            }
                          </div>
                          <div class="text-xs text-zinc-400 whitespace-pre-line mt-1">{{ pm.details }}</div>
                        </div>
                      </div>
                      <div class="flex gap-2 pt-2 border-t border-zinc-800/80">
                        <button type="button" (click)="startEditPaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-gold/15 border border-gold/40 text-gold-light text-xs">
                          Editar
                        </button>
                        <button type="button" (click)="deletePaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- ==================== TAB 2: SCHEDULES & CAPACITY ==================== -->
      @if (activeTab() === 'schedules' && editingBarber(); as b) {
        <div class="space-y-6 animate-step-in">
          <div class="card-dark p-5 flex flex-wrap items-center justify-between gap-4">
            <div class="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <label class="text-sm text-zinc-400">Barbero:</label>
              <select
                [ngModel]="b.id"
                (ngModelChange)="selectBarberForEdit($event)"
                class="input-dark w-full sm:w-60 text-sm"
              >
                @for (item of manageableBarbers(); track item.id) {
                  <option [value]="item.id">{{ item.displayName }}</option>
                }
              </select>
            </div>
            <div class="px-4 py-2 rounded-xl bg-gold/10 border border-gold/40 text-sm">
              <span class="text-zinc-300">Capacidad semanal estimada:</span>
              <strong class="text-gold-light ml-1.5">{{ computeWeeklyCapacity() }} citas / semana</strong>
            </div>
          </div>

          <!-- Average Service Time Settings -->
          <div class="card-dark p-5 grid sm:grid-cols-3 gap-4">
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Tiempo promedio por cita (min)</label>
              <input
                type="number"
                min="10"
                max="180"
                [(ngModel)]="b.averageServiceMinutes"
                class="input-dark text-sm"
              />
              <p class="text-[11px] text-zinc-500 mt-1">Se usa para calcular cuántas citas caben en el día.</p>
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Margen / limpieza entre citas (min)</label>
              <input
                type="number"
                min="0"
                max="60"
                [(ngModel)]="b.bufferMinutes"
                class="input-dark text-sm"
              />
              <p class="text-[11px] text-zinc-500 mt-1">Ej. 5 min de respiro entre un cliente y el siguiente.</p>
            </div>
            <div class="flex items-center">
              <label class="flex items-start gap-2.5 text-sm text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  [(ngModel)]="b.useFixedDuration"
                  class="mt-1 accent-gold"
                />
                <span>
                  Usar siempre el tiempo promedio fijo
                  <span class="block text-[11px] text-zinc-500">
                    Si se desmarca, usa la duración de cada servicio + margen.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <!-- Weekly Schedule Table -->
          <div class="sm:hidden text-[11px] text-zinc-500 text-right">
            Desliza la tabla horizontalmente →
          </div>
          <div class="card-dark overflow-x-auto">
            <table class="w-full min-w-[640px] text-sm">
              <thead class="bg-surface/70 text-xs uppercase text-zinc-400 border-b border-zinc-800">
                <tr>
                  <th class="text-left p-3.5">Día</th>
                  <th class="text-left p-3.5">Trabaja</th>
                  <th class="text-left p-3.5">Llegada</th>
                  <th class="text-left p-3.5">Salida</th>
                  <th class="text-left p-3.5">Almuerzo Inicio</th>
                  <th class="text-left p-3.5">Almuerzo Fin</th>
                  <th class="text-right p-3.5">Capacidad Día</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-zinc-800/80">
                @for (s of editingSchedules(); track s.dayOfWeek) {
                  <tr [class.opacity-50]="!s.isWorking">
                    <td class="p-3.5 font-medium text-white">{{ dayNames[s.dayOfWeek] }}</td>
                    <td class="p-3.5">
                      <input type="checkbox" [(ngModel)]="s.isWorking" class="accent-gold w-4 h-4" />
                    </td>
                    <td class="p-3.5">
                      <input type="time" [(ngModel)]="s.startTime" [disabled]="!s.isWorking" class="input-dark text-xs w-28 py-1.5" />
                    </td>
                    <td class="p-3.5">
                      <input type="time" [(ngModel)]="s.endTime" [disabled]="!s.isWorking" class="input-dark text-xs w-28 py-1.5" />
                    </td>
                    <td class="p-3.5">
                      <input type="time" [(ngModel)]="s.breakStart" [disabled]="!s.isWorking" class="input-dark text-xs w-28 py-1.5" />
                    </td>
                    <td class="p-3.5">
                      <input type="time" [(ngModel)]="s.breakEnd" [disabled]="!s.isWorking" class="input-dark text-xs w-28 py-1.5" />
                    </td>
                    <td class="p-3.5 text-right">
                      <span class="px-2.5 py-1 rounded-lg bg-gold/10 border border-gold/30 text-gold-light font-semibold text-xs">
                        {{ computeDayCapacity(s) }} citas
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="flex justify-end">
            <button (click)="saveScheduleAndTiming()" [disabled]="saving()" class="btn-gold px-7 py-3">
              {{ saving() ? 'Guardando...' : 'Guardar Horarios y Promedio' }}
            </button>
          </div>
        </div>
      }

      <!-- ==================== TAB 3: BARBERS & GALLERY ==================== -->
      @if (activeTab() === 'barbers') {
        <div class="space-y-6 animate-step-in">
          @if (auth.isAdmin()) {
            <div class="flex justify-end">
              <button (click)="showNewBarberForm.set(!showNewBarberForm())" class="btn-gold text-sm">
                + Agregar Nuevo Barbero
              </button>
            </div>

            @if (showNewBarberForm()) {
              <form (ngSubmit)="createNewBarber()" class="card-dark p-5 border-gold/40 space-y-4">
                <h3 class="font-semibold text-gold-light">Nuevo Barbero (Escalar Equipo)</h3>

                <!-- Profile Photo Upload / Preview -->
                <div class="flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-obsidian border border-zinc-800">
                  <img
                    [src]="newBarber.avatarUrl || 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80'"
                    alt="Vista previa"
                    class="w-16 h-16 rounded-2xl object-cover border border-gold/40 shrink-0"
                  />
                  <div class="flex-1 space-y-2">
                    <div class="text-xs text-zinc-400">Foto de perfil del nuevo barbero</div>
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                        <span>{{ uploadingPhoto() ? 'Subiendo...' : '📷 Subir foto' }}</span>
                        <input
                          type="file"
                          accept="image/*"
                          class="hidden"
                          [disabled]="uploadingPhoto()"
                          (change)="onUploadAvatar($event, 'new')"
                        />
                      </label>
                      <input
                        type="url"
                        [(ngModel)]="newBarber.avatarUrl"
                        name="nbAvatar"
                        placeholder="o pega una URL de imagen..."
                        class="input-dark text-xs flex-1 min-w-[200px] py-1.5"
                      />
                    </div>
                  </div>
                </div>

                <div class="grid sm:grid-cols-3 gap-3">
                  <input type="text" [(ngModel)]="newBarber.displayName" name="nbName" required placeholder="Nombre completo *" class="input-dark text-sm" />
                  <input type="text" [(ngModel)]="newBarber.nickname" name="nbNick" placeholder="Apodo (ej. El Pro)" class="input-dark text-sm" />
                  <input type="email" [(ngModel)]="newBarber.email" name="nbEmail" required placeholder="Correo de acceso *" class="input-dark text-sm" />
                  <div class="relative">
                    <input
                      [type]="showNewBarberPassword() ? 'text' : 'password'"
                      [(ngModel)]="newBarber.password"
                      name="nbPass"
                      required
                      minlength="6"
                      placeholder="Contraseña *"
                      class="input-dark text-sm pr-10"
                    />
                    <button
                      type="button"
                      (click)="showNewBarberPassword.set(!showNewBarberPassword())"
                      class="absolute inset-y-0 right-0 px-3 flex items-center text-zinc-400 hover:text-gold-light transition"
                      [attr.aria-label]="showNewBarberPassword() ? 'Ocultar contraseña' : 'Ver contraseña'"
                    >
                      @if (showNewBarberPassword()) {
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M3 3l18 18M10.58 10.58a2 2 0 102.83 2.83M9.88 5.09A9.77 9.77 0 0112 4.88c5.05 0 9.27 3.11 10.5 7.12a10.52 10.52 0 01-4.13 5.27M6.53 6.53A10.48 10.48 0 001.5 12c1.23 4.01 5.45 7.12 10.5 7.12 1.56 0 3.04-.31 4.38-.88" />
                        </svg>
                      } @else {
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" d="M2.25 12s3.75-7.125 9.75-7.125S21.75 12 21.75 12s-3.75 7.125-9.75 7.125S2.25 12 2.25 12z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      }
                    </button>
                  </div>
                  <input type="text" [(ngModel)]="newBarber.specialty" name="nbSpec" placeholder="Especialidad" class="input-dark text-sm" />
                  <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="newBarber.whatsapp" name="nbWa" placeholder="WhatsApp (solo + y números)" class="input-dark text-sm" />
                </div>

                <!-- New Barber QR & Pago Móvil -->
                <div class="p-3.5 rounded-xl bg-obsidian border border-gold/30 space-y-2.5">
                  <div class="text-xs uppercase tracking-wider text-gold-light font-semibold">
                    QR y Datos de Pago Móvil (Opcional)
                  </div>
                  <div class="flex flex-wrap items-center gap-3">
                    @if (newBarber.paymentQrUrl) {
                      <div class="bg-white p-1.5 rounded-lg border border-gold/40">
                        <img [src]="newBarber.paymentQrUrl" alt="QR" class="w-16 h-16 object-contain" />
                      </div>
                    }
                    <label class="btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                      <span>{{ uploadingPhoto() ? 'Subiendo...' : '📱 Subir imagen QR' }}</span>
                      <input
                        type="file"
                        accept="image/*"
                        class="hidden"
                        [disabled]="uploadingPhoto()"
                        (change)="onUploadQr($event, 'new')"
                      />
                    </label>
                    <input
                      type="url"
                      [(ngModel)]="newBarber.paymentQrUrl"
                      name="nbQrUrl"
                      placeholder="o pega URL del QR..."
                      class="input-dark text-xs flex-1 min-w-[180px] py-1.5"
                    />
                  </div>
                  <textarea
                    [(ngModel)]="newBarber.paymentInstructions"
                    name="nbPayInfo"
                    rows="2"
                    placeholder="Datos de Pago Móvil (ej. Banco Mercantil 0105 • 0412-1234567 • V-18.123.456)"
                    class="input-dark text-xs"
                  ></textarea>
                </div>
                <div class="flex gap-2">
                  <button type="submit" [disabled]="uploadingPhoto()" class="btn-gold text-sm">Crear Barbero</button>
                  <button type="button" (click)="showNewBarberForm.set(false)" class="btn-outline text-sm">Cancelar</button>
                </div>
              </form>
            }
          }

          @if (editingBarber(); as b) {
            <div class="card-dark p-6 space-y-5">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h3 class="font-display text-2xl font-bold text-white">Perfil del Barbero</h3>
                <select
                  [ngModel]="b.id"
                  (ngModelChange)="selectBarberForEdit($event)"
                  class="input-dark w-full sm:w-60 text-sm"
                >
                  @for (item of manageableBarbers(); track item.id) {
                    <option [value]="item.id">{{ item.displayName }}</option>
                  }
                </select>
              </div>

              <div class="grid sm:grid-cols-2 gap-4">
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Nombre público</label>
                  <input type="text" [(ngModel)]="b.displayName" class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Apodo</label>
                  <input type="text" [(ngModel)]="b.nickname" class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Especialidad</label>
                  <input type="text" [(ngModel)]="b.specialty" class="input-dark text-sm" />
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Años de experiencia</label>
                  <input type="number" [(ngModel)]="b.yearsExperience" class="input-dark text-sm" />
                </div>
                <div class="sm:col-span-2 flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded-xl bg-obsidian border border-zinc-800">
                  <img
                    [src]="b.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80'"
                    [alt]="b.displayName"
                    class="w-20 h-20 rounded-2xl object-cover border-2 border-gold/40 shrink-0"
                  />
                  <div class="flex-1 space-y-2">
                    <label class="block text-xs text-zinc-400">Foto de Perfil del Barbero</label>
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="btn-gold text-xs py-2 px-3.5 cursor-pointer inline-flex items-center gap-1.5">
                        <span>{{ uploadingPhoto() ? 'Subiendo...' : '📷 Subir foto desde equipo' }}</span>
                        <input
                          type="file"
                          accept="image/*"
                          class="hidden"
                          [disabled]="uploadingPhoto()"
                          (change)="onUploadAvatar($event, 'edit')"
                        />
                      </label>
                      <input
                        type="url"
                        [(ngModel)]="b.avatarUrl"
                        placeholder="o pega una URL de foto..."
                        class="input-dark text-xs flex-1 min-w-[200px]"
                      />
                    </div>
                  </div>
                </div>
                <div>
                  <label class="block text-xs text-zinc-400 mb-1">Instagram / WhatsApp</label>
                  <div class="grid grid-cols-2 gap-2">
                    <input type="text" [(ngModel)]="b.instagram" placeholder="@usuario" class="input-dark text-sm" />
                    <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="b.whatsapp" placeholder="+58412..." class="input-dark text-sm" />
                  </div>
                </div>
                <div class="sm:col-span-2">
                  <label class="block text-xs text-zinc-400 mb-1">Biografía</label>
                  <textarea [(ngModel)]="b.bio" rows="2" class="input-dark text-sm"></textarea>
                </div>

                <!-- Barber Payment QR & Instructions -->
                <div class="sm:col-span-2 p-4 rounded-xl bg-obsidian border border-gold/30 space-y-3">
                  <div class="text-xs uppercase tracking-wider text-gold-light font-semibold">
                    QR y Datos para Pago Adelantado
                  </div>
                  <div class="flex flex-col sm:flex-row sm:items-start gap-4">
                    @if (b.paymentQrUrl) {
                      <div class="bg-white p-2 rounded-xl border border-gold/40 shrink-0">
                        <img [src]="b.paymentQrUrl" alt="QR de pago" class="w-28 h-28 object-contain" />
                      </div>
                    } @else {
                      <div class="w-28 h-28 rounded-xl bg-surface border border-dashed border-zinc-700 flex items-center justify-center text-[11px] text-zinc-500 text-center p-2 shrink-0">
                        Sin QR cargado
                      </div>
                    }
                    <div class="flex-1 space-y-2.5">
                      <div class="flex flex-wrap items-center gap-2">
                        <label class="btn-gold text-xs py-2 px-3.5 cursor-pointer inline-flex items-center gap-1.5">
                          <span>{{ uploadingPhoto() ? 'Subiendo...' : '📱 Subir imagen QR' }}</span>
                          <input
                            type="file"
                            accept="image/*"
                            class="hidden"
                            [disabled]="uploadingPhoto()"
                            (change)="onUploadQr($event)"
                          />
                        </label>
                        @if (b.paymentQrUrl) {
                          <button
                            type="button"
                            (click)="b.paymentQrUrl = ''"
                            class="text-xs text-rose-400 hover:underline"
                          >
                            Quitar QR
                          </button>
                        }
                      </div>
                      <input
                        type="url"
                        [(ngModel)]="b.paymentQrUrl"
                        placeholder="o pega una URL de imagen QR..."
                        class="input-dark text-xs"
                      />
                      <textarea
                        [(ngModel)]="b.paymentInstructions"
                        rows="2"
                        placeholder="Ej. Pago Móvil: Banco Mercantil (0105) • 0412-1112233 • V-18.123.456 / Zelle: correo@ejemplo.com"
                        class="input-dark text-xs"
                      ></textarea>
                    </div>
                  </div>
                </div>
              </div>

              <button (click)="saveBarberProfile()" [disabled]="saving()" class="btn-gold text-sm">
                Guardar Perfil
              </button>

              <!-- Gallery -->
              <div class="pt-5 border-t border-zinc-800 space-y-4">
                <h4 class="font-semibold text-gold-light text-sm uppercase tracking-wider">Galería de Cortes</h4>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="btn-outline text-xs py-2.5 px-3.5 cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                    <span>{{ uploadingPhoto() ? 'Subiendo...' : '📷 Subir foto' }}</span>
                    <input
                      type="file"
                      accept="image/*"
                      class="hidden"
                      [disabled]="uploadingPhoto()"
                      (change)="onUploadGallery($event)"
                    />
                  </label>
                  <input type="url" [(ngModel)]="newGalleryUrl" placeholder="o pega URL de imagen del corte" class="input-dark text-sm flex-1 min-w-[200px]" />
                  <input type="text" [(ngModel)]="newGalleryCaption" placeholder="Descripción (ej. Skin Fade)" class="input-dark text-sm flex-1 min-w-[180px]" />
                  <button type="button" (click)="addGalleryPhoto()" [disabled]="!newGalleryUrl.trim()" class="btn-gold text-sm shrink-0">
                    + Añadir Foto
                  </button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  @for (img of b.galleryImages; track img.id) {
                    <div class="relative rounded-xl overflow-hidden border border-zinc-800 aspect-square group">
                      <img [src]="img.imageUrl" class="w-full h-full object-cover" />
                      <button
                        (click)="deleteGalleryPhoto(img.id)"
                        class="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 text-rose-400 hover:bg-rose-600 hover:text-white text-xs font-bold transition"
                      >
                        ×
                      </button>
                      @if (img.caption) {
                        <div class="absolute inset-x-0 bottom-0 bg-black/75 px-2 py-1 text-[11px] truncate">
                          {{ img.caption }}
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </div>
          }
        </div>
      }

      <!-- ==================== TAB 4: SERVICES ==================== -->
      @if (activeTab() === 'services' && auth.isAdmin()) {
        <div class="space-y-6 animate-step-in">
          <form (ngSubmit)="createService()" class="card-dark p-5 space-y-4" novalidate>
            <h3 class="font-semibold text-gold-light">Agregar Servicio</h3>
            <div class="grid sm:grid-cols-4 gap-3">
              <input type="text" [(ngModel)]="newService.name" name="sName" required placeholder="Nombre * (ej. Corte)" class="input-dark text-sm" />
              <input type="number" [(ngModel)]="newService.durationMinutes" name="sDur" required min="5" placeholder="Minutos *" class="input-dark text-sm" />
              <input type="number" step="0.5" [(ngModel)]="newService.priceUsd" name="sPrice" required min="0.5" placeholder="Precio USD ($) *" class="input-dark text-sm" />
              <button type="submit" class="btn-gold text-sm">+ Guardar Servicio</button>
            </div>
            <input type="text" [(ngModel)]="newService.description" name="sDesc" required placeholder="Descripción del servicio *" class="input-dark text-sm" />
          </form>

          <div class="grid sm:grid-cols-2 gap-4">
            @for (s of services(); track s.id) {
              @if (editingService()?.id === s.id && editingService(); as es) {
                <form (ngSubmit)="saveServiceEdit()" class="card-dark p-5 border-gold/50 space-y-3">
                  <div class="flex items-center justify-between">
                    <span class="text-xs uppercase tracking-wider text-gold-light font-semibold">Editando Servicio</span>
                    <label class="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                      <input type="checkbox" [(ngModel)]="es.isActive" name="esActive" class="accent-gold" />
                      Activo
                    </label>
                  </div>
                  <input
                    type="text"
                    [(ngModel)]="es.name"
                    name="esName"
                    required
                    placeholder="Nombre del servicio"
                    class="input-dark text-sm"
                  />
                  <input
                    type="text"
                    [(ngModel)]="es.description"
                    name="esDesc"
                    placeholder="Descripción"
                    class="input-dark text-sm"
                  />
                  <div class="grid grid-cols-2 gap-3">
                    <div>
                      <label class="block text-[11px] text-zinc-400 mb-1">Duración (min)</label>
                      <input
                        type="number"
                        min="5"
                        max="240"
                        [(ngModel)]="es.durationMinutes"
                        name="esDur"
                        required
                        class="input-dark text-sm"
                      />
                    </div>
                    <div>
                      <label class="block text-[11px] text-zinc-400 mb-1">Precio USD ($)</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        [(ngModel)]="es.priceUsd"
                        name="esPrice"
                        required
                        class="input-dark text-sm"
                      />
                    </div>
                  </div>
                  @if (settingsStore.settings().showBsCurrency) {
                    <div class="text-xs text-zinc-400">
                      Equivalente BCV:
                      <strong class="text-gold-light">
                        {{ settingsStore.formatBs(settingsStore.calcBs(es.priceUsd || 0)) }}
                      </strong>
                    </div>
                  }
                  <div class="flex gap-2 pt-1">
                    <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-2 flex-1">
                      {{ saving() ? 'Guardando...' : 'Guardar Cambios' }}
                    </button>
                    <button type="button" (click)="cancelEditService()" class="btn-outline text-xs py-2">
                      Cancelar
                    </button>
                  </div>
                </form>
              } @else {
                <div class="card-dark p-5 flex items-center justify-between gap-4" [class.opacity-60]="!s.isActive">
                  <div>
                    <div class="flex items-center gap-2">
                      <span class="font-semibold text-white">{{ s.name }}</span>
                      @if (!s.isActive) {
                        <span class="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 border border-zinc-700">Inactivo</span>
                      }
                    </div>
                    <div class="text-xs text-zinc-400 mt-0.5">{{ s.description }}</div>
                    <div class="text-xs text-zinc-500 mt-1.5">
                      Duración: {{ s.durationMinutes }} min •
                      <span class="text-gold font-semibold">{{ settingsStore.formatUsd(s.priceUsd) }}</span>
                      @if (settingsStore.settings().showBsCurrency) {
                        <span> ({{ settingsStore.formatBs(settingsStore.calcBs(s.priceUsd)) }})</span>
                      }
                    </div>
                  </div>
                  <div class="flex flex-col sm:flex-row gap-1.5 shrink-0">
                    <button
                      type="button"
                      (click)="startEditService(s)"
                      class="px-3 py-1.5 rounded-lg bg-gold/15 border border-gold/40 text-gold-light hover:bg-gold/25 text-xs font-medium"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      (click)="deleteService(s)"
                      class="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 text-xs"
                    >
                      Eliminar
                    </button>
                  </div>
                </div>
              }
            }
          </div>

          <!-- Admin-managed Payment Methods for Memberships -->
          @if (auth.isAdmin()) {
            <div class="card-dark p-5 space-y-5 border-gold/30">
              <div>
                <h3 class="font-display text-xl font-bold text-white">Métodos y Datos de Pago para Membresías</h3>
                <p class="text-xs text-zinc-400 mt-0.5">
                  Estos datos y códigos QR se muestran automáticamente al cliente según el método de pago que elija al solicitar su membresía.
                </p>
              </div>

              <!-- Add New Payment Method -->
              <form (ngSubmit)="createPaymentMethod()" novalidate class="p-4 rounded-xl bg-obsidian border border-zinc-800 space-y-3">
                <div class="text-xs uppercase tracking-wider text-gold-light font-semibold">Agregar Método de Pago</div>
                <div class="grid sm:grid-cols-3 gap-3">
                  <input type="text" [(ngModel)]="newPaymentMethod.name" name="pmName" required placeholder="Nombre * (ej. Pago Móvil, Binance)" class="input-dark text-xs" />
                  <select [(ngModel)]="newPaymentMethod.currency" name="pmCurr" class="input-dark text-xs">
                    <option value="BS">Bolívares (Bs.)</option>
                    <option value="USD">Dólares (USD $)</option>
                    <option value="BOTH">Ambas ($ y Bs.)</option>
                  </select>
                  <label class="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer px-2">
                    <input type="checkbox" [(ngModel)]="newPaymentMethod.requiresReference" name="pmReqRef" class="accent-gold" />
                    Exigir número de referencia
                  </label>
                </div>
                <textarea [(ngModel)]="newPaymentMethod.details" name="pmDet" rows="2" required placeholder="Datos de pago * (Banco, teléfono, cédula, correo Zelle, ID Binance, etc.)" class="input-dark text-xs"></textarea>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                    <span>{{ uploadingPhoto() ? 'Subiendo...' : '📱 Subir QR (opcional)' }}</span>
                    <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'new')" />
                  </label>
                  <input type="url" [(ngModel)]="newPaymentMethod.qrUrl" name="pmQr" placeholder="o pega URL del QR..." class="input-dark text-xs flex-1 min-w-[180px] py-1.5" />
                  <button type="submit" class="btn-gold text-xs py-2 px-4">+ Agregar Método</button>
                </div>
              </form>

              <!-- Payment Methods List -->
              <div class="grid sm:grid-cols-2 gap-3">
                @for (pm of paymentMethods(); track pm.id) {
                  @if (editingPaymentMethod()?.id === pm.id && editingPaymentMethod(); as epm) {
                    <form (ngSubmit)="savePaymentMethodEdit()" novalidate class="p-4 rounded-xl bg-obsidian border border-gold/50 space-y-2.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="text-gold-light font-semibold uppercase">Editando Método</span>
                        <label class="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.isActive" name="epmAct" class="accent-gold" />
                          Activo
                        </label>
                      </div>
                      <input type="text" [(ngModel)]="epm.name" name="epmName" required class="input-dark text-xs" />
                      <div class="grid grid-cols-2 gap-2">
                        <select [(ngModel)]="epm.currency" name="epmCurr" class="input-dark text-xs">
                          <option value="BS">Bs.</option>
                          <option value="USD">USD ($)</option>
                          <option value="BOTH">Ambas</option>
                        </select>
                        <label class="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.requiresReference" name="epmRef" class="accent-gold" />
                          Exigir ref.
                        </label>
                      </div>
                      <textarea [(ngModel)]="epm.details" name="epmDet" rows="2" required class="input-dark text-xs"></textarea>
                      <div class="flex flex-wrap items-center gap-2">
                        <label class="btn-outline text-[11px] py-1 px-2.5 cursor-pointer">
                          <span>📱 Subir QR</span>
                          <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'edit')" />
                        </label>
                        <input type="url" [(ngModel)]="epm.qrUrl" name="epmQr" placeholder="URL QR" class="input-dark text-xs flex-1 py-1" />
                      </div>
                      <div class="flex gap-2">
                        <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-1.5 flex-1">Guardar</button>
                        <button type="button" (click)="editingPaymentMethod.set(null)" class="btn-outline text-xs py-1.5">Cancelar</button>
                      </div>
                    </form>
                  } @else {
                    <div class="p-4 rounded-xl bg-obsidian border border-zinc-800 flex flex-col justify-between gap-3" [class.opacity-60]="!pm.isActive">
                      <div class="flex items-start gap-3">
                        @if (pm.qrUrl) {
                          <img [src]="pm.qrUrl" alt="QR" class="w-12 h-12 rounded-lg bg-white p-1 object-contain shrink-0" />
                        }
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="font-semibold text-white text-sm">{{ pm.name }}</span>
                            <span class="text-[10px] px-2 py-0.5 rounded bg-surface border border-zinc-700 text-gold-light">{{ pm.currency }}</span>
                            @if (!pm.isActive) {
                              <span class="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">Inactivo</span>
                            }
                          </div>
                          <div class="text-xs text-zinc-400 whitespace-pre-line mt-1">{{ pm.details }}</div>
                        </div>
                      </div>
                      <div class="flex gap-2 pt-2 border-t border-zinc-800/80">
                        <button type="button" (click)="startEditPaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-gold/15 border border-gold/40 text-gold-light text-xs">
                          Editar
                        </button>
                        <button type="button" (click)="deletePaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- ==================== TAB 5: MEMBERSHIPS ==================== -->
      @if (activeTab() === 'memberships') {
        <div class="space-y-6 animate-step-in">
          @if (auth.isAdmin()) {
            <!-- Create Membership Plan -->
            <form (ngSubmit)="createMembershipPlan()" novalidate class="card-dark p-5 space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="font-semibold text-gold-light">Crear Nueva Membresía</h3>
                <label class="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="newPlan.isFeatured" name="npFeat" class="accent-gold" />
                  Destacar como "Más popular"
                </label>
              </div>
              <div class="grid sm:grid-cols-4 gap-3">
                <input type="text" [(ngModel)]="newPlan.name" name="npName" required placeholder="Nombre * (ej. Club VIP)" class="input-dark text-sm" />
                <input type="number" step="0.5" min="0.5" [(ngModel)]="newPlan.priceUsd" name="npPrice" required placeholder="Precio USD ($) *" class="input-dark text-sm" />
                <input type="number" min="1" [(ngModel)]="newPlan.durationDays" name="npDays" required placeholder="Días vigencia *" class="input-dark text-sm" />
                <input type="number" min="1" [(ngModel)]="newPlan.cutsIncluded" name="npCuts" placeholder="Cortes (vacío = ilimitado)" class="input-dark text-sm" />
              </div>
              <input type="text" [(ngModel)]="newPlan.description" name="npDesc" required placeholder="Descripción corta de la membresía *" class="input-dark text-sm" />
              <textarea [(ngModel)]="newPlan.benefits" name="npBen" rows="2" placeholder="Beneficios (uno por línea, ej. Bebida gratis, prioridad en agenda...)" class="input-dark text-sm"></textarea>
              <button type="submit" class="btn-gold text-sm">+ Guardar Membresía</button>
            </form>

            <!-- Plans List & Edit -->
            <div class="grid sm:grid-cols-2 gap-4">
              @for (p of membershipPlans(); track p.id) {
                @if (editingPlan()?.id === p.id && editingPlan(); as ep) {
                  <form (ngSubmit)="savePlanEdit()" novalidate class="card-dark p-5 border-gold/50 space-y-3">
                    <div class="flex items-center justify-between">
                      <span class="text-xs uppercase tracking-wider text-gold-light font-semibold">Editando Membresía</span>
                      <div class="flex items-center gap-3 text-xs text-zinc-300">
                        <label class="flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="ep.isFeatured" name="epFeat" class="accent-gold" />
                          Destacada
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="ep.isActive" name="epAct" class="accent-gold" />
                          Activa
                        </label>
                      </div>
                    </div>
                    <input type="text" [(ngModel)]="ep.name" name="epName" required placeholder="Nombre *" class="input-dark text-sm" />
                    <input type="text" [(ngModel)]="ep.description" name="epDesc" required placeholder="Descripción *" class="input-dark text-sm" />
                    <div class="grid grid-cols-3 gap-2">
                      <div>
                        <label class="block text-[11px] text-zinc-400 mb-1">Precio USD</label>
                        <input type="number" step="0.5" min="0.5" [(ngModel)]="ep.priceUsd" name="epPrice" required class="input-dark text-xs" />
                      </div>
                      <div>
                        <label class="block text-[11px] text-zinc-400 mb-1">Días</label>
                        <input type="number" min="1" [(ngModel)]="ep.durationDays" name="epDays" required class="input-dark text-xs" />
                      </div>
                      <div>
                        <label class="block text-[11px] text-zinc-400 mb-1">Cortes (vacío=∞)</label>
                        <input type="number" min="1" [(ngModel)]="ep.cutsIncluded" name="epCuts" class="input-dark text-xs" />
                      </div>
                    </div>
                    <textarea [(ngModel)]="ep.benefits" name="epBen" rows="2" placeholder="Beneficios (uno por línea)" class="input-dark text-xs"></textarea>
                    @if (settingsStore.settings().showBsCurrency) {
                      <div class="text-xs text-zinc-400">
                        Equivalente BCV: <strong class="text-gold-light">{{ settingsStore.formatBs(settingsStore.calcBs(ep.priceUsd || 0)) }}</strong>
                      </div>
                    }
                    <div class="flex gap-2">
                      <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-2 flex-1">Guardar Cambios</button>
                      <button type="button" (click)="editingPlan.set(null)" class="btn-outline text-xs py-2">Cancelar</button>
                    </div>
                  </form>
                } @else {
                  <div class="card-dark p-5 flex flex-col justify-between gap-4" [class.opacity-60]="!p.isActive">
                    <div>
                      <div class="flex items-center justify-between gap-2">
                        <span class="font-display text-lg font-bold text-white">{{ p.name }}</span>
                        <div class="flex gap-1.5">
                          @if (p.isFeatured) {
                            <span class="text-[10px] px-2 py-0.5 rounded bg-gold/20 text-gold-light border border-gold/40">★ Popular</span>
                          }
                          @if (!p.isActive) {
                            <span class="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">Inactiva</span>
                          }
                        </div>
                      </div>
                      <p class="text-xs text-zinc-400 mt-1">{{ p.description }}</p>
                      <div class="text-xs text-zinc-400 mt-2">
                        <strong class="text-gold text-sm">{{ settingsStore.formatUsd(p.priceUsd) }}</strong>
                        @if (settingsStore.settings().showBsCurrency) {
                          <span> ({{ settingsStore.formatBs(settingsStore.calcBs(p.priceUsd)) }})</span>
                        }
                        • {{ p.durationDays }} días •
                        <span class="text-zinc-200">{{ p.cutsIncluded ? p.cutsIncluded + ' cortes' : 'Ilimitada' }}</span>
                      </div>
                    </div>
                    <div class="flex gap-2 pt-2 border-t border-zinc-800/80">
                      <button type="button" (click)="startEditPlan(p)" class="px-3 py-1.5 rounded-lg bg-gold/15 border border-gold/40 text-gold-light hover:bg-gold/25 text-xs font-medium">
                        Editar
                      </button>
                      <button type="button" (click)="deletePlan(p)" class="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 hover:bg-rose-500/20 text-xs">
                        Eliminar
                      </button>
                    </div>
                  </div>
                }
              }
            </div>
          }

          <!-- Client Subscriptions List -->
          <div class="card-dark overflow-hidden">
            <div class="p-4 border-b border-zinc-800 flex items-center justify-between">
              <h3 class="font-semibold text-white">Clientes con Membresía ({{ subscriptions().length }})</h3>
            </div>
            @if (subscriptions().length === 0) {
              <div class="p-8 text-center text-sm text-zinc-500">
                Aún no hay solicitudes de membresía registradas.
              </div>
            } @else {
              <div class="divide-y divide-zinc-800/80">
                @for (sub of subscriptions(); track sub.id) {
                  <div class="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                      <div class="flex flex-wrap items-center gap-2">
                        <span class="font-semibold text-white">{{ sub.clientName }}</span>
                        <span class="text-xs text-zinc-400">({{ sub.clientPhone }})</span>
                        <span class="text-[11px] px-2.5 py-0.5 rounded-full font-medium" [class]="membershipBadge(sub.status)">
                          {{ membershipLabel(sub.status) }}
                        </span>
                      </div>
                      <div class="text-xs text-zinc-400 mt-1">
                        Plan: <strong class="text-gold-light">{{ sub.plan?.name }}</strong> •
                        {{ sub.cutsTotal ? 'Cortes usados: ' + sub.cutsUsed + ' / ' + sub.cutsTotal : 'Cortes usados: ' + sub.cutsUsed + ' (Ilimitada)' }}
                        @if (sub.paymentReference) {
                          <span> • Ref: <strong class="text-zinc-200">{{ sub.paymentReference }}</strong></span>
                        }
                        @if (sub.paymentProofUrl) {
                          <span> • <a [href]="sub.paymentProofUrl" target="_blank" class="text-gold-light underline">Ver comprobante</a></span>
                        }
                        @if (sub.expiresAt) {
                          <span> • Vence: {{ sub.expiresAt | date: 'dd/MM/yyyy' }}</span>
                        }
                      </div>
                    </div>
                    <div class="flex flex-wrap gap-2 shrink-0">
                      @if (sub.status === 'PENDING') {
                        <button
                          (click)="updateSubStatus(sub, 'ACTIVE')"
                          class="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold"
                        >
                          ✓ Activar Membresía
                        </button>
                      }
                      @if (sub.status === 'ACTIVE') {
                        <button
                          (click)="incrementSubCut(sub)"
                          class="px-3 py-1.5 rounded-lg bg-gold/15 border border-gold/40 text-gold-light hover:bg-gold/25 text-xs font-medium"
                        >
                          +1 Corte usado
                        </button>
                      }
                      @if (sub.status !== 'CANCELLED') {
                        <button
                          (click)="updateSubStatus(sub, 'CANCELLED')"
                          class="px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-300 hover:bg-rose-500/25 text-xs"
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

          <!-- Admin-managed Payment Methods for Memberships -->
          @if (auth.isAdmin()) {
            <div class="card-dark p-5 space-y-5 border-gold/30">
              <div>
                <h3 class="font-display text-xl font-bold text-white">Métodos y Datos de Pago para Membresías</h3>
                <p class="text-xs text-zinc-400 mt-0.5">
                  Estos datos y códigos QR se muestran automáticamente al cliente según el método de pago que elija al solicitar su membresía.
                </p>
              </div>

              <!-- Add New Payment Method -->
              <form (ngSubmit)="createPaymentMethod()" novalidate class="p-4 rounded-xl bg-obsidian border border-zinc-800 space-y-3">
                <div class="text-xs uppercase tracking-wider text-gold-light font-semibold">Agregar Método de Pago</div>
                <div class="grid sm:grid-cols-3 gap-3">
                  <input type="text" [(ngModel)]="newPaymentMethod.name" name="pmName" required placeholder="Nombre * (ej. Pago Móvil, Binance)" class="input-dark text-xs" />
                  <select [(ngModel)]="newPaymentMethod.currency" name="pmCurr" class="input-dark text-xs">
                    <option value="BS">Bolívares (Bs.)</option>
                    <option value="USD">Dólares (USD $)</option>
                    <option value="BOTH">Ambas ($ y Bs.)</option>
                  </select>
                  <label class="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer px-2">
                    <input type="checkbox" [(ngModel)]="newPaymentMethod.requiresReference" name="pmReqRef" class="accent-gold" />
                    Exigir número de referencia
                  </label>
                </div>
                <textarea [(ngModel)]="newPaymentMethod.details" name="pmDet" rows="2" required placeholder="Datos de pago * (Banco, teléfono, cédula, correo Zelle, ID Binance, etc.)" class="input-dark text-xs"></textarea>
                <div class="flex flex-wrap items-center gap-2">
                  <label class="btn-outline text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                    <span>{{ uploadingPhoto() ? 'Subiendo...' : '📱 Subir QR (opcional)' }}</span>
                    <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'new')" />
                  </label>
                  <input type="url" [(ngModel)]="newPaymentMethod.qrUrl" name="pmQr" placeholder="o pega URL del QR..." class="input-dark text-xs flex-1 min-w-[180px] py-1.5" />
                  <button type="submit" class="btn-gold text-xs py-2 px-4">+ Agregar Método</button>
                </div>
              </form>

              <!-- Payment Methods List -->
              <div class="grid sm:grid-cols-2 gap-3">
                @for (pm of paymentMethods(); track pm.id) {
                  @if (editingPaymentMethod()?.id === pm.id && editingPaymentMethod(); as epm) {
                    <form (ngSubmit)="savePaymentMethodEdit()" novalidate class="p-4 rounded-xl bg-obsidian border border-gold/50 space-y-2.5">
                      <div class="flex items-center justify-between text-xs">
                        <span class="text-gold-light font-semibold uppercase">Editando Método</span>
                        <label class="flex items-center gap-1.5 text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.isActive" name="epmAct" class="accent-gold" />
                          Activo
                        </label>
                      </div>
                      <input type="text" [(ngModel)]="epm.name" name="epmName" required class="input-dark text-xs" />
                      <div class="grid grid-cols-2 gap-2">
                        <select [(ngModel)]="epm.currency" name="epmCurr" class="input-dark text-xs">
                          <option value="BS">Bs.</option>
                          <option value="USD">USD ($)</option>
                          <option value="BOTH">Ambas</option>
                        </select>
                        <label class="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                          <input type="checkbox" [(ngModel)]="epm.requiresReference" name="epmRef" class="accent-gold" />
                          Exigir ref.
                        </label>
                      </div>
                      <textarea [(ngModel)]="epm.details" name="epmDet" rows="2" required class="input-dark text-xs"></textarea>
                      <div class="flex flex-wrap items-center gap-2">
                        <label class="btn-outline text-[11px] py-1 px-2.5 cursor-pointer">
                          <span>📱 Subir QR</span>
                          <input type="file" accept="image/*" class="hidden" [disabled]="uploadingPhoto()" (change)="onUploadPaymentMethodQr($event, 'edit')" />
                        </label>
                        <input type="url" [(ngModel)]="epm.qrUrl" name="epmQr" placeholder="URL QR" class="input-dark text-xs flex-1 py-1" />
                      </div>
                      <div class="flex gap-2">
                        <button type="submit" [disabled]="saving()" class="btn-gold text-xs py-1.5 flex-1">Guardar</button>
                        <button type="button" (click)="editingPaymentMethod.set(null)" class="btn-outline text-xs py-1.5">Cancelar</button>
                      </div>
                    </form>
                  } @else {
                    <div class="p-4 rounded-xl bg-obsidian border border-zinc-800 flex flex-col justify-between gap-3" [class.opacity-60]="!pm.isActive">
                      <div class="flex items-start gap-3">
                        @if (pm.qrUrl) {
                          <img [src]="pm.qrUrl" alt="QR" class="w-12 h-12 rounded-lg bg-white p-1 object-contain shrink-0" />
                        }
                        <div class="flex-1 min-w-0">
                          <div class="flex items-center gap-2">
                            <span class="font-semibold text-white text-sm">{{ pm.name }}</span>
                            <span class="text-[10px] px-2 py-0.5 rounded bg-surface border border-zinc-700 text-gold-light">{{ pm.currency }}</span>
                            @if (!pm.isActive) {
                              <span class="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-400">Inactivo</span>
                            }
                          </div>
                          <div class="text-xs text-zinc-400 whitespace-pre-line mt-1">{{ pm.details }}</div>
                        </div>
                      </div>
                      <div class="flex gap-2 pt-2 border-t border-zinc-800/80">
                        <button type="button" (click)="startEditPaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-gold/15 border border-gold/40 text-gold-light text-xs">
                          Editar
                        </button>
                        <button type="button" (click)="deletePaymentMethod(pm)" class="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                          Eliminar
                        </button>
                      </div>
                    </div>
                  }
                }
              </div>
            </div>
          }
        </div>
      }

      <!-- ==================== TAB 6: ANALYTICS ==================== -->
      @if (activeTab() === 'analytics' && analytics(); as an) {
        <div class="space-y-6 animate-step-in">
          <div class="grid sm:grid-cols-3 gap-4">
            <div class="card-dark p-5">
              <div class="text-xs text-zinc-400 uppercase">Hoy</div>
              <div class="text-3xl font-bold text-white mt-1">{{ an.today.total }} citas</div>
              <div class="text-sm font-semibold text-gold mt-2">
                {{ settingsStore.formatUsd(an.today.revenueUsd) }}
                @if (settingsStore.settings().showBsCurrency) {
                  <span class="text-xs text-zinc-400 font-normal">({{ settingsStore.formatBs(an.today.revenueBs) }})</span>
                }
              </div>
            </div>
            <div class="card-dark p-5">
              <div class="text-xs text-zinc-400 uppercase">Últimos 7 días</div>
              <div class="text-3xl font-bold text-white mt-1">{{ an.week.total }} citas</div>
              <div class="text-sm font-semibold text-gold mt-2">
                {{ settingsStore.formatUsd(an.week.revenueUsd) }}
                @if (settingsStore.settings().showBsCurrency) {
                  <span class="text-xs text-zinc-400 font-normal">({{ settingsStore.formatBs(an.week.revenueBs) }})</span>
                }
              </div>
            </div>
            <div class="card-dark p-5">
              <div class="text-xs text-zinc-400 uppercase">Este Mes</div>
              <div class="text-3xl font-bold text-white mt-1">{{ an.month.total }} citas</div>
              <div class="text-sm font-semibold text-gold mt-2">
                {{ settingsStore.formatUsd(an.month.revenueUsd) }}
                @if (settingsStore.settings().showBsCurrency) {
                  <span class="text-xs text-zinc-400 font-normal">({{ settingsStore.formatBs(an.month.revenueBs) }})</span>
                }
              </div>
            </div>
          </div>

          <div class="card-dark p-5">
            <h3 class="font-semibold text-white mb-4">Rendimiento por Barbero</h3>
            <div class="grid md:grid-cols-2 gap-4">
              @for (b of an.byBarber; track b.barberId) {
                <div class="p-4 rounded-xl bg-obsidian border border-zinc-800 flex items-center gap-4">
                  <img [src]="b.avatarUrl" class="w-14 h-14 rounded-xl object-cover border border-gold/40" />
                  <div class="flex-1 text-sm">
                    <div class="font-semibold text-white">{{ b.displayName }}</div>
                    <div class="text-xs text-zinc-400 mt-1">
                      Hoy: <strong class="text-white">{{ b.todayCount }}</strong> •
                      Semana: <strong class="text-white">{{ b.weekCount }}</strong> •
                      Completadas mes: <strong class="text-emerald-400">{{ b.completedCount }}</strong>
                    </div>
                    <div class="text-xs text-gold mt-1 font-semibold">
                      Ingresos Mes: {{ settingsStore.formatUsd(b.monthRevenueUsd) }}
                      @if (settingsStore.settings().showBsCurrency) {
                        <span class="text-zinc-400 font-normal">({{ settingsStore.formatBs(b.monthRevenueBs) }})</span>
                      }
                    </div>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      }

      <!-- ==================== TAB 6: SETTINGS & BCV ==================== -->
      @if (activeTab() === 'settings' && auth.isAdmin()) {
        <div class="grid md:grid-cols-2 gap-6 animate-step-in">
          <!-- BCV Card -->
          <div class="card-dark p-6 space-y-4 border-gold/30">
            <div class="flex items-center justify-between">
              <h3 class="font-display text-xl font-bold text-white">Tasa Oficial BCV (Bs.)</h3>
              <span class="text-xs px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                bcv.org.ve
              </span>
            </div>

            <div class="p-4 rounded-xl bg-obsidian border border-zinc-800">
              <div class="text-xs text-zinc-400">Tasa activa actual</div>
              <div class="text-3xl font-bold text-gold mt-1">
                {{ settingsStore.formatBs(settingsForm.bcvRate) }}
              </div>
              <div class="text-[11px] text-zinc-500 mt-1">
                Última actualización: {{ settingsForm.bcvRateUpdatedAt | date: 'dd/MM/yyyy hh:mm a' }}
              </div>
              @if (settingsForm.bcvLastError) {
                <div class="text-[11px] text-amber-400 mt-1">
                  Aviso último scraping: {{ settingsForm.bcvLastError }}
                </div>
              }
            </div>

            <button
              type="button"
              (click)="syncBcvNow()"
              [disabled]="syncingBcv()"
              class="btn-gold w-full"
            >
              {{ syncingBcv() ? 'Consultando bcv.org.ve...' : '↻ Sincronizar Tasa del BCV Ahora' }}
            </button>

            <div class="pt-3 border-t border-zinc-800 space-y-3">
              <label class="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" [(ngModel)]="settingsForm.showBsCurrency" class="accent-gold" />
                Mostrar precios en Bolívares (Bs.) en toda la app
              </label>
              <label class="flex items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" [(ngModel)]="settingsForm.bcvAutoSync" class="accent-gold" />
                Actualizar automáticamente desde bcv.org.ve cada 4 horas
              </label>
              <div>
                <label class="block text-xs text-zinc-400 mb-1">Tasa manual de emergencia (Bs. por 1 USD)</label>
                <input type="number" step="0.01" [(ngModel)]="settingsForm.bcvRate" class="input-dark text-sm" />
              </div>
            </div>
          </div>

          <!-- Shop Branding -->
          <div class="card-dark p-6 space-y-4">
            <h3 class="font-display text-xl font-bold text-white">Datos de la Barbería</h3>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Nombre de la Barbería *</label>
              <input type="text" [(ngModel)]="settingsForm.shopName" required class="input-dark text-sm" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Eslogan *</label>
              <input type="text" [(ngModel)]="settingsForm.tagline" required class="input-dark text-sm" />
            </div>
            <div>
              <label class="block text-xs text-zinc-400 mb-1">Dirección *</label>
              <input type="text" [(ngModel)]="settingsForm.address" required class="input-dark text-sm" />
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="block text-xs text-zinc-400 mb-1">WhatsApp Principal * (solo + y números)</label>
                <input type="tel" inputmode="tel" appPhoneOnly [(ngModel)]="settingsForm.whatsappNumber" required class="input-dark text-sm" />
              </div>
              <div>
                <label class="block text-xs text-zinc-400 mb-1">Bloqueo temporal (min) *</label>
                <input type="number" min="1" max="30" [(ngModel)]="settingsForm.lockDurationMinutes" required class="input-dark text-sm" />
              </div>
            </div>

            <button (click)="saveSettings()" [disabled]="saving()" class="btn-gold w-full">
              {{ saving() ? 'Guardando...' : 'Guardar Configuración' }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private socket = inject(SocketService);
  private toastService = inject(ToastService);
  private confirmModal = inject(ConfirmService);
  auth = inject(AuthService);
  settingsStore = inject(SettingsStore);

  readonly dayNames = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  readonly todayStr = this.formatDateInput(new Date());

  activeTab = signal<AdminTab>('agenda');
  toast = signal('');
  saving = signal(false);
  syncingBcv = signal(false);
  uploadingPhoto = signal(false);

  barbers = signal<Barber[]>([]);
  services = signal<ServiceItem[]>([]);
  membershipPlans = signal<MembershipPlan[]>([]);
  subscriptions = signal<ClientMembership[]>([]);
  paymentMethods = signal<PaymentMethodConfig[]>([]);
  editingService = signal<ServiceItem | null>(null);
  editingPlan = signal<MembershipPlan | null>(null);
  editingPaymentMethod = signal<PaymentMethodConfig | null>(null);
  payingAppointment = signal<Appointment | null>(null);
  courtesyAppointment = signal<Appointment | null>(null);
  manualPay = {
    paymentMethod: 'Pago Móvil',
    paymentCurrency: 'BS',
    paymentReference: '',
    paymentAmount: 0,
  };
  courtesyForm = {
    courtesyNote: '',
    courtesyDiscount: 0,
  };
  newPlan = {
    name: '',
    description: '',
    priceUsd: 25,
    durationDays: 30,
    cutsIncluded: null as number | null,
    benefits: '',
    isFeatured: false,
  };
  newPaymentMethod = {
    name: '',
    details: '',
    qrUrl: '',
    currency: 'BS',
    requiresReference: true,
  };
  appointments = signal<Appointment[]>([]);
  timeOffs = signal<BarberTimeOff[]>([]);
  analytics = signal<AnalyticsSummary | null>(null);

  filterBarberId = signal('');
  filterDate = signal(this.todayStr);

  showWalkInForm = signal(false);
  showBlockForm = signal(false);
  showNewBarberForm = signal(false);
  showNewBarberPassword = signal(false);

  editingBarber = signal<Barber | null>(null);
  editingSchedules = signal<BarberSchedule[]>([]);

  walkIn = {
    barberId: '',
    serviceId: '',
    startTime: '10:00',
    clientName: '',
    clientPhone: '',
    notes: '',
  };

  newTimeOff = {
    barberId: '',
    startTime: '15:00',
    endTime: '16:00',
    reason: 'Bloqueo manual',
  };

  newBarber = {
    displayName: '',
    nickname: '',
    email: '',
    password: '',
    specialty: '',
    whatsapp: '',
    avatarUrl: '',
    paymentQrUrl: '',
    paymentInstructions: '',
  };

  newGalleryUrl = '';
  newGalleryCaption = '';

  newService = {
    name: '',
    description: '',
    durationMinutes: 30,
    priceUsd: 10,
  };

  settingsForm: ShopSettings = { ...this.settingsStore.settings() };

  private socketSub?: Subscription;

  ngOnInit() {
    this.loadInitialData();
    this.socketSub = this.socket.onAppointmentsChanged().subscribe((ev) => {
      if (this.activeTab() === 'agenda') {
        this.loadAgenda();
      }
      if (ev.reason === 'appointment_created') {
        this.toastService.success(
          '¡Nueva cita agendada!',
          `Se registró una nueva reserva para el ${ev.date}.`,
          5000,
        );
      } else if (ev.reason === 'appointment_payment_reported') {
        this.toastService.info(
          'Pago adelantado reportado',
          `Un cliente registró un pago para el ${ev.date}. Revísalo en Agenda.`,
          5000,
        );
      }
    });
  }

  private notify(message: string, type: 'success' | 'info' | 'warning' | 'error' = 'success') {
    const inferred: 'success' | 'info' | 'warning' | 'error' =
      type === 'success' && /error|no se pudo/i.test(message) ? 'error' : type;
    this.toastService.show(inferred, message);
  }

  ngOnDestroy() {
    this.socketSub?.unsubscribe();
  }

  visibleTabs() {
    const base: Array<{ id: AdminTab; label: string }> = [
      { id: 'agenda', label: 'Agenda' },
      { id: 'schedules', label: 'Horarios y Capacidad' },
      { id: 'barbers', label: 'Barberos y Galería' },
      { id: 'memberships', label: 'Membresías' },
      { id: 'analytics', label: 'Métricas' },
    ];
    if (this.auth.isAdmin()) {
      base.splice(3, 0, { id: 'services', label: 'Servicios' });
      base.push({ id: 'settings', label: 'Configuración y BCV' });
    }
    return base;
  }

  manageableBarbers() {
    const user = this.auth.user();
    if (user?.role === 'BARBER' && user.barberId) {
      return this.barbers().filter((b) => b.id === user.barberId);
    }
    return this.barbers();
  }

  setTab(tab: AdminTab) {
    this.activeTab.set(tab);
    if (tab === 'agenda') this.loadAgenda();
    if (tab === 'memberships') this.loadMemberships();
    if (tab === 'analytics') this.loadAnalytics();
    if (tab === 'settings') {
      this.api.getSettings().subscribe((s) => {
        this.settingsStore.set(s);
        this.settingsForm = { ...s };
      });
    }
  }

  loadInitialData() {
    this.api.getBarbers(true).subscribe((barbers) => {
      this.barbers.set(barbers);
      const manageable = this.manageableBarbers();
      if (manageable.length > 0) {
        this.walkIn.barberId = manageable[0].id;
        this.newTimeOff.barberId = manageable[0].id;
        this.selectBarberForEdit(manageable[0].id);
      }
      this.loadAgenda();
    });

    this.api.getServices(true).subscribe((services) => {
      this.services.set(services);
      if (services.length > 0) {
        this.walkIn.serviceId = services[0].id;
      }
    });

    this.api.getSettings().subscribe((s) => {
      this.settingsStore.set(s);
      this.settingsForm = { ...s };
    });
  }

  loadAgenda() {
    this.api
      .getAdminAppointments({
        barberId: this.filterBarberId() || undefined,
        date: this.filterDate(),
      })
      .subscribe((data) => this.appointments.set(data));

    const targetBarberId =
      this.filterBarberId() || this.manageableBarbers()[0]?.id;
    if (targetBarberId) {
      this.api
        .getTimeOffs(targetBarberId, this.filterDate())
        .subscribe((tos) => this.timeOffs.set(tos));
    }
  }

  loadAnalytics() {
    this.api.getAnalyticsSummary().subscribe((an) => this.analytics.set(an));
  }

  loadMemberships() {
    this.api.getMembershipPlans(true).subscribe((p) => this.membershipPlans.set(p));
    this.api.getAllSubscriptions().subscribe((s) => this.subscriptions.set(s));
    this.api.getPaymentMethods(true).subscribe((m) => this.paymentMethods.set(m));
  }

  onUploadPaymentMethodQr(event: Event, target: 'new' | 'edit') {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingPhoto.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.uploadingPhoto.set(false);
        if (target === 'new') {
          this.newPaymentMethod.qrUrl = res.url;
        } else {
          const epm = this.editingPaymentMethod();
          if (epm) {
            epm.qrUrl = res.url;
            this.editingPaymentMethod.set({ ...epm });
          }
        }
        this.notify('Imagen QR subida correctamente.');
        input.value = '';
      },
      error: () => {
        this.uploadingPhoto.set(false);
        this.notify('Error al subir el QR.', 'error');
        input.value = '';
      },
    });
  }

  createPaymentMethod() {
    if (!this.newPaymentMethod.name.trim()) {
      this.notify('El nombre del método de pago no puede estar vacío.', 'error');
      return;
    }
    if (!this.newPaymentMethod.details.trim()) {
      this.notify('Ingresa los datos o instrucciones del método de pago.', 'error');
      return;
    }
    this.api
      .createPaymentMethod({
        name: this.newPaymentMethod.name.trim(),
        details: this.newPaymentMethod.details.trim(),
        qrUrl: this.newPaymentMethod.qrUrl.trim() || null,
        currency: this.newPaymentMethod.currency,
        requiresReference: this.newPaymentMethod.requiresReference,
      })
      .subscribe({
        next: () => {
          this.newPaymentMethod = {
            name: '',
            details: '',
            qrUrl: '',
            currency: 'BS',
            requiresReference: true,
          };
          this.loadMemberships();
          this.notify('Método de pago agregado.');
        },
        error: () => this.notify('Error al crear método de pago.', 'error'),
      });
  }

  startEditPaymentMethod(pm: PaymentMethodConfig) {
    this.editingPaymentMethod.set({ ...pm });
  }

  savePaymentMethodEdit() {
    const epm = this.editingPaymentMethod();
    if (!epm) return;
    if (!epm.name?.trim() || !epm.details?.trim()) {
      this.notify('Nombre y datos de pago no pueden estar vacíos.', 'error');
      return;
    }
    this.saving.set(true);
    this.api
      .updatePaymentMethod(epm.id, {
        name: epm.name.trim(),
        details: epm.details.trim(),
        qrUrl: epm.qrUrl?.trim() || null,
        currency: epm.currency,
        requiresReference: epm.requiresReference,
        isActive: epm.isActive,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.editingPaymentMethod.set(null);
          this.loadMemberships();
          this.notify('Método de pago actualizado.');
        },
        error: () => {
          this.saving.set(false);
          this.notify('Error al actualizar método de pago.', 'error');
        },
      });
  }

  async deletePaymentMethod(pm: PaymentMethodConfig) {
    const ok = await this.confirmModal.ask({
      title: '¿Eliminar método de pago?',
      message: `Se eliminará "${pm.name}" de las opciones disponibles para solicitar membresías.`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;
    this.api.deletePaymentMethod(pm.id).subscribe(() => {
      this.loadMemberships();
      this.notify('Método de pago eliminado.');
    });
  }

  openCourtesy(apt: Appointment) {
    this.payingAppointment.set(null);
    this.courtesyAppointment.set(apt);
    this.courtesyForm = {
      courtesyNote: apt.courtesyNote || '',
      courtesyDiscount: apt.courtesyDiscount || 0,
    };
  }

  applyCourtesyPreset(note: string, discount: number) {
    this.courtesyForm.courtesyNote = note;
    this.courtesyForm.courtesyDiscount = discount;
  }

  saveCourtesy() {
    const apt = this.courtesyAppointment();
    if (!apt) return;
    if (!this.courtesyForm.courtesyNote.trim()) {
      this.notify('Escribe el detalle de la cortesía.', 'error');
      return;
    }
    this.saving.set(true);
    this.api
      .updateAppointmentCourtesy(apt.id, {
        isCourtesy: true,
        courtesyNote: this.courtesyForm.courtesyNote.trim(),
        courtesyDiscount: Number(this.courtesyForm.courtesyDiscount) || 0,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.courtesyAppointment.set(null);
          this.notify(`Cortesía aplicada a la cita ${apt.code}.`);
          this.loadAgenda();
        },
        error: () => {
          this.saving.set(false);
          this.notify('No se pudo guardar la cortesía.', 'error');
        },
      });
  }

  async removeCourtesy(apt: Appointment) {
    const ok = await this.confirmModal.ask({
      title: '¿Quitar cortesía?',
      message: `Se eliminará la cortesía aplicada a la cita ${apt.code} de ${apt.clientName}.`,
      confirmText: 'Sí, quitar',
      cancelText: 'Cancelar',
      variant: 'warning',
    });
    if (!ok) return;
    this.api
      .updateAppointmentCourtesy(apt.id, { isCourtesy: false })
      .subscribe(() => {
        this.courtesyAppointment.set(null);
        this.notify(`Cortesía removida de la cita ${apt.code}.`);
        this.loadAgenda();
      });
  }

  createMembershipPlan() {
    if (!this.newPlan.name.trim()) {
      this.notify('El nombre de la membresía no puede estar vacío.', 'error');
      return;
    }
    if (!this.newPlan.description.trim()) {
      this.notify('La descripción de la membresía no puede estar vacía.', 'error');
      return;
    }
    if (!this.newPlan.priceUsd || Number(this.newPlan.priceUsd) <= 0) {
      this.notify('El precio en USD debe ser mayor a 0.', 'error');
      return;
    }
    if (!this.newPlan.durationDays || Number(this.newPlan.durationDays) < 1) {
      this.notify('Los días de vigencia deben ser al menos 1.', 'error');
      return;
    }
    this.api
      .createMembershipPlan({
        name: this.newPlan.name.trim(),
        description: this.newPlan.description.trim(),
        priceUsd: Number(this.newPlan.priceUsd),
        durationDays: Number(this.newPlan.durationDays),
        cutsIncluded: this.newPlan.cutsIncluded ? Number(this.newPlan.cutsIncluded) : null,
        benefits: this.newPlan.benefits.trim(),
        isFeatured: this.newPlan.isFeatured,
      })
      .subscribe({
        next: () => {
          this.newPlan = {
            name: '',
            description: '',
            priceUsd: 25,
            durationDays: 30,
            cutsIncluded: null,
            benefits: '',
            isFeatured: false,
          };
          this.loadMemberships();
          this.notify('Membresía creada correctamente.');
        },
        error: () => this.notify('Error al crear la membresía.', 'error'),
      });
  }

  startEditPlan(p: MembershipPlan) {
    this.editingPlan.set({ ...p });
  }

  savePlanEdit() {
    const ep = this.editingPlan();
    if (!ep) return;
    if (!ep.name?.trim() || !ep.description?.trim() || !ep.priceUsd || Number(ep.priceUsd) <= 0) {
      this.notify('Completa todos los campos obligatorios de la membresía.', 'error');
      return;
    }
    this.saving.set(true);
    this.api
      .updateMembershipPlan(ep.id, {
        name: ep.name.trim(),
        description: ep.description.trim(),
        priceUsd: Number(ep.priceUsd),
        durationDays: Number(ep.durationDays),
        cutsIncluded: ep.cutsIncluded ? Number(ep.cutsIncluded) : null,
        benefits: ep.benefits?.trim() || '',
        isFeatured: ep.isFeatured,
        isActive: ep.isActive,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.editingPlan.set(null);
          this.loadMemberships();
          this.notify('Membresía actualizada correctamente.');
        },
        error: () => {
          this.saving.set(false);
          this.notify('Error al actualizar la membresía.', 'error');
        },
      });
  }

  async deletePlan(p: MembershipPlan) {
    const ok = await this.confirmModal.ask({
      title: '¿Eliminar membresía?',
      message: `Se eliminará o desactivará el plan "${p.name}". Si tiene clientes suscritos se conservará el historial.`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;
    this.api.deleteMembershipPlan(p.id).subscribe(() => {
      this.loadMemberships();
      this.notify('Membresía eliminada o desactivada.');
    });
  }

  async updateSubStatus(sub: ClientMembership, status: MembershipStatus) {
    if (status === 'CANCELLED') {
      const ok = await this.confirmModal.ask({
        title: '¿Cancelar membresía del cliente?',
        message: `Se cancelará la membresía ${sub.plan?.name} de ${sub.clientName}.`,
        confirmText: 'Sí, cancelar',
        cancelText: 'Volver',
        variant: 'danger',
      });
      if (!ok) return;
    }
    this.api.updateSubscription(sub.id, { status }).subscribe(() => {
      this.loadMemberships();
      this.notify(
        status === 'ACTIVE'
          ? `Membresía de ${sub.clientName} activada.`
          : `Membresía de ${sub.clientName} cancelada.`,
      );
    });
  }

  incrementSubCut(sub: ClientMembership) {
    this.api
      .updateSubscription(sub.id, { cutsUsed: sub.cutsUsed + 1 })
      .subscribe(() => {
        this.loadMemberships();
        this.notify(`Corte registrado para ${sub.clientName} (${sub.cutsUsed + 1}).`);
      });
  }

  membershipLabel(status: string) {
    const map: Record<string, string> = {
      PENDING: 'Pendiente',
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

  selectBarberForEdit(barberId: string) {
    const found = this.barbers().find((b) => b.id === barberId);
    if (!found) return;
    this.editingBarber.set(JSON.parse(JSON.stringify(found)));
    this.editingSchedules.set(
      JSON.parse(JSON.stringify(found.schedules || [])).sort(
        (a: BarberSchedule, b: BarberSchedule) => a.dayOfWeek - b.dayOfWeek,
      ),
    );
  }

  computeDayCapacity(s: BarberSchedule): number {
    const b = this.editingBarber();
    if (!b || !s.isWorking || !s.startTime || !s.endTime) return 0;
    const toMin = (t: string) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const start = toMin(s.startTime);
    const end = toMin(s.endTime);
    if (end <= start) return 0;
    const bStart = s.breakStart && s.breakEnd ? toMin(s.breakStart) : -1;
    const bEnd = s.breakStart && s.breakEnd ? toMin(s.breakEnd) : -1;
    const dur = Math.max(5, Number(b.averageServiceMinutes) || 30);
    const step = Math.max(5, dur + (Number(b.bufferMinutes) || 0));
    let count = 0;
    let cursor = start;
    while (cursor + dur <= end) {
      const slotEnd = cursor + dur;
      if (bStart !== -1 && bEnd !== -1 && cursor < bEnd && bStart < slotEnd) {
        cursor = bEnd;
        continue;
      }
      count++;
      cursor += step;
    }
    return count;
  }

  computeWeeklyCapacity(): number {
    return this.editingSchedules().reduce(
      (sum, s) => sum + this.computeDayCapacity(s),
      0,
    );
  }

  saveScheduleAndTiming() {
    const b = this.editingBarber();
    if (!b) return;
    this.saving.set(true);
    this.api
      .updateBarber(b.id, {
        averageServiceMinutes: Number(b.averageServiceMinutes),
        bufferMinutes: Number(b.bufferMinutes),
        useFixedDuration: b.useFixedDuration,
      })
      .subscribe({
        next: () => {
          this.api
            .updateBarberSchedules(b.id, this.editingSchedules())
            .subscribe({
              next: (updated) => {
                this.saving.set(false);
                this.notify('Horarios y promedio guardados correctamente.');
                this.replaceBarberInList(updated);
              },
              error: () => {
                this.saving.set(false);
                this.notify('Error al guardar horarios.');
              },
            });
        },
        error: () => {
          this.saving.set(false);
          this.notify('Error al actualizar tiempos promedio.');
        },
      });
  }

  saveBarberProfile() {
    const b = this.editingBarber();
    if (!b) return;
    this.saving.set(true);
    this.api
      .updateBarber(b.id, {
        displayName: b.displayName,
        nickname: b.nickname,
        bio: b.bio,
        specialty: b.specialty,
        yearsExperience: Number(b.yearsExperience),
        avatarUrl: b.avatarUrl,
        instagram: b.instagram,
        whatsapp: b.whatsapp,
        paymentQrUrl: b.paymentQrUrl,
        paymentInstructions: b.paymentInstructions,
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.notify('Perfil del barbero actualizado.');
          this.replaceBarberInList(updated);
        },
        error: () => {
          this.saving.set(false);
          this.notify('No se pudo actualizar el perfil.');
        },
      });
  }

  addGalleryPhoto() {
    const b = this.editingBarber();
    if (!b || !this.newGalleryUrl.trim()) return;
    this.api
      .addGalleryImage(b.id, this.newGalleryUrl, this.newGalleryCaption)
      .subscribe({
        next: () => {
          this.newGalleryUrl = '';
          this.newGalleryCaption = '';
          this.api.getBarber(b.id).subscribe((fresh) => {
            this.replaceBarberInList(fresh);
            this.editingBarber.set(JSON.parse(JSON.stringify(fresh)));
          });
          this.notify('Foto agregada a la galería.');
        },
      });
  }

  async deleteGalleryPhoto(imageId: string) {
    const b = this.editingBarber();
    if (!b) return;
    const ok = await this.confirmModal.ask({
      title: '¿Eliminar foto de la galería?',
      message: 'Esta imagen se quitará del perfil público del barbero.',
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;
    this.api.removeGalleryImage(b.id, imageId).subscribe(() => {
      this.notify('Foto eliminada de la galería.');
      this.api.getBarber(b.id).subscribe((fresh) => {
        this.replaceBarberInList(fresh);
        this.editingBarber.set(JSON.parse(JSON.stringify(fresh)));
      });
    });
  }

  onUploadAvatar(event: Event, target: 'new' | 'edit') {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingPhoto.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.uploadingPhoto.set(false);
        if (target === 'new') {
          this.newBarber.avatarUrl = res.url;
        } else {
          const b = this.editingBarber();
          if (b) {
            b.avatarUrl = res.url;
            this.editingBarber.set({ ...b });
          }
        }
        this.notify('Foto de perfil subida correctamente. Recuerda guardar el perfil.');
        input.value = '';
      },
      error: (err) => {
        this.uploadingPhoto.set(false);
        this.notify(err?.error?.message || 'Error al subir la imagen.');
        input.value = '';
      },
    });
  }

  onUploadQr(event: Event, target: 'new' | 'edit' = 'edit') {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingPhoto.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.uploadingPhoto.set(false);
        if (target === 'new') {
          this.newBarber.paymentQrUrl = res.url;
          this.notify('QR de pago cargado para el nuevo barbero.');
        } else {
          const b = this.editingBarber();
          if (b) {
            b.paymentQrUrl = res.url;
            this.editingBarber.set({ ...b });
          }
          this.notify('QR de pago subido. Pulsa "Guardar Perfil" para aplicarlo.');
        }
        input.value = '';
      },
      error: (err) => {
        this.uploadingPhoto.set(false);
        this.notify(err?.error?.message || 'Error al subir el QR.');
        input.value = '';
      },
    });
  }

  onUploadGallery(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingPhoto.set(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.uploadingPhoto.set(false);
        this.newGalleryUrl = res.url;
        this.notify('Imagen lista. Agrega una descripción si deseas y pulsa "+ Añadir Foto".');
        input.value = '';
      },
      error: (err) => {
        this.uploadingPhoto.set(false);
        this.notify(err?.error?.message || 'Error al subir la imagen.');
        input.value = '';
      },
    });
  }

  createNewBarber() {
    if (!this.newBarber.displayName.trim()) {
      this.notify('Ingresa el nombre del barbero.', 'error');
      return;
    }
    if (!isValidEmail(this.newBarber.email)) {
      this.notify('Ingresa un correo electrónico válido para el barbero.', 'error');
      return;
    }
    if (!this.newBarber.password || this.newBarber.password.length < 6) {
      this.notify('La contraseña del barbero debe tener al menos 6 caracteres.', 'error');
      return;
    }
    if (this.newBarber.whatsapp.trim() && !isValidPhone(this.newBarber.whatsapp)) {
      this.notify('El WhatsApp debe contener solo + y números (mínimo 7 dígitos).', 'error');
      return;
    }
    this.api.createBarber(this.newBarber).subscribe({
      next: (created) => {
        this.barbers.update((list) => [...list, created]);
        this.showNewBarberForm.set(false);
        this.newBarber = {
          displayName: '',
          nickname: '',
          email: '',
          password: '',
          specialty: '',
          whatsapp: '',
          avatarUrl: '',
          paymentQrUrl: '',
          paymentInstructions: '',
        };
        this.notify(`Barbero ${created.displayName} creado correctamente.`);
      },
      error: (err) => {
        this.notify(err?.error?.message || 'Error creando barbero.');
      },
    });
  }

  submitWalkIn() {
    if (!this.walkIn.barberId) {
      this.notify('Selecciona un barbero.', 'error');
      return;
    }
    if (!this.walkIn.serviceId) {
      this.notify('Selecciona un servicio.', 'error');
      return;
    }
    if (!this.walkIn.startTime) {
      this.notify('Selecciona la hora de la cita.', 'error');
      return;
    }
    if (this.walkIn.clientName.trim().length < 2) {
      this.notify('El nombre del cliente no puede estar vacío.', 'error');
      return;
    }
    if (this.walkIn.clientPhone.trim() && !isValidPhone(this.walkIn.clientPhone)) {
      this.notify('El teléfono debe contener solo + y números (mínimo 7 dígitos).', 'error');
      return;
    }

    this.api
      .createWalkIn({
        ...this.walkIn,
        clientName: this.walkIn.clientName.trim(),
        clientPhone: this.walkIn.clientPhone.trim() || undefined,
        date: this.filterDate(),
      })
      .subscribe({
        next: () => {
          this.showWalkInForm.set(false);
          this.walkIn.clientName = '';
          this.walkIn.clientPhone = '';
          this.notify('Cita manual (Walk-in) registrada.');
          this.loadAgenda();
        },
        error: (err) => {
          this.notify(err?.error?.message || 'No se pudo registrar la cita.');
        },
      });
  }

  submitTimeOff() {
    this.api
      .createTimeOff(this.newTimeOff.barberId, {
        date: this.filterDate(),
        startTime: this.newTimeOff.startTime,
        endTime: this.newTimeOff.endTime,
        reason: this.newTimeOff.reason,
      })
      .subscribe({
        next: () => {
          this.showBlockForm.set(false);
          this.notify('Horario bloqueado correctamente.');
          this.loadAgenda();
        },
      });
  }

  async removeTimeOff(to: BarberTimeOff) {
    const ok = await this.confirmModal.ask({
      title: '¿Eliminar bloqueo de horario?',
      message: `El bloque de ${this.settingsStore.formatTime12h(to.startTime)} a ${this.settingsStore.formatTime12h(to.endTime)} volverá a quedar disponible para reservas.`,
      confirmText: 'Sí, eliminar bloqueo',
      cancelText: 'Cancelar',
      variant: 'warning',
    });
    if (!ok) return;
    this.api.deleteTimeOff(to.barberId, to.id).subscribe(() => {
      this.notify('Bloqueo eliminado.');
      this.loadAgenda();
    });
  }

  async changeStatus(apt: Appointment, status: AppointmentStatus) {
    if (status === 'CANCELLED' || status === 'NO_SHOW') {
      const ok = await this.confirmModal.ask({
        title: status === 'CANCELLED' ? '¿Cancelar cita?' : '¿Marcar como "No asistió"?',
        message: `Cita ${apt.code} de ${apt.clientName} (${apt.startTimeLabel}). Esta acción actualizará la disponibilidad.`,
        confirmText: status === 'CANCELLED' ? 'Sí, cancelar cita' : 'Sí, marcar no asistió',
        cancelText: 'Volver',
        variant: status === 'CANCELLED' ? 'danger' : 'warning',
      });
      if (!ok) return;
    }
    this.api.updateAppointmentStatus(apt.id, status).subscribe(() => {
      this.notify(`Estado de cita ${apt.code} actualizado.`);
      this.loadAgenda();
    });
  }

  async verifyPayment(apt: Appointment, status: PaymentStatus) {
    if (status === 'REJECTED') {
      const ok = await this.confirmModal.ask({
        title: '¿Rechazar pago reportado?',
        message: `Se marcará el pago de la cita ${apt.code} (${apt.clientName}) como rechazado.`,
        confirmText: 'Sí, rechazar pago',
        cancelText: 'Cancelar',
        variant: 'danger',
      });
      if (!ok) return;
    }
    this.api.updateAppointmentPayment(apt.id, { paymentStatus: status }).subscribe(() => {
      this.notify(
        status === 'PAID'
          ? `Pago de la cita ${apt.code} verificado.`
          : `Pago de la cita ${apt.code} marcado como rechazado.`,
      );
      this.loadAgenda();
    });
  }

  openManualPayment(apt: Appointment) {
    this.payingAppointment.set(apt);
    this.manualPay = {
      paymentMethod: apt.paymentMethod || 'Pago Móvil',
      paymentCurrency: apt.paymentCurrency || 'BS',
      paymentReference: apt.paymentReference || '',
      paymentAmount: apt.paymentCurrency === 'USD' ? apt.priceUsd : apt.priceBs,
    };
  }

  saveManualPayment() {
    const apt = this.payingAppointment();
    if (!apt) return;
    this.saving.set(true);
    this.api
      .updateAppointmentPayment(apt.id, {
        paymentStatus: 'PAID',
        paymentMethod: this.manualPay.paymentMethod,
        paymentCurrency: this.manualPay.paymentCurrency,
        paymentReference: this.manualPay.paymentReference || undefined,
        paymentAmount: Number(this.manualPay.paymentAmount) || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.payingAppointment.set(null);
          this.notify(`Pago adelantado registrado para la cita ${apt.code}.`);
          this.loadAgenda();
        },
        error: () => {
          this.saving.set(false);
          this.notify('Error al registrar el pago.');
        },
      });
  }

  paymentLabel(status: string) {
    const map: Record<string, string> = {
      UNPAID: 'Sin pago',
      PENDING_VERIFICATION: 'Pago por verificar',
      PAID: 'Pagado ✓',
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
        return 'bg-zinc-900 text-zinc-500 border border-zinc-800';
    }
  }

  createService() {
    if (!this.newService.name.trim()) {
      this.notify('El nombre del servicio no puede estar vacío.', 'error');
      return;
    }
    if (!this.newService.description.trim()) {
      this.notify('La descripción del servicio no puede estar vacía.', 'error');
      return;
    }
    if (!this.newService.durationMinutes || Number(this.newService.durationMinutes) < 5) {
      this.notify('La duración debe ser de al menos 5 minutos.', 'error');
      return;
    }
    if (this.newService.priceUsd === null || this.newService.priceUsd === undefined || Number(this.newService.priceUsd) <= 0) {
      this.notify('El precio en USD debe ser mayor a 0.', 'error');
      return;
    }
    this.api
      .createService({
        name: this.newService.name.trim(),
        description: this.newService.description.trim(),
        durationMinutes: Number(this.newService.durationMinutes),
        priceUsd: Number(this.newService.priceUsd),
      })
      .subscribe({
        next: () => {
          this.newService = { name: '', description: '', durationMinutes: 30, priceUsd: 10 };
          this.api.getServices(true).subscribe((s) => this.services.set(s));
          this.notify('Servicio agregado.');
        },
      });
  }

  startEditService(s: ServiceItem) {
    this.editingService.set({ ...s });
  }

  cancelEditService() {
    this.editingService.set(null);
  }

  saveServiceEdit() {
    const es = this.editingService();
    if (!es) return;
    if (!es.name?.trim()) {
      this.notify('El nombre del servicio no puede estar vacío.', 'error');
      return;
    }
    if (!es.description?.trim()) {
      this.notify('La descripción del servicio no puede estar vacía.', 'error');
      return;
    }
    if (!es.durationMinutes || Number(es.durationMinutes) < 5) {
      this.notify('La duración debe ser de al menos 5 minutos.', 'error');
      return;
    }
    if (!es.priceUsd || Number(es.priceUsd) <= 0) {
      this.notify('El precio en USD debe ser mayor a 0.', 'error');
      return;
    }
    this.saving.set(true);
    this.api
      .updateService(es.id, {
        name: es.name.trim(),
        description: es.description.trim(),
        durationMinutes: Number(es.durationMinutes),
        priceUsd: Number(es.priceUsd),
        isActive: es.isActive,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.editingService.set(null);
          this.api.getServices(true).subscribe((list) => this.services.set(list));
          this.notify('Servicio actualizado correctamente.');
        },
        error: (err) => {
          this.saving.set(false);
          this.notify(err?.error?.message || 'No se pudo actualizar el servicio.');
        },
      });
  }

  async deleteService(s: ServiceItem) {
    const ok = await this.confirmModal.ask({
      title: '¿Eliminar servicio?',
      message: `¿Seguro que deseas eliminar o desactivar "${s.name}"? Si ya tiene citas registradas, solo se desactivará para conservar el historial.`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      variant: 'danger',
    });
    if (!ok) return;
    this.api.deleteService(s.id).subscribe(() => {
      this.api.getServices(true).subscribe((list) => this.services.set(list));
      this.notify('Servicio eliminado o desactivado.');
    });
  }

  syncBcvNow() {
    this.syncingBcv.set(true);
    this.api.syncBcvRate().subscribe({
      next: (res) => {
        this.syncingBcv.set(false);
        this.settingsStore.load();
        this.settingsForm.bcvRate = res.bcvRate;
        this.settingsForm.bcvRateUpdatedAt = res.bcvRateUpdatedAt;
        this.settingsForm.bcvLastError = res.bcvLastError;
        this.notify(
          res.success
            ? `Tasa BCV actualizada desde bcv.org.ve: Bs. ${res.bcvRate.toFixed(2)}`
            : `No se pudo conectar con bcv.org.ve (${res.bcvLastError}). Se mantiene Bs. ${res.bcvRate.toFixed(2)}.`,
        );
      },
      error: () => {
        this.syncingBcv.set(false);
        this.notify('Error al intentar sincronizar con el BCV.');
      },
    });
  }

  saveSettings() {
    if (!this.settingsForm.shopName?.trim()) {
      this.notify('El nombre de la barbería no puede estar vacío.', 'error');
      return;
    }
    if (!this.settingsForm.tagline?.trim()) {
      this.notify('El eslogan de la barbería no puede estar vacío.', 'error');
      return;
    }
    if (!this.settingsForm.address?.trim()) {
      this.notify('La dirección de la barbería no puede estar vacía.', 'error');
      return;
    }
    if (!isValidPhone(this.settingsForm.whatsappNumber)) {
      this.notify('El WhatsApp principal es obligatorio (solo + y números, mínimo 7 dígitos).', 'error');
      return;
    }
    if (!this.settingsForm.bcvRate || Number(this.settingsForm.bcvRate) <= 0) {
      this.notify('La tasa BCV debe ser mayor a 0.', 'error');
      return;
    }
    if (
      !this.settingsForm.lockDurationMinutes ||
      Number(this.settingsForm.lockDurationMinutes) < 1 ||
      Number(this.settingsForm.lockDurationMinutes) > 30
    ) {
      this.notify('Los minutos de bloqueo temporal deben estar entre 1 y 30.', 'error');
      return;
    }

    this.saving.set(true);
    this.api
      .updateSettings({
        shopName: this.settingsForm.shopName.trim(),
        tagline: this.settingsForm.tagline.trim(),
        address: this.settingsForm.address.trim(),
        whatsappNumber: this.settingsForm.whatsappNumber.trim(),
        showBsCurrency: this.settingsForm.showBsCurrency,
        bcvAutoSync: this.settingsForm.bcvAutoSync,
        bcvRate: Number(this.settingsForm.bcvRate),
        lockDurationMinutes: Number(this.settingsForm.lockDurationMinutes),
      })
      .subscribe({
        next: (updated) => {
          this.saving.set(false);
          this.settingsStore.set(updated);
          this.settingsForm = { ...updated };
          this.notify('Configuración guardada.');
        },
        error: () => {
          this.saving.set(false);
          this.notify('Error al guardar configuración.');
        },
      });
  }

  private replaceBarberInList(updated: Barber) {
    this.barbers.update((list) =>
      list.map((item) => (item.id === updated.id ? updated : item)),
    );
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
        return 'bg-amber-500/15 text-amber-300 border border-amber-500/30';
    }
  }

  private formatDateInput(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }
}
