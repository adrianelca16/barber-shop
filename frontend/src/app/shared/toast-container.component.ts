import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ToastMessage, ToastService } from '../core/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      class="fixed bottom-4 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2.5 sm:w-96 pointer-events-none"
      aria-live="polite"
    >
      @for (t of toast.items(); track t.id) {
        <div
          class="pointer-events-auto animate-toast-in rounded-2xl border backdrop-blur-md p-4 shadow-2xl shadow-black/60 flex items-start gap-3 relative overflow-hidden"
          [class]="containerClass(t)"
        >
          <div
            class="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold shrink-0 mt-0.5"
            [class]="iconClass(t)"
          >
            {{ iconChar(t) }}
          </div>
          <div class="flex-1 min-w-0">
            <div class="text-sm font-semibold text-white leading-snug">
              {{ t.title }}
            </div>
            @if (t.detail) {
              <div class="text-xs text-zinc-300 mt-0.5 leading-relaxed">
                {{ t.detail }}
              </div>
            }
          </div>
          <button
            type="button"
            (click)="toast.dismiss(t.id)"
            class="text-zinc-400 hover:text-white text-sm leading-none px-1"
            aria-label="Cerrar"
          >
            ×
          </button>
          <div
            class="absolute bottom-0 left-0 h-0.5 animate-toast-bar"
            [class]="barClass(t)"
            [style.animation-duration.ms]="t.durationMs"
          ></div>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  toast = inject(ToastService);

  containerClass(t: ToastMessage): string {
    switch (t.type) {
      case 'success':
        return 'bg-charcoal/95 border-emerald-500/45';
      case 'warning':
        return 'bg-charcoal/95 border-amber-500/50';
      case 'error':
        return 'bg-charcoal/95 border-rose-500/50';
      default:
        return 'bg-charcoal/95 border-gold/45';
    }
  }

  iconClass(t: ToastMessage): string {
    switch (t.type) {
      case 'success':
        return 'bg-emerald-500/20 text-emerald-300';
      case 'warning':
        return 'bg-amber-500/20 text-amber-300';
      case 'error':
        return 'bg-rose-500/20 text-rose-300';
      default:
        return 'bg-gold/20 text-gold-light';
    }
  }

  barClass(t: ToastMessage): string {
    switch (t.type) {
      case 'success':
        return 'bg-emerald-400';
      case 'warning':
        return 'bg-amber-400';
      case 'error':
        return 'bg-rose-400';
      default:
        return 'bg-gold';
    }
  }

  iconChar(t: ToastMessage): string {
    switch (t.type) {
      case 'success':
        return '✓';
      case 'warning':
        return '!';
      case 'error':
        return '✕';
      default:
        return '✂';
    }
  }
}
