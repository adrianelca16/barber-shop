import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  type: ToastType;
  title: string;
  detail?: string;
  durationMs: number;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private counter = 0;
  private readonly itemsSignal = signal<ToastMessage[]>([]);
  readonly items = this.itemsSignal.asReadonly();

  show(
    type: ToastType,
    title: string,
    detail?: string,
    durationMs = 4200,
  ) {
    const id = ++this.counter;
    const item: ToastMessage = { id, type, title, detail, durationMs };
    this.itemsSignal.update((list) => [...list.slice(-3), item]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(title: string, detail?: string, durationMs = 4000) {
    this.show('success', title, detail, durationMs);
  }

  info(title: string, detail?: string, durationMs = 3800) {
    this.show('info', title, detail, durationMs);
  }

  warning(title: string, detail?: string, durationMs = 4800) {
    this.show('warning', title, detail, durationMs);
  }

  error(title: string, detail?: string, durationMs = 5200) {
    this.show('error', title, detail, durationMs);
  }

  dismiss(id: number) {
    this.itemsSignal.update((list) => list.filter((t) => t.id !== id));
  }
}
