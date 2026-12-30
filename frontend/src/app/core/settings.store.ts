import { Injectable, signal } from '@angular/core';
import { ApiService } from './api.service';
import { ShopSettings } from './models';
import { SocketService } from './socket.service';

@Injectable({ providedIn: 'root' })
export class SettingsStore {
  readonly settings = signal<ShopSettings>({
    id: 1,
    shopName: 'Barber Studio',
    tagline: 'Cortes de precisión & estilo clásico',
    address: 'Av. Principal, Local 4',
    whatsappNumber: '584121234567',
    currencySymbol: '$',
    showBsCurrency: true,
    bcvRate: 65.0,
    bcvRateUpdatedAt: new Date().toISOString(),
    bcvAutoSync: true,
    timeFormat: '12h',
    lockDurationMinutes: 5,
    cancelMinHours: 2,
  });

  constructor(
    private api: ApiService,
    private socket: SocketService,
  ) {
    this.load();
    this.socket.onRateUpdated().subscribe(({ bcvRate, bcvRateUpdatedAt }) => {
      this.settings.update((s) => ({ ...s, bcvRate, bcvRateUpdatedAt }));
    });
  }

  load() {
    this.api.getSettings().subscribe({
      next: (s) => this.settings.set(s),
      error: () => {},
    });
  }

  set(s: ShopSettings) {
    this.settings.set(s);
  }

  calcBs(usd: number): number {
    return Math.round(usd * this.settings().bcvRate * 100) / 100;
  }

  formatUsd(usd: number): string {
    return `${this.settings().currencySymbol}${usd.toFixed(2)}`;
  }

  formatBs(bs: number): string {
    return `Bs. ${bs.toLocaleString('es-VE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }

  formatTime12h(time: string): string {
    if (!time) return '';
    const [h, m] = time.split(':').map(Number);
    const period = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 === 0 ? 12 : h % 12;
    return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
  }
}
