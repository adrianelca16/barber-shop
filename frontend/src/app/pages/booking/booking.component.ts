import { Component, OnDestroy, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import {
  Appointment,
  AvailabilityResponse,
  Barber,
  ServiceItem,
  SlotLock,
  TimeSlot,
} from '../../core/models';
import { SettingsStore } from '../../core/settings.store';
import { SocketService } from '../../core/socket.service';
import { ToastService } from '../../core/toast.service';
import { ConfirmService } from '../../core/confirm.service';
import { isValidEmail, isValidPhone } from '../../core/validators';
import { PhoneOnlyDirective } from '../../shared/phone-only.directive';

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, PhoneOnlyDirective],
  template: `
    <div class="max-w-5xl mx-auto px-4 py-5 sm:py-6">
      <div class="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Reserva Rápida</span>
          <h1 class="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
            Agenda tu Cita
          </h1>
          <p class="text-sm text-zinc-400 mt-1">
            No necesitas crear cuenta. Al elegir tu hora se bloquea automáticamente por {{ settingsStore.settings().lockDurationMinutes }} minutos para ti.
          </p>
        </div>
        @if (!auth.isLoggedIn()) {
          <a routerLink="/auth" class="text-xs text-gold-light hover:underline">
            ¿Ya tienes cuenta? Inicia sesión para autocompletar →
          </a>
        }
      </div>

      <!-- Confirmation View -->
      @if (confirmedAppointment(); as apt) {
        <div class="card-dark animate-step-in p-6 sm:p-8 max-w-2xl mx-auto border-gold/40">
          <div class="text-center">
            <div class="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 flex items-center justify-center text-3xl mx-auto">
              ✓
            </div>
            <h2 class="font-display text-3xl font-bold text-white mt-4">¡Cita Confirmada!</h2>
            <p class="text-sm text-zinc-400 mt-1">
              Guarda tu código de reserva o envía el resumen por WhatsApp.
            </p>
            <div class="mt-4 inline-block px-5 py-2 rounded-xl bg-obsidian border border-gold/40 font-mono text-xl font-bold text-gold tracking-wider">
              {{ apt.code }}
            </div>
          </div>

          <div class="mt-6 rounded-xl bg-obsidian border border-zinc-800 p-5 space-y-3 text-sm">
            <div class="flex justify-between">
              <span class="text-zinc-400">Barbero:</span>
              <span class="font-semibold text-white">{{ apt.barber?.displayName }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Servicio:</span>
              <span class="font-semibold text-white">{{ apt.service?.name }} ({{ apt.durationMinutes }} min)</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Fecha y Hora:</span>
              <span class="font-semibold text-gold-light">{{ apt.date }} • {{ apt.startTimeLabel }}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-zinc-400">Cliente:</span>
              <span class="text-white">{{ apt.clientName }} ({{ apt.clientPhone }})</span>
            </div>
            <div class="pt-3 border-t border-zinc-800 flex justify-between items-baseline">
              <span class="text-zinc-400">Total a pagar:</span>
              <div class="text-right">
                <div class="text-xl font-bold text-gold">{{ settingsStore.formatUsd(apt.priceUsd) }}</div>
                @if (settingsStore.settings().showBsCurrency) {
                  <div class="text-xs text-zinc-400">
                    {{ settingsStore.formatBs(apt.priceBs) }} (Tasa BCV: {{ apt.bcvRateAtBooking.toFixed(2) }})
                  </div>
                }
              </div>
            </div>
            @if (apt.paymentStatus && apt.paymentStatus !== 'UNPAID') {
              <div class="pt-3 border-t border-zinc-800 flex justify-between items-center text-xs">
                <span class="text-zinc-400">Pago adelantado:</span>
                <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-medium">
                  ✓ Reportado ({{ apt.paymentMethod }}) {{ apt.paymentReference ? '• Ref ' + apt.paymentReference : '' }}
                </span>
              </div>
            }
          </div>

          <!-- Barber QR & Pago Móvil on Confirmation Screen -->
          @if (apt.barber?.paymentQrUrl || apt.barber?.paymentInstructions) {
            <div class="mt-6 rounded-xl bg-obsidian border border-gold/40 p-5 space-y-4">
              <div class="flex flex-col sm:flex-row items-center gap-4">
                @if (apt.barber?.paymentQrUrl) {
                  <a
                    [href]="apt.barber!.paymentQrUrl!"
                    target="_blank"
                    rel="noopener"
                    title="Tocar para ampliar QR"
                    class="shrink-0 bg-white p-2.5 rounded-xl border-2 border-gold/50 hover:scale-105 transition"
                  >
                    <img
                      [src]="apt.barber!.paymentQrUrl!"
                      alt="QR de Pago Móvil"
                      class="w-36 h-36 object-contain"
                    />
                  </a>
                }
                <div class="flex-1 text-center sm:text-left space-y-1.5">
                  <div class="text-xs uppercase tracking-wider text-gold font-semibold">
                    Pago Adelantado — {{ apt.barber?.displayName }}
                  </div>
                  <p class="text-xs text-zinc-400">
                    Escanea el código QR o usa estos datos de Pago Móvil para adelantar tu servicio:
                  </p>
                  @if (apt.barber?.paymentInstructions) {
                    <div class="text-sm text-zinc-100 whitespace-pre-line bg-charcoal p-3 rounded-lg border border-zinc-800">
                      {{ apt.barber?.paymentInstructions }}
                    </div>
                  }
                  <div class="text-xs text-zinc-400 pt-1">
                    Monto exacto:
                    <strong class="text-gold">{{ settingsStore.formatUsd(apt.priceUsd) }}</strong>
                    @if (settingsStore.settings().showBsCurrency) {
                      <span> • <strong class="text-white">{{ settingsStore.formatBs(apt.priceBs) }}</strong></span>
                    }
                  </div>
                </div>
              </div>

              @if (apt.paymentStatus === 'UNPAID') {
                <form (ngSubmit)="submitPostBookingPayment()" class="pt-4 border-t border-zinc-800 space-y-3">
                  <div class="text-xs font-semibold text-gold-light">
                    ¿Ya realizaste el pago? Registra tu referencia aquí:
                  </div>
                  @if (postPayError()) {
                    <div class="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs">
                      {{ postPayError() }}
                    </div>
                  }
                  <div class="grid sm:grid-cols-2 gap-3">
                    <select [(ngModel)]="paymentMethod" name="postMethod" class="input-dark text-sm">
                      <option value="Pago Móvil">Pago Móvil</option>
                      <option value="Transferencia">Transferencia</option>
                      <option value="Zelle">Zelle</option>
                      <option value="Binance">Binance</option>
                      <option value="Otro">Otro</option>
                    </select>
                    <select
                      [(ngModel)]="paymentCurrency"
                      name="postCurrency"
                      (ngModelChange)="onPostCurrencyChange($event, apt)"
                      class="input-dark text-sm"
                    >
                      <option value="BS">Bolívares (Bs.)</option>
                      <option value="USD">Dólares (USD $)</option>
                    </select>
                    <input
                      type="text"
                      [(ngModel)]="paymentReference"
                      name="postRef"
                      required
                      placeholder="Número de referencia *"
                      class="input-dark text-sm"
                    />
                    <input
                      type="number"
                      step="0.01"
                      [(ngModel)]="paymentAmount"
                      name="postAmount"
                      placeholder="Monto pagado"
                      class="input-dark text-sm"
                    />
                  </div>
                  <div class="flex flex-wrap items-center justify-between gap-3">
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
                    @if (paymentProofUrl) {
                      <a [href]="paymentProofUrl" target="_blank" class="text-xs text-emerald-400 underline">
                        ✓ Captura lista
                      </a>
                    }
                    <button
                      type="submit"
                      [disabled]="savingPostPayment() || uploadingProof() || !paymentReference.trim()"
                      class="btn-gold text-xs py-2.5 px-5 ml-auto"
                    >
                      {{ savingPostPayment() ? 'Registrando...' : 'Registrar Pago Adelantado' }}
                    </button>
                  </div>
                </form>
              }
            </div>
          }

          <div class="mt-6 flex flex-col sm:flex-row gap-3">
            @if (apt.whatsappUrl) {
              <a
                [href]="apt.whatsappUrl"
                target="_blank"
                rel="noopener"
                class="flex-1 text-center bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl px-5 py-3 transition"
              >
                Enviar resumen por WhatsApp
              </a>
            }
            <button (click)="resetBooking()" class="btn-outline flex-1">
              Agendar otra cita
            </button>
          </div>

          @if (!auth.isLoggedIn()) {
            <div class="mt-5 p-4 rounded-xl bg-surface/60 border border-zinc-800 text-xs text-zinc-400 text-center">
              ¿Quieres ver tu historial o cancelar citas luego?
              <a routerLink="/auth" class="text-gold-light font-semibold hover:underline ml-1">
                Crea una cuenta gratis con tu correo o teléfono
              </a>
              y tus citas se vincularán automáticamente.
            </div>
          }
        </div>
      } @else {
        <!-- Stepper -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6 sm:mb-8">
          @for (label of ['1. Barbero', '2. Servicio', '3. Fecha y Hora', '4. Confirmar']; track $index) {
            <div
              class="rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-center border transition"
              [class]="
                step() === $index + 1
                  ? 'bg-gold/15 border-gold text-gold-light'
                  : step() > $index + 1
                    ? 'bg-surface border-emerald-500/40 text-emerald-400'
                    : 'bg-charcoal border-zinc-800 text-zinc-500'
              "
            >
              {{ label }}
            </div>
          }
        </div>

        @if (errorMsg()) {
          <div class="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-sm flex items-center justify-between gap-3">
            <span>{{ errorMsg() }}</span>
            <button (click)="errorMsg.set('')" class="text-xs underline">Cerrar</button>
          </div>
        }

        <!-- Active Lock Banner -->
        @if (activeLock() && countdownSeconds() > 0) {
          <div class="mb-6 p-4 rounded-xl bg-gold/10 border border-gold/40 flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-3">
              <span class="w-2.5 h-2.5 rounded-full bg-gold animate-pulse"></span>
              <div class="text-sm">
                <span class="text-gold-light font-semibold">Horario reservado temporalmente para ti:</span>
                <span class="text-white ml-1.5 font-medium">
                  {{ selectedDate() }} a las {{ settingsStore.formatTime12h(activeLock()!.startTime) }}
                </span>
              </div>
            </div>
            <div class="flex items-center gap-3">
              <span class="font-mono text-lg font-bold text-gold-light bg-obsidian px-3 py-1 rounded-lg border border-gold/30">
                {{ formattedCountdown() }}
              </span>
              <button (click)="releaseCurrentLock()" class="text-xs text-zinc-400 hover:text-rose-400 underline">
                Liberar hora
              </button>
            </div>
          </div>
        }

        <!-- STEP 1: Choose Barber -->
        @if (step() === 1) {
          <div class="grid sm:grid-cols-2 gap-5 animate-step-in">
            @for (barber of barbers(); track barber.id) {
              <button
                type="button"
                (click)="selectBarber(barber)"
                class="card-dark card-hover p-5 text-left transition flex items-start gap-4 group"
                [class.border-gold]="selectedBarber()?.id === barber.id"
              >
                <img
                  [src]="barber.avatarUrl"
                  [alt]="barber.displayName"
                  class="w-20 h-20 rounded-2xl object-cover border border-zinc-700 group-hover:border-gold transition shrink-0"
                />
                <div class="flex-1 min-w-0">
                  <div class="font-display text-xl font-bold text-white group-hover:text-gold-light transition">
                    {{ barber.displayName }}
                  </div>
                  @if (barber.nickname) {
                    <div class="text-xs text-gold">"{{ barber.nickname }}"</div>
                  }
                  <div class="text-xs text-zinc-400 mt-1.5">{{ barber.specialty }}</div>
                  <div class="text-xs text-zinc-500 mt-2 line-clamp-2">{{ barber.bio }}</div>
                </div>
              </button>
            }
          </div>
        }

        <!-- STEP 2: Choose Service -->
        @if (step() === 2) {
          <div class="animate-step-in">
            <div class="mb-4 flex items-center justify-between">
              <button (click)="step.set(1)" class="text-sm text-zinc-400 hover:text-gold-light">
                ← Cambiar barbero ({{ selectedBarber()?.displayName }})
              </button>
            </div>
            <div class="grid sm:grid-cols-2 gap-4">
              @for (service of services(); track service.id) {
                <button
                  type="button"
                  (click)="selectService(service)"
                  class="card-dark card-hover p-5 text-left transition flex flex-col justify-between"
                  [class.border-gold]="selectedService()?.id === service.id"
                >
                  <div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="font-semibold text-lg text-white">{{ service.name }}</span>
                      <span class="text-xs px-2.5 py-1 rounded-lg bg-surface text-zinc-300 border border-zinc-800">
                        {{ service.durationMinutes }} min
                      </span>
                    </div>
                    <p class="text-xs text-zinc-400 mt-2">{{ service.description }}</p>
                  </div>
                  <div class="mt-4 pt-3 border-t border-zinc-800/80 flex items-baseline justify-between">
                    <span class="text-xl font-bold text-gold">
                      {{ settingsStore.formatUsd(service.priceUsd) }}
                    </span>
                    @if (settingsStore.settings().showBsCurrency) {
                      <span class="text-xs text-zinc-400">
                        {{ settingsStore.formatBs(settingsStore.calcBs(service.priceUsd)) }}
                      </span>
                    }
                  </div>
                </button>
              }
            </div>
          </div>
        }

        <!-- STEP 3: Choose Date & Time (Real-time) -->
        @if (step() === 3) {
          <div class="space-y-6 animate-step-in">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <button (click)="step.set(2)" class="text-sm text-zinc-400 hover:text-gold-light">
                ← Cambiar servicio ({{ selectedService()?.name }})
              </button>
              <div class="text-xs text-zinc-400 flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Disponibilidad sincronizada en tiempo real
              </div>
            </div>

            <!-- Date Picker Strip -->
            <div class="card-dark p-5">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h3 class="font-semibold text-white">Elige la fecha</h3>
                <input
                  type="date"
                  [ngModel]="selectedDate()"
                  (ngModelChange)="onDateChange($event)"
                  [min]="todayStr"
                  class="input-dark w-auto text-sm"
                />
              </div>

              <div class="flex overflow-x-auto sm:grid sm:grid-cols-7 gap-2 pb-1 -mx-1 px-1">
                @for (d of quickDates; track d.dateStr) {
                  <button
                    type="button"
                    (click)="onDateChange(d.dateStr)"
                    class="min-w-[74px] sm:min-w-0 shrink-0 rounded-xl p-2.5 text-center border transition"
                    [class]="
                      selectedDate() === d.dateStr
                        ? 'bg-gold text-obsidian border-gold font-bold'
                        : 'bg-obsidian border-zinc-800 text-zinc-300 hover:border-gold/50'
                    "
                  >
                    <div class="text-[11px] uppercase opacity-80">{{ d.dayName }}</div>
                    <div class="text-lg font-bold leading-tight">{{ d.dayNum }}</div>
                    <div class="text-[10px] uppercase opacity-75">{{ d.month }}</div>
                  </button>
                }
              </div>
            </div>

            <!-- Slots Grid -->
            <div class="card-dark p-5">
              <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h3 class="font-semibold text-white">Horarios disponibles</h3>
                  @if (availability(); as av) {
                    @if (av.isWorking) {
                      <p class="text-xs text-zinc-400 mt-0.5">
                        {{ av.availableSlots }} de {{ av.totalSlots }} citas disponibles • Duración: {{ av.durationMinutes }} min
                      </p>
                    }
                  }
                </div>
                <div class="flex flex-wrap items-center gap-3 text-[11px] text-zinc-400">
                  <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-obsidian border border-zinc-600"></span> Libre</span>
                  <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-amber-500/40 border border-amber-400"></span> En reserva</span>
                  <span class="flex items-center gap-1"><span class="w-2.5 h-2.5 rounded bg-zinc-800"></span> Ocupado</span>
                </div>
              </div>

              @if (loadingSlots()) {
                <div class="py-10 text-center text-sm text-zinc-400">Cargando horarios...</div>
              } @else {
                @if (availability(); as av) {
                  @if (!av.isWorking || av.slots.length === 0) {
                    <div class="py-10 text-center text-zinc-400 text-sm">
                      {{ selectedBarber()?.displayName }} no tiene disponibilidad este día. Prueba con otra fecha.
                    </div>
                  } @else {
                    <div class="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                      @for (slot of av.slots; track slot.startTime) {
                        <button
                          type="button"
                          [disabled]="slot.status !== 'AVAILABLE' && slot.status !== 'LOCKED_BY_ME' || lockingSlot()"
                          (click)="selectSlot(slot)"
                          class="rounded-xl px-3 py-3 text-sm font-medium border transition flex flex-col items-center justify-center gap-0.5"
                          [class]="getSlotClass(slot)"
                        >
                          <span>{{ slot.label }}</span>
                          @if (slot.status === 'LOCKED_BY_OTHER') {
                            <span class="text-[10px] text-amber-300 animate-pulse">En reserva...</span>
                          } @else if (slot.status === 'LOCKED_BY_ME') {
                            <span class="text-[10px] text-obsidian font-bold">Tu selección</span>
                          } @else if (slot.status === 'BOOKED') {
                            <span class="text-[10px] text-zinc-500">Ocupado</span>
                          } @else if (slot.status === 'BLOCKED') {
                            <span class="text-[10px] text-zinc-500">Bloqueado</span>
                          } @else if (slot.status === 'PAST') {
                            <span class="text-[10px] text-zinc-600">Pasado</span>
                          }
                        </button>
                      }
                    </div>
                  }
                }
              }
            </div>
          </div>
        }

        <!-- STEP 4: Client Details & Confirm -->
        @if (step() === 4) {
          <div class="grid md:grid-cols-5 gap-6 animate-step-in">
            <form (ngSubmit)="confirmBooking()" novalidate class="md:col-span-3 card-dark p-6 space-y-4">
              <div class="flex items-center justify-between">
                <h3 class="font-display text-2xl font-bold text-white">Tus Datos</h3>
                <button type="button" (click)="step.set(3)" class="text-xs text-zinc-400 hover:text-gold-light">
                  ← Cambiar hora
                </button>
              </div>

              <div>
                <label class="block text-xs text-zinc-400 mb-1.5">Nombre completo *</label>
                <input
                  type="text"
                  [(ngModel)]="clientName"
                  name="clientName"
                  required
                  placeholder="Ej. Luis Rodríguez"
                  class="input-dark"
                />
              </div>

              <div>
                <label class="block text-xs text-zinc-400 mb-1.5">Teléfono / WhatsApp * (solo + y números)</label>
                <input
                  type="tel"
                  inputmode="tel"
                  appPhoneOnly
                  [(ngModel)]="clientPhone"
                  name="clientPhone"
                  required
                  placeholder="Ej. +584121234567"
                  class="input-dark"
                />
              </div>

              <div>
                <label class="block text-xs text-zinc-400 mb-1.5">Correo electrónico *</label>
                <input
                  type="email"
                  [(ngModel)]="clientEmail"
                  name="clientEmail"
                  required
                  placeholder="tu@correo.com"
                  class="input-dark"
                />
              </div>

              <div>
                <label class="block text-xs text-zinc-400 mb-1.5">Notas o estilo deseado para el barbero *</label>
                <textarea
                  [(ngModel)]="notes"
                  name="notes"
                  rows="2"
                  required
                  placeholder="Ej. Degradado bajo, no muy corto arriba..."
                  class="input-dark"
                ></textarea>
              </div>

              <!-- Advance Payment + Barber QR -->
              <div class="pt-3 border-t border-zinc-800 space-y-3">
                <label class="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    [(ngModel)]="hasAdvancePayment"
                    name="hasAdvancePayment"
                    (ngModelChange)="onToggleAdvancePayment($event)"
                    class="mt-1 accent-gold w-4 h-4"
                  />
                  <div>
                    <div class="text-sm font-semibold text-gold-light">
                      Registrar pago adelantado (opcional)
                    </div>
                    <div class="text-xs text-zinc-400">
                      Escanea el QR de {{ selectedBarber()?.displayName }} o paga antes de llegar y registra tu referencia aquí.
                    </div>
                  </div>
                </label>

                @if (selectedBarber()?.paymentQrUrl || selectedBarber()?.paymentInstructions) {
                  <div class="p-4 rounded-xl bg-obsidian border border-gold/30 flex flex-col sm:flex-row items-center gap-4">
                    @if (selectedBarber()?.paymentQrUrl) {
                      <a
                        [href]="selectedBarber()!.paymentQrUrl!"
                        target="_blank"
                        rel="noopener"
                        title="Tocar para ampliar QR"
                        class="shrink-0 bg-white p-2 rounded-xl border border-gold/40 hover:scale-105 transition"
                      >
                        <img
                          [src]="selectedBarber()!.paymentQrUrl!"
                          alt="QR de pago"
                          class="w-32 h-32 object-contain"
                        />
                      </a>
                    }
                    <div class="text-xs space-y-1.5 flex-1 text-center sm:text-left">
                      <div class="uppercase tracking-wider text-gold font-semibold">
                        Datos de pago — {{ selectedBarber()?.displayName }}
                      </div>
                      @if (selectedBarber()?.paymentInstructions) {
                        <div class="text-zinc-200 whitespace-pre-line leading-relaxed">
                          {{ selectedBarber()?.paymentInstructions }}
                        </div>
                      }
                      <div class="text-zinc-400 pt-1">
                        Monto exacto:
                        <strong class="text-gold">{{ settingsStore.formatUsd(selectedService()?.priceUsd || 0) }}</strong>
                        @if (settingsStore.settings().showBsCurrency) {
                          <span> / <strong class="text-zinc-100">{{ settingsStore.formatBs(settingsStore.calcBs(selectedService()?.priceUsd || 0)) }}</strong></span>
                        }
                      </div>
                    </div>
                  </div>
                }

                @if (hasAdvancePayment) {
                  <div class="p-4 rounded-xl bg-surface/60 border border-zinc-800 space-y-3">
                    <div class="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label class="block text-xs text-zinc-400 mb-1">Método de pago</label>
                        <select [(ngModel)]="paymentMethod" name="paymentMethod" class="input-dark text-sm">
                          <option value="Pago Móvil">Pago Móvil</option>
                          <option value="Transferencia">Transferencia</option>
                          <option value="Zelle">Zelle</option>
                          <option value="Binance">Binance</option>
                          <option value="Otro">Otro</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs text-zinc-400 mb-1">Moneda</label>
                        <select
                          [(ngModel)]="paymentCurrency"
                          name="paymentCurrency"
                          (ngModelChange)="onPaymentCurrencyChange($event)"
                          class="input-dark text-sm"
                        >
                          <option value="BS">Bolívares (Bs.)</option>
                          <option value="USD">Dólares (USD $)</option>
                        </select>
                      </div>
                      <div>
                        <label class="block text-xs text-zinc-400 mb-1">Número de referencia *</label>
                        <input
                          type="text"
                          [(ngModel)]="paymentReference"
                          name="paymentReference"
                          placeholder="Ej. 482910"
                          class="input-dark text-sm"
                        />
                      </div>
                      <div>
                        <label class="block text-xs text-zinc-400 mb-1">Monto pagado ({{ paymentCurrency }})</label>
                        <input
                          type="number"
                          step="0.01"
                          [(ngModel)]="paymentAmount"
                          name="paymentAmount"
                          class="input-dark text-sm"
                        />
                      </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-3">
                      <label class="btn-outline text-xs py-2 px-3 cursor-pointer inline-flex items-center gap-1.5">
                        <span>{{ uploadingProof() ? 'Subiendo comprobante...' : '📎 Adjuntar captura (opcional)' }}</span>
                        <input
                          type="file"
                          accept="image/*"
                          class="hidden"
                          [disabled]="uploadingProof()"
                          (change)="onUploadProof($event)"
                        />
                      </label>
                      @if (paymentProofUrl) {
                        <a [href]="paymentProofUrl" target="_blank" class="text-xs text-emerald-400 underline">
                          ✓ Comprobante adjunto (ver)
                        </a>
                      }
                    </div>
                  </div>
                }
              </div>

              <button
                type="submit"
                [disabled]="submitting() || uploadingProof()"
                class="btn-gold w-full py-3.5 text-base"
              >
                {{ submitting() ? 'Confirmando reserva...' : 'Confirmar Cita Ahora' }}
              </button>
            </form>

            <!-- Summary -->
            <div class="md:col-span-2 card-dark p-6 h-fit space-y-4">
              <h4 class="font-semibold text-gold-light text-sm uppercase tracking-wider">Resumen de tu Cita</h4>

              <div class="flex items-center gap-3 pb-4 border-b border-zinc-800">
                <img
                  [src]="selectedBarber()?.avatarUrl"
                  class="w-12 h-12 rounded-xl object-cover border border-gold/40"
                />
                <div>
                  <div class="font-semibold text-white">{{ selectedBarber()?.displayName }}</div>
                  <div class="text-xs text-zinc-400">{{ selectedBarber()?.specialty }}</div>
                </div>
              </div>

              <div class="space-y-2.5 text-sm">
                <div class="flex justify-between">
                  <span class="text-zinc-400">Servicio:</span>
                  <span class="text-white font-medium">{{ selectedService()?.name }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-zinc-400">Fecha:</span>
                  <span class="text-white">{{ selectedDate() }}</span>
                </div>
                <div class="flex justify-between">
                  <span class="text-zinc-400">Hora:</span>
                  <span class="text-gold-light font-semibold">
                    {{ settingsStore.formatTime12h(selectedSlot()?.startTime || '') }}
                  </span>
                </div>
                <div class="flex justify-between">
                  <span class="text-zinc-400">Duración aprox:</span>
                  <span class="text-white">{{ availability()?.durationMinutes }} min</span>
                </div>
              </div>

              <div class="pt-4 border-t border-zinc-800">
                <div class="flex justify-between items-baseline">
                  <span class="text-sm text-zinc-400">Total:</span>
                  <span class="text-2xl font-bold text-gold">
                    {{ settingsStore.formatUsd(selectedService()?.priceUsd || 0) }}
                  </span>
                </div>
                @if (settingsStore.settings().showBsCurrency) {
                  <div class="flex justify-between text-xs text-zinc-400 mt-1">
                    <span>Equivalente BCV ({{ settingsStore.settings().bcvRate.toFixed(2) }}):</span>
                    <span class="text-zinc-200 font-semibold">
                      {{ settingsStore.formatBs(settingsStore.calcBs(selectedService()?.priceUsd || 0)) }}
                    </span>
                  </div>
                }
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class BookingComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  private socket = inject(SocketService);
  private toast = inject(ToastService);
  private confirmModal = inject(ConfirmService);
  auth = inject(AuthService);
  settingsStore = inject(SettingsStore);

  readonly sessionId = this.getOrCreateSessionId();
  readonly todayStr = this.formatDateInput(new Date());
  readonly quickDates = this.buildQuickDates();

  barbers = signal<Barber[]>([]);
  services = signal<ServiceItem[]>([]);
  step = signal<1 | 2 | 3 | 4>(1);

  selectedBarber = signal<Barber | null>(null);
  selectedService = signal<ServiceItem | null>(null);
  selectedDate = signal<string>(this.todayStr);
  selectedSlot = signal<TimeSlot | null>(null);

  availability = signal<AvailabilityResponse | null>(null);
  loadingSlots = signal(false);
  lockingSlot = signal(false);
  activeLock = signal<SlotLock | null>(null);
  countdownSeconds = signal(0);

  clientName = '';
  clientPhone = '';
  clientEmail = '';
  notes = '';

  hasAdvancePayment = false;
  paymentMethod = 'Pago Móvil';
  paymentCurrency: 'BS' | 'USD' = 'BS';
  paymentReference = '';
  paymentAmount: number | null = null;
  paymentProofUrl = '';
  uploadingProof = signal(false);
  savingPostPayment = signal(false);
  postPayError = signal('');

  submitting = signal(false);
  errorMsg = signal('');
  confirmedAppointment = signal<Appointment | null>(null);

  formattedCountdown = computed(() => {
    const secs = Math.max(0, this.countdownSeconds());
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  });

  private socketSub?: Subscription;
  private countdownTimer?: any;
  private currentRoom?: { barberId: string; date: string };

  ngOnInit() {
    const user = this.auth.user();
    if (user) {
      this.clientName = user.name;
      this.clientPhone = user.phone || '';
      this.clientEmail = user.email;
    }

    const qBarberId = this.route.snapshot.queryParamMap.get('barberId');
    const qServiceId = this.route.snapshot.queryParamMap.get('serviceId');

    this.api.getBarbers().subscribe((barbers) => {
      this.barbers.set(barbers);
      if (qBarberId) {
        const found = barbers.find((b) => b.id === qBarberId);
        if (found) {
          this.selectedBarber.set(found);
          this.step.set(2);
        }
      }
    });

    this.api.getServices().subscribe((services) => {
      this.services.set(services);
      if (qServiceId) {
        const found = services.find((s) => s.id === qServiceId);
        if (found) {
          this.selectedService.set(found);
          if (this.selectedBarber()) {
            this.step.set(3);
            this.loadAvailability();
          }
        }
      }
    });

    this.socketSub = this.socket.onSlotsUpdated().subscribe((ev) => {
      if (
        this.selectedBarber()?.id === ev.barberId &&
        this.selectedDate() === ev.date
      ) {
        this.loadAvailability(false);
        if (this.step() === 3 && ev.reason === 'lock_created') {
          this.toast.info(
            'Horario actualizado en tiempo real',
            'Otro cliente seleccionó una hora en esta fecha.',
            3000,
          );
        }
      }
    });
  }

  ngOnDestroy() {
    this.socketSub?.unsubscribe();
    this.clearCountdown();
    this.leaveCurrentRoom();
    if (this.activeLock() && !this.confirmedAppointment()) {
      this.api.releaseSessionLocks(this.sessionId).subscribe();
    }
  }

  selectBarber(barber: Barber) {
    this.selectedBarber.set(barber);
    this.errorMsg.set('');
    this.toast.info(
      `Barbero: ${barber.displayName}`,
      this.selectedService() ? 'Ahora elige tu fecha y hora.' : 'Ahora elige el servicio que deseas.',
      2600,
    );
    if (this.selectedService()) {
      this.step.set(3);
      this.loadAvailability();
    } else {
      this.step.set(2);
    }
  }

  selectService(service: ServiceItem) {
    this.selectedService.set(service);
    this.errorMsg.set('');
    this.toast.info(
      `Servicio: ${service.name}`,
      `${this.settingsStore.formatUsd(service.priceUsd)} • ${service.durationMinutes} min. Elige tu horario.`,
      2800,
    );
    this.step.set(3);
    this.loadAvailability();
  }

  onDateChange(dateStr: string) {
    this.selectedDate.set(dateStr);
    this.loadAvailability();
  }

  loadAvailability(showSpinner = true) {
    const barber = this.selectedBarber();
    if (!barber) return;

    this.joinRoom(barber.id, this.selectedDate());
    if (showSpinner) this.loadingSlots.set(true);

    this.api
      .getAvailability(
        barber.id,
        this.selectedDate(),
        this.selectedService()?.id,
        this.sessionId,
      )
      .subscribe({
        next: (res) => {
          this.availability.set(res);
          this.loadingSlots.set(false);
        },
        error: () => {
          this.loadingSlots.set(false);
          this.errorMsg.set('No se pudo cargar la disponibilidad');
        },
      });
  }

  selectSlot(slot: TimeSlot) {
    const barber = this.selectedBarber();
    if (!barber) return;

    this.lockingSlot.set(true);
    this.errorMsg.set('');

    this.api
      .createLock({
        barberId: barber.id,
        date: this.selectedDate(),
        startTime: slot.startTime,
        serviceId: this.selectedService()?.id,
        sessionId: this.sessionId,
      })
      .subscribe({
        next: (lock) => {
          this.lockingSlot.set(false);
          this.activeLock.set(lock);
          this.selectedSlot.set(slot);
          this.startCountdown(lock.expiresAt);
          this.step.set(4);
          this.toast.success(
            `Hora bloqueada: ${slot.label}`,
            `Tienes ${this.settingsStore.settings().lockDurationMinutes} minutos para confirmar tu cita.`,
          );
        },
        error: (err) => {
          this.lockingSlot.set(false);
          const msg =
            err?.error?.message || 'Esta hora acaba de ser tomada por otro cliente.';
          this.errorMsg.set(msg);
          this.toast.error('Hora no disponible', msg);
          this.loadAvailability(false);
        },
      });
  }

  async releaseCurrentLock() {
    const ok = await this.confirmModal.ask({
      title: '¿Liberar horario seleccionado?',
      message: 'Si liberas esta hora, otro cliente podrá tomarla de inmediato y deberás elegir un nuevo horario.',
      confirmText: 'Sí, liberar hora',
      cancelText: 'Seguir reservando',
      variant: 'warning',
    });
    if (!ok) return;
    this.api.releaseSessionLocks(this.sessionId).subscribe(() => {
      this.activeLock.set(null);
      this.selectedSlot.set(null);
      this.clearCountdown();
      this.toast.warning('Hora liberada', 'Ya puedes elegir otro horario disponible.');
      if (this.step() === 4) {
        this.step.set(3);
      }
      this.loadAvailability(false);
    });
  }

  onToggleAdvancePayment(enabled: boolean) {
    if (enabled && this.selectedService()) {
      this.onPaymentCurrencyChange(this.paymentCurrency);
    }
  }

  onPaymentCurrencyChange(currency: 'BS' | 'USD') {
    const svc = this.selectedService();
    if (!svc) return;
    this.paymentAmount =
      currency === 'USD'
        ? svc.priceUsd
        : this.settingsStore.calcBs(svc.priceUsd);
  }

  onUploadProof(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.uploadingProof.set(true);
    this.api.uploadPaymentProof(file).subscribe({
      next: (res) => {
        this.uploadingProof.set(false);
        this.paymentProofUrl = res.url;
        this.toast.success('Comprobante adjunto', 'Imagen subida correctamente.');
        input.value = '';
      },
      error: (err) => {
        this.uploadingProof.set(false);
        const msg = err?.error?.message || 'No se pudo subir el comprobante';
        this.errorMsg.set(msg);
        this.toast.error('Error al subir comprobante', msg);
        input.value = '';
      },
    });
  }

  confirmBooking() {
    const barber = this.selectedBarber();
    const service = this.selectedService();
    const slot = this.selectedSlot();
    if (!barber || !service || !slot) return;

    if (this.clientName.trim().length < 2) {
      const msg = 'Por favor ingresa tu nombre completo.';
      this.errorMsg.set(msg);
      this.toast.error('Campo vacío', msg);
      return;
    }
    if (!isValidPhone(this.clientPhone)) {
      const msg = 'Ingresa un teléfono válido (solo + y números, mínimo 7 dígitos).';
      this.errorMsg.set(msg);
      this.toast.error('Teléfono inválido', msg);
      return;
    }
    if (!isValidEmail(this.clientEmail)) {
      const msg = 'Ingresa un correo electrónico válido.';
      this.errorMsg.set(msg);
      this.toast.error('Correo inválido', msg);
      return;
    }
    if (!this.notes.trim()) {
      const msg = 'Por favor escribe una nota o el estilo deseado para tu barbero.';
      this.errorMsg.set(msg);
      this.toast.error('Campo vacío', msg);
      return;
    }
    if (this.hasAdvancePayment) {
      if (!this.paymentReference.trim()) {
        const msg = 'Ingresa el número de referencia de tu pago adelantado.';
        this.errorMsg.set(msg);
        this.toast.error('Referencia requerida', msg);
        return;
      }
      if (!this.paymentAmount || Number(this.paymentAmount) <= 0) {
        const msg = 'Ingresa un monto pagado mayor a 0.';
        this.errorMsg.set(msg);
        this.toast.error('Monto inválido', msg);
        return;
      }
    }

    this.submitting.set(true);
    this.errorMsg.set('');

    this.api
      .createAppointment({
        barberId: barber.id,
        serviceId: service.id,
        date: this.selectedDate(),
        startTime: slot.startTime,
        clientName: this.clientName.trim(),
        clientPhone: this.clientPhone.trim(),
        clientEmail: this.clientEmail.trim(),
        notes: this.notes.trim(),
        sessionId: this.sessionId,
        hasAdvancePayment: this.hasAdvancePayment,
        ...(this.hasAdvancePayment
          ? {
              paymentMethod: this.paymentMethod,
              paymentCurrency: this.paymentCurrency,
              paymentReference: this.paymentReference || undefined,
              paymentAmount:
                this.paymentAmount !== null ? Number(this.paymentAmount) : undefined,
              paymentProofUrl: this.paymentProofUrl || undefined,
            }
          : {}),
      })
      .subscribe({
        next: (apt) => {
          this.submitting.set(false);
          this.clearCountdown();
          this.activeLock.set(null);
          this.confirmedAppointment.set(apt);
          this.toast.success(
            `¡Cita ${apt.code} confirmada!`,
            `${apt.date} a las ${apt.startTimeLabel} con ${apt.barber?.displayName}.`,
            5500,
          );
          if (apt.paymentStatus === 'UNPAID') {
            this.paymentCurrency = 'BS';
            this.paymentAmount = apt.priceBs;
          }
        },
        error: (err) => {
          this.submitting.set(false);
          const msg =
            err?.error?.message || 'No se pudo completar la reserva. Intenta nuevamente.';
          this.errorMsg.set(msg);
          this.toast.error('No se pudo confirmar', msg);
        },
      });
  }

  onPostCurrencyChange(currency: 'BS' | 'USD', apt: Appointment) {
    this.paymentAmount = currency === 'USD' ? apt.priceUsd : apt.priceBs;
  }

  submitPostBookingPayment() {
    const apt = this.confirmedAppointment();
    if (!apt || !this.paymentReference.trim()) return;
    this.savingPostPayment.set(true);
    this.postPayError.set('');
    this.api
      .reportPaymentByCode(apt.code, {
        paymentMethod: this.paymentMethod,
        paymentCurrency: this.paymentCurrency,
        paymentReference: this.paymentReference.trim(),
        paymentAmount:
          this.paymentAmount !== null ? Number(this.paymentAmount) : undefined,
        paymentProofUrl: this.paymentProofUrl || undefined,
      })
      .subscribe({
        next: (updated) => {
          this.savingPostPayment.set(false);
          this.confirmedAppointment.set(updated);
          this.toast.success(
            '¡Pago adelantado registrado!',
            `Referencia ${updated.paymentReference} enviada para verificación del barbero.`,
            5000,
          );
        },
        error: (err) => {
          this.savingPostPayment.set(false);
          const msg =
            err?.error?.message || 'No se pudo registrar el pago. Intenta de nuevo.';
          this.postPayError.set(msg);
          this.toast.error('Error registrando pago', msg);
        },
      });
  }

  resetBooking() {
    this.confirmedAppointment.set(null);
    this.selectedSlot.set(null);
    this.activeLock.set(null);
    this.notes = '';
    this.hasAdvancePayment = false;
    this.paymentReference = '';
    this.paymentAmount = null;
    this.paymentProofUrl = '';
    this.step.set(1);
  }

  getSlotClass(slot: TimeSlot): string {
    switch (slot.status) {
      case 'AVAILABLE':
        return 'bg-obsidian border-zinc-700 text-zinc-100 hover:border-gold hover:text-gold-light cursor-pointer';
      case 'LOCKED_BY_ME':
        return 'bg-gold border-gold text-obsidian font-bold cursor-pointer';
      case 'LOCKED_BY_OTHER':
        return 'bg-amber-500/10 border-amber-500/40 text-amber-300 cursor-not-allowed';
      case 'BOOKED':
      case 'BLOCKED':
        return 'bg-zinc-900/70 border-zinc-800 text-zinc-500 cursor-not-allowed line-through';
      default:
        return 'bg-zinc-950 border-zinc-900 text-zinc-600 cursor-not-allowed';
    }
  }

  private startCountdown(expiresAtIso: string) {
    this.clearCountdown();
    const target = new Date(expiresAtIso).getTime();
    let warned60s = false;
    const tick = () => {
      const remaining = Math.max(0, Math.floor((target - Date.now()) / 1000));
      this.countdownSeconds.set(remaining);
      if (remaining === 60 && !warned60s) {
        warned60s = true;
        this.toast.warning(
          '¡Queda 1 minuto!',
          'Completa tus datos pronto antes de que la hora se libere.',
          5000,
        );
      }
      if (remaining <= 0) {
        this.clearCountdown();
        this.activeLock.set(null);
        const msg =
          'El tiempo de retención expiró y la hora se liberó. Por favor selecciona un horario nuevamente.';
        this.errorMsg.set(msg);
        this.toast.warning('Reserva temporal expirada', msg, 6000);
        if (this.step() === 4) {
          this.step.set(3);
          this.loadAvailability(false);
        }
      }
    };
    tick();
    this.countdownTimer = setInterval(tick, 1000);
  }

  private clearCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
    this.countdownSeconds.set(0);
  }

  private joinRoom(barberId: string, date: string) {
    if (
      this.currentRoom &&
      this.currentRoom.barberId === barberId &&
      this.currentRoom.date === date
    ) {
      return;
    }
    this.leaveCurrentRoom();
    this.currentRoom = { barberId, date };
    this.socket.joinAvailability(barberId, date);
  }

  private leaveCurrentRoom() {
    if (this.currentRoom) {
      this.socket.leaveAvailability(
        this.currentRoom.barberId,
        this.currentRoom.date,
      );
      this.currentRoom = undefined;
    }
  }

  private getOrCreateSessionId(): string {
    let id = sessionStorage.getItem('barber_booking_session');
    if (!id) {
      id = `sess_${Math.random().toString(36).slice(2)}_${Date.now()}`;
      sessionStorage.setItem('barber_booking_session', id);
    }
    return id;
  }

  private formatDateInput(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate(),
    ).padStart(2, '0')}`;
  }

  private buildQuickDates() {
    const days = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const list = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      list.push({
        dateStr: this.formatDateInput(d),
        dayName: i === 0 ? 'Hoy' : days[d.getDay()],
        dayNum: d.getDate(),
        month: months[d.getMonth()],
      });
    }
    return list;
  }
}
