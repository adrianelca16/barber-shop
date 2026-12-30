import { Directive, ElementRef, HostListener, Renderer2 } from '@angular/core';

@Directive({
  selector: '[appMouseSpotlight]',
  standalone: true,
})
export class MouseSpotlightDirective {
  constructor(
    private el: ElementRef<HTMLElement>,
    private renderer: Renderer2,
  ) {
    this.renderer.addClass(this.el.nativeElement, 'spotlight-surface');
  }

  @HostListener('mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    const rect = this.el.nativeElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    this.el.nativeElement.style.setProperty('--mouse-x', `${x}px`);
    this.el.nativeElement.style.setProperty('--mouse-y', `${y}px`);
    this.el.nativeElement.style.setProperty('--spotlight-opacity', '1');
  }

  @HostListener('mouseleave')
  onMouseLeave() {
    this.el.nativeElement.style.setProperty('--spotlight-opacity', '0');
  }
}
