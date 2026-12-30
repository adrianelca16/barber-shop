import { Directive, ElementRef, HostListener, Optional } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appPhoneOnly]',
  standalone: true,
})
export class PhoneOnlyDirective {
  constructor(
    private el: ElementRef<HTMLInputElement>,
    @Optional() private ngControl: NgControl | null,
  ) {}

  @HostListener('keydown', ['$event'])
  onKeyDown(event: KeyboardEvent) {
    const allowedControlKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];
    if (
      allowedControlKeys.includes(event.key) ||
      ((event.ctrlKey || event.metaKey) &&
        ['a', 'c', 'v', 'x', 'z'].includes(event.key.toLowerCase()))
    ) {
      return;
    }

    if (event.key === '+') {
      const input = this.el.nativeElement;
      const hasPlus = input.value.includes('+');
      const atStart = (input.selectionStart ?? 0) === 0;
      if (hasPlus || !atStart) {
        event.preventDefault();
      }
      return;
    }

    if (!/^[0-9]$/.test(event.key)) {
      event.preventDefault();
    }
  }

  @HostListener('input', ['$event'])
  onInput() {
    const input = this.el.nativeElement;
    const sanitized = this.sanitize(input.value);
    if (input.value !== sanitized) {
      input.value = sanitized;
      this.ngControl?.control?.setValue(sanitized, { emitEvent: false });
    }
  }

  @HostListener('paste', ['$event'])
  onPaste(event: ClipboardEvent) {
    event.preventDefault();
    const pasted = event.clipboardData?.getData('text') || '';
    const input = this.el.nativeElement;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const combined =
      input.value.slice(0, start) + pasted + input.value.slice(end);
    const sanitized = this.sanitize(combined);
    input.value = sanitized;
    this.ngControl?.control?.setValue(sanitized);
    input.dispatchEvent(new Event('input'));
  }

  private sanitize(raw: string): string {
    if (!raw) return '';
    const startsWithPlus = raw.trim().startsWith('+');
    const digits = raw.replace(/\D/g, '');
    return startsWithPlus ? `+${digits}` : digits;
  }
}
