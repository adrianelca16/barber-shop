import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { Barber, ServiceItem } from '../../core/models';
import { SettingsStore } from '../../core/settings.store';
import { RevealOnScrollDirective } from '../../shared/reveal-on-scroll.directive';
import { MouseSpotlightDirective } from '../../shared/mouse-spotlight.directive';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    RevealOnScrollDirective,
    MouseSpotlightDirective,
  ],
  template: `
    <!-- Hero -->
    <section
      appMouseSpotlight
      class="spotlight-hero relative overflow-hidden border-b border-zinc-800/80 bg-barber-grid"
    >
      <!-- Animated ambient golden glows -->
      <div
        class="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-gold/15 blur-3xl animate-float-slow pointer-events-none"
      ></div>
      <div
        class="absolute -bottom-32 right-0 w-[28rem] h-[28rem] rounded-full bg-amber-500/10 blur-3xl animate-float-delayed pointer-events-none"
      ></div>
      <div
        class="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(212,175,55,0.12),_transparent_65%)] pointer-events-none"
      ></div>

      <div class="max-w-6xl mx-auto px-4 pt-6 pb-12 md:pt-10 md:pb-16 relative">
        <div class="grid lg:grid-cols-12 gap-10 items-center">
          <!-- Left Copy -->
          <div class="lg:col-span-7 animate-step-in">
            <div
              class="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gold/10 border border-gold/35 text-gold-light text-xs font-medium mb-6 shadow-lg shadow-gold/5"
            >
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Reserva online en tiempo real • Sin registro obligatorio</span>
            </div>

            <h1 class="font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white leading-[1.08]">
              Tu estilo, tu barbero,
              <span class="text-gold-shimmer block sm:inline">tu hora exacta.</span>
            </h1>

            <p class="mt-5 text-zinc-400 text-base sm:text-lg max-w-xl leading-relaxed">
              Sin esperas ni mensajes sin responder. Elige a tu barbero favorito, mira sus cupos disponibles en vivo y asegura tu silla en menos de un minuto.
            </p>

            <div class="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <a
                routerLink="/reservar"
                class="btn-gold btn-gold-shine text-center text-base px-8 py-3.5 shadow-xl shadow-gold/25"
              >
                Agendar Cita Ahora →
              </a>
              <a
                href="#barberos"
                class="btn-outline text-center text-base px-6 py-3.5 hover:shadow-lg hover:shadow-gold/10"
              >
                Conocer Barberos
              </a>
            </div>

            @if (settingsStore.settings().showBsCurrency) {
              <div class="mt-8 inline-flex flex-wrap items-center gap-3 px-4 py-2.5 rounded-xl bg-charcoal/90 backdrop-blur border border-zinc-800 text-sm shadow-lg">
                <span class="flex items-center gap-1.5 text-zinc-400">
                  <span class="w-2 h-2 rounded-full bg-gold animate-pulse"></span>
                  Tasa oficial BCV del día:
                </span>
                <span class="font-bold text-gold-light">
                  {{ settingsStore.formatBs(settingsStore.settings().bcvRate) }}
                </span>
                <span class="text-xs text-zinc-500">
                  (Precios en $ y Bs.)
                </span>
              </div>
            }
          </div>

          <!-- Right Floating Interactive Showcase Card -->
          <div class="lg:col-span-5 hidden sm:block">
            <div class="relative animate-float-slow">
              <div class="absolute -inset-1 rounded-3xl bg-gradient-to-br from-gold/30 via-transparent to-amber-500/20 blur-md"></div>
              <div class="relative card-dark p-6 border-gold/30 space-y-5 bg-charcoal/95 backdrop-blur-md">
                <div class="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <div>
                    <div class="text-xs uppercase tracking-widest text-gold font-semibold">Agenda en Vivo</div>
                    <div class="font-display text-xl font-bold text-white mt-0.5">
                      {{ settingsStore.settings().shopName }}
                    </div>
                  </div>
                  <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium flex items-center gap-1.5">
                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Abierto hoy
                  </span>
                </div>

                <!-- Live Barbers Mini Preview -->
                <div class="space-y-2.5">
                  @for (b of barbers().slice(0, 3); track b.id) {
                    <a
                      [routerLink]="['/reservar']"
                      [queryParams]="{ barberId: b.id }"
                      class="flex items-center gap-3 p-2.5 rounded-xl bg-obsidian/90 border border-zinc-800 hover:border-gold/50 transition group"
                    >
                      <img
                        [src]="b.avatarUrl"
                        [alt]="b.displayName"
                        class="w-11 h-11 rounded-xl object-cover border border-gold/40 group-hover:scale-105 transition"
                      />
                      <div class="flex-1 min-w-0">
                        <div class="text-sm font-semibold text-white group-hover:text-gold-light transition truncate">
                          {{ b.displayName }}
                        </div>
                        <div class="text-[11px] text-zinc-400 truncate">{{ getTodayScheduleLabel(b) }}</div>
                      </div>
                      <span class="text-xs text-gold font-semibold group-hover:translate-x-0.5 transition">
                        Reservar →
                      </span>
                    </a>
                  }
                </div>

                <div class="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800 text-center">
                  <div class="p-2 rounded-xl bg-obsidian/80 border border-zinc-800/80">
                    <div class="text-lg font-bold text-gold">{{ barbers().length || 2 }}</div>
                    <div class="text-[10px] text-zinc-400 uppercase tracking-wide">Barberos</div>
                  </div>
                  <div class="p-2 rounded-xl bg-obsidian/80 border border-zinc-800/80">
                    <div class="text-lg font-bold text-gold">{{ settingsStore.settings().lockDurationMinutes }}m</div>
                    <div class="text-[10px] text-zinc-400 uppercase tracking-wide">Bloqueo vivo</div>
                  </div>
                  <div class="p-2 rounded-xl bg-obsidian/80 border border-zinc-800/80">
                    <div class="text-lg font-bold text-gold">{{ services().length || 5 }}</div>
                    <div class="text-[10px] text-zinc-400 uppercase tracking-wide">Servicios</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Highlights / Value Strip -->
    <section class="max-w-6xl mx-auto px-4 -mt-6 relative z-10">
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        @for (feat of highlights; track feat.title; let i = $index) {
          <div
            appRevealOnScroll
            appMouseSpotlight
            [revealDelay]="i * 90"
            class="card-dark card-hover p-4 flex items-start gap-3.5 bg-charcoal/95 backdrop-blur"
          >
            <div class="w-10 h-10 rounded-xl bg-gold/15 border border-gold/30 text-gold flex items-center justify-center text-lg shrink-0">
              {{ feat.icon }}
            </div>
            <div>
              <div class="text-sm font-semibold text-white">{{ feat.title }}</div>
              <div class="text-xs text-zinc-400 mt-0.5 leading-relaxed">{{ feat.desc }}</div>
            </div>
          </div>
        }
      </div>
    </section>

    <!-- Barbers Section -->
    <section id="barberos" class="max-w-6xl mx-auto px-4 py-16">
      <div appRevealOnScroll class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Nuestro Equipo</span>
          <h2 class="font-display text-3xl sm:text-4xl font-bold text-white mt-1">Conoce a los Barberos</h2>
        </div>
        <p class="text-sm text-zinc-400 max-w-md">
          Cada barbero maneja su propia agenda y horario. Revisa su especialidad, trabajos recientes y reserva directo con él.
        </p>
      </div>

      @if (loading()) {
        <div class="grid md:grid-cols-2 gap-6">
          <div class="card-dark h-80 animate-pulse"></div>
          <div class="card-dark h-80 animate-pulse"></div>
        </div>
      } @else {
        <div class="grid md:grid-cols-2 gap-6">
          @for (barber of barbers(); track barber.id; let i = $index) {
            <article
              appRevealOnScroll
              appMouseSpotlight
              [revealDelay]="i * 130"
              class="card-dark card-hover overflow-hidden flex flex-col group"
            >
              <div class="p-6 flex flex-col sm:flex-row gap-5">
                <div class="relative shrink-0 self-start">
                  <div class="absolute -inset-1 rounded-2xl bg-gold/25 blur-sm opacity-0 group-hover:opacity-100 transition duration-500"></div>
                  <img
                    [src]="barber.avatarUrl || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80'"
                    [alt]="barber.displayName"
                    class="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-gold/40 group-hover:border-gold transition duration-300"
                  />
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <h3 class="font-display text-2xl font-bold text-white leading-tight group-hover:text-gold-light transition">
                        {{ barber.displayName }}
                      </h3>
                      @if (barber.nickname) {
                        <span class="text-xs text-gold font-medium">"{{ barber.nickname }}"</span>
                      }
                    </div>
                    <span class="text-xs px-2.5 py-1 rounded-full bg-gold/10 border border-gold/30 text-gold-light shrink-0">
                      {{ barber.yearsExperience }} años exp.
                    </span>
                  </div>

                  <p class="text-xs text-gold-light/90 mt-2 font-medium">
                    {{ barber.specialty }}
                  </p>
                  <p class="text-sm text-zinc-400 mt-2 leading-relaxed">
                    {{ barber.bio }}
                  </p>

                  <div class="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                    @if (barber.instagram) {
                      <a
                        [href]="instagramUrl(barber.instagram)"
                        target="_blank"
                        rel="noopener"
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-zinc-800 text-zinc-200 hover:border-pink-500/60 hover:bg-pink-500/15 hover:text-pink-300 hover:scale-105 transition"
                        title="Ver Instagram"
                      >
                        <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M7.75 2h8.5A5.75 5.75 0 0 1 22 7.75v8.5A5.75 5.75 0 0 1 16.25 22h-8.5A5.75 5.75 0 0 1 2 16.25v-8.5A5.75 5.75 0 0 1 7.75 2zm0 1.8A3.95 3.95 0 0 0 3.8 7.75v8.5a3.95 3.95 0 0 0 3.95 3.95h8.5a3.95 3.95 0 0 0 3.95-3.95v-8.5a3.95 3.95 0 0 0-3.95-3.95h-8.5zm8.95 1.35a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 1.8A3.2 3.2 0 1 0 12 15.2 3.2 3.2 0 0 0 12 8.8z" />
                        </svg>
                        <span>{{ barber.instagram }}</span>
                      </a>
                    }
                    @if (barber.whatsapp) {
                      <a
                        [href]="whatsappUrl(barber.whatsapp)"
                        target="_blank"
                        rel="noopener"
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-zinc-800 text-zinc-200 hover:border-emerald-500/60 hover:bg-emerald-500/15 hover:text-emerald-300 hover:scale-105 transition"
                        title="Escribir por WhatsApp"
                      >
                        <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.6 5.96L0 24l6.3-1.65a11.88 11.88 0 0 0 5.76 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42zM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.86 9.86 0 0 1-1.52-5.25c0-5.46 4.44-9.9 9.91-9.9 2.65 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.45 9.88-9.9 9.88zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.48-1.76-1.66-2.06-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z" />
                        </svg>
                        <span>WhatsApp</span>
                      </a>
                    }
                    <span class="px-2.5 py-1 rounded-lg bg-surface border border-zinc-800">
                      ⏱ {{ barber.averageServiceMinutes }} min/cita
                    </span>
                    @if (barber.paymentQrUrl || barber.paymentInstructions) {
                      <span class="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300">
                        ✓ Pago Móvil / QR
                      </span>
                    }
                  </div>
                </div>
              </div>

              <!-- Gallery -->
              @if (barber.galleryImages.length > 0) {
                <div class="px-6 pb-4">
                  <div class="text-xs uppercase tracking-wider text-zinc-500 mb-2 font-medium">
                    Trabajos recientes (toca para ampliar)
                  </div>
                  <div class="grid grid-cols-3 gap-2.5">
                    @for (img of barber.galleryImages.slice(0, 3); track img.id) {
                      <button
                        type="button"
                        (click)="previewImage.set(img)"
                        class="group/img relative aspect-square rounded-xl overflow-hidden border border-zinc-800 hover:border-gold/70 transition"
                      >
                        <img
                          [src]="img.imageUrl"
                          [alt]="img.caption || barber.displayName"
                          class="w-full h-full object-cover group-hover/img:scale-110 transition duration-500"
                        />
                        @if (img.caption) {
                          <div
                            class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2 text-[11px] text-zinc-200 text-left truncate"
                          >
                            {{ img.caption }}
                          </div>
                        }
                      </button>
                    }
                  </div>
                </div>
              }

              <div class="mt-auto px-5 sm:px-6 py-4 bg-surface/50 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-3">
                <div class="text-xs text-zinc-300 flex items-center gap-1.5">
                  <span
                    class="w-2 h-2 rounded-full"
                    [class]="isWorkingToday(barber) ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-600'"
                  ></span>
                  {{ getTodayScheduleLabel(barber) }}
                </div>
                <a
                  [routerLink]="['/reservar']"
                  [queryParams]="{ barberId: barber.id }"
                  class="btn-gold btn-gold-shine text-sm py-2 px-4"
                >
                  Reservar con {{ barber.displayName.split(' ')[0] }}
                </a>
              </div>
            </article>
          }
        </div>
      }
    </section>

    <!-- How It Works Section -->
    <section class="border-y border-zinc-800/80 bg-charcoal/40 py-14">
      <div class="max-w-6xl mx-auto px-4">
        <div appRevealOnScroll class="text-center max-w-xl mx-auto mb-10">
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Rápido y Sin Complicaciones</span>
          <h2 class="font-display text-3xl font-bold text-white mt-1">¿Cómo agendar tu cita?</h2>
        </div>

        <div class="grid md:grid-cols-3 gap-6">
          @for (item of howItWorks; track item.step; let i = $index) {
            <div
              appRevealOnScroll
              appMouseSpotlight
              [revealDelay]="i * 120"
              class="card-dark card-hover p-6 text-center relative"
            >
              <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold to-gold-dark text-obsidian font-display font-bold text-xl flex items-center justify-center mx-auto shadow-lg shadow-gold/20">
                {{ item.step }}
              </div>
              <h3 class="font-display text-xl font-bold text-white mt-4">{{ item.title }}</h3>
              <p class="text-sm text-zinc-400 mt-2 leading-relaxed">{{ item.desc }}</p>
            </div>
          }
        </div>
      </div>
    </section>

    <!-- Services Section -->
    <section class="max-w-6xl mx-auto px-4 py-16">
      <div appRevealOnScroll class="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <span class="text-xs uppercase tracking-[0.2em] text-gold font-semibold">Tarifas & Duración</span>
          <h2 class="font-display text-3xl sm:text-4xl font-bold text-white mt-1">Nuestros Servicios</h2>
        </div>
        @if (settingsStore.settings().showBsCurrency) {
          <div class="text-xs text-zinc-400">
            Referencia en Bs. calculada con Tasa BCV:
            <strong class="text-gold-light">{{ settingsStore.formatBs(settingsStore.settings().bcvRate) }}</strong>
          </div>
        }
      </div>

      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        @for (service of services(); track service.id; let i = $index) {
          <div
            appRevealOnScroll
            appMouseSpotlight
            [revealDelay]="i * 80"
            class="card-dark card-hover p-5 flex flex-col justify-between group"
          >
            <div>
              <div class="flex items-start justify-between gap-3">
                <h3 class="font-semibold text-lg text-white group-hover:text-gold-light transition">
                  {{ service.name }}
                </h3>
                <span class="text-xs px-2.5 py-1 rounded-lg bg-surface text-zinc-300 border border-zinc-800 shrink-0">
                  {{ service.durationMinutes }} min
                </span>
              </div>
              <p class="text-sm text-zinc-400 mt-2 leading-relaxed">
                {{ service.description }}
              </p>
            </div>

            <div class="mt-5 pt-4 border-t border-zinc-800/80 flex items-end justify-between">
              <div>
                <div class="text-2xl font-bold text-gold">
                  {{ settingsStore.formatUsd(service.priceUsd) }}
                </div>
                @if (settingsStore.settings().showBsCurrency) {
                  <div class="text-xs text-zinc-400 mt-0.5">
                    {{ settingsStore.formatBs(settingsStore.calcBs(service.priceUsd)) }}
                  </div>
                }
              </div>
              <a
                [routerLink]="['/reservar']"
                [queryParams]="{ serviceId: service.id }"
                class="text-xs font-semibold text-gold-light group-hover:translate-x-1 transition inline-flex items-center gap-1"
              >
                Elegir <span>→</span>
              </a>
            </div>
          </div>
        }
      </div>
    </section>

    <!-- Final Conversion CTA -->
    <section class="max-w-6xl mx-auto px-4 pb-8">
      <div
        appRevealOnScroll
        appMouseSpotlight
        revealDirection="scale"
        class="relative overflow-hidden rounded-3xl border border-gold/35 bg-gradient-to-br from-charcoal via-surface to-obsidian p-8 sm:p-12 text-center shadow-2xl shadow-black/60"
      >
        <div class="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-40 bg-gold/15 blur-3xl pointer-events-none"></div>
        <span class="text-xs uppercase tracking-[0.25em] text-gold font-semibold relative">
          Tu Silla Te Espera
        </span>
        <h2 class="font-display text-3xl sm:text-4xl font-bold text-white mt-2 relative">
          ¿Listo para tu próximo corte?
        </h2>
        <p class="text-sm sm:text-base text-zinc-400 max-w-lg mx-auto mt-3 relative">
          Aparta tu hora ahora mismo sin hacer filas y recibe tu confirmación directa por WhatsApp.
        </p>
        <div class="mt-7 relative">
          <a
            routerLink="/reservar"
            class="btn-gold btn-gold-shine inline-block text-base px-8 py-3.5 shadow-xl shadow-gold/25"
          >
            Reservar Mi Cita Ahora →
          </a>
        </div>
      </div>
    </section>

    <!-- Lightbox Modal -->
    @if (previewImage(); as img) {
      <div
        (click)="previewImage.set(null)"
        class="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <div (click)="$event.stopPropagation()" class="max-w-lg w-full card-dark animate-step-in overflow-hidden border-gold/40">
          <img [src]="img.imageUrl" [alt]="img.caption || 'Corte'" class="w-full max-h-[70vh] object-cover" />
          <div class="p-4 flex items-center justify-between">
            <span class="text-sm text-zinc-200">{{ img.caption || 'Trabajo realizado' }}</span>
            <button (click)="previewImage.set(null)" class="text-xs text-gold hover:underline">
              Cerrar
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class HomeComponent implements OnInit {
  private api = inject(ApiService);
  settingsStore = inject(SettingsStore);

  barbers = signal<Barber[]>([]);
  services = signal<ServiceItem[]>([]);
  loading = signal(true);
  previewImage = signal<{ imageUrl: string; caption?: string | null } | null>(null);

  readonly highlights = [
    {
      icon: '⚡',
      title: 'Reserva en 60 segundos',
      desc: 'Agenda sin crear cuenta ni descargar apps.',
    },
    {
      icon: '🔒',
      title: 'Bloqueo en tiempo real',
      desc: 'Al elegir tu hora se aparta automáticamente para ti.',
    },
    {
      icon: '💱',
      title: 'Precios en $ y Bs. (BCV)',
      desc: 'Calculados automáticamente con la tasa oficial del día.',
    },
    {
      icon: '📱',
      title: 'Pago Móvil / QR & WhatsApp',
      desc: 'Adelanta tu pago con QR y envía tu resumen al instante.',
    },
  ];

  readonly howItWorks = [
    {
      step: '1',
      title: 'Elige Barbero y Servicio',
      desc: 'Revisa el perfil, galería de cortes y precios en $ y Bs. de cada servicio.',
    },
    {
      step: '2',
      title: 'Aparta tu Hora en Vivo',
      desc: 'Selecciona el día y horario libre; se bloquea automáticamente mientras confirmas.',
    },
    {
      step: '3',
      title: 'Confirma y Listo',
      desc: 'Recibe tu código, escanea el QR si deseas adelantar el pago y confirma por WhatsApp.',
    },
  ];

  ngOnInit() {
    this.api.getBarbers().subscribe({
      next: (data) => {
        this.barbers.set(data);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    this.api.getServices().subscribe({
      next: (data) => this.services.set(data),
    });
  }

  isWorkingToday(barber: Barber): boolean {
    const today = new Date().getDay();
    const s = barber.schedules?.find((item) => item.dayOfWeek === today);
    return !!s?.isWorking;
  }

  getTodayScheduleLabel(barber: Barber): string {
    const today = new Date().getDay();
    const s = barber.schedules?.find((item) => item.dayOfWeek === today);
    if (!s || !s.isWorking) return 'Hoy libre';
    return `Hoy ${this.settingsStore.formatTime12h(s.startTime)} - ${this.settingsStore.formatTime12h(s.endTime)}`;
  }

  instagramUrl(handle: string): string {
    const clean = handle.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '');
    return `https://instagram.com/${clean}`;
  }

  whatsappUrl(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    return `https://wa.me/${digits}`;
  }
}
