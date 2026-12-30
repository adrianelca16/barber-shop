import { Component, HostListener, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ConfirmService } from '../core/confirm.service';

@Component({
  selector: 'app-confirm-modal',
  standalone: true,
  imports: [CommonModule],
  template: `
    @if (confirmService.state(); as modal) {
      <div
        (click)="confirmService.cancel()"
        class="fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        role="dialog"
        aria-modal="true"
      >
        <div
          (click)="$event.stopPropagation()"
          class="card-dark animate-step-in max-w-md w-full p-6 space-y-5 border"
          [class]="borderClass(modal.variant)"
        >
          <div class="flex items-start gap-4">
            <div
              class="w-11 h-11 rounded-2xl flex items-center justify-center text-xl shrink-0 border"
              [class]="iconClass(modal.variant)"
            >
              @if (modal.variant === 'danger') {
                !
              } @else if (modal.variant === 'warning') {
                ⚠
              } @else {
                ✂
              }
            </div>
            <div class="flex-1 min-w-0">
              <h3 class="font-display text-xl font-bold text-white leading-snug">
                {{ modal.title }}
              </h3>
              <p class="text-sm text-zinc-400 mt-1.5 leading-relaxed">
                {{ modal.message }}
              </p>
            </div>
          </div>

          <div class="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-800/80">
            <button
              type="button"
              (click)="confirmService.cancel()"
              class="btn-outline text-sm py-2 px-4"
            >
              {{ modal.cancelText || 'Cancelar' }}
            </button>
            <button
              type="button"
              (click)="confirmService.accept()"
              class="rounded-xl px-5 py-2 text-sm font-semibold transition active:scale-[0.98]"
              [class]="confirmButtonClass(modal.variant)"
            >
              {{ modal.confirmText || 'Confirmar' }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmModalComponent {
  confirmService = inject(ConfirmService);

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.confirmService.state()) {
      this.confirmService.cancel();
    }
  }

  borderClass(variant?: string): string {
    switch (variant) {
      case 'danger':
        return 'border-rose-500/40';
      case 'warning':
        return 'border-amber-500/40';
      default:
        return 'border-gold/45';
    }
  }

  iconClass(variant?: string): string {
    switch (variant) {
      case 'danger':
        return 'bg-rose-500/15 border-rose-500/40 text-rose-300 font-bold';
      case 'warning':
        return 'bg-amber-500/15 border-amber-500/40 text-amber-300';
      default:
        return 'bg-gold/15 border-gold/40 text-gold-light';
    }
  }

  confirmButtonClass(variant?: string): string {
    switch (variant) {
      case 'danger':
        return 'bg-rose-600 hover:bg-rose-500 text-white';
      case 'warning':
        return 'bg-amber-500 hover:bg-amber-400 text-obsidian';
      default:
        return 'bg-gold hover:bg-gold-light text-obsidian';
    }
  }
}
