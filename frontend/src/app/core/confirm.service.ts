import { Injectable, signal } from '@angular/core';

export type ConfirmVariant = 'danger' | 'warning' | 'gold';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: ConfirmVariant;
}

interface ConfirmState extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly stateSignal = signal<ConfirmState | null>(null);
  readonly state = this.stateSignal.asReadonly();

  ask(options: ConfirmOptions): Promise<boolean> {
    const prev = this.stateSignal();
    if (prev) {
      prev.resolve(false);
    }

    return new Promise<boolean>((resolve) => {
      this.stateSignal.set({
        confirmText: 'Confirmar',
        cancelText: 'Cancelar',
        variant: 'danger',
        ...options,
        resolve,
      });
    });
  }

  accept() {
    const current = this.stateSignal();
    if (!current) return;
    this.stateSignal.set(null);
    current.resolve(true);
  }

  cancel() {
    const current = this.stateSignal();
    if (!current) return;
    this.stateSignal.set(null);
    current.resolve(false);
  }
}
