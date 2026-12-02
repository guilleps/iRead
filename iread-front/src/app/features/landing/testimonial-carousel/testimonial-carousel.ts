import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';

interface Testimonial {
  text: string;
  name: string;
  role: 'Docente' | 'Estudiante';
}

const AUTOPLAY_MS = 6000;

/**
 * Carrusel basado en CSS scroll-snap (nativo del navegador):
 * swipe táctil y scroll con trackpad sin librerías. Angular solo sincroniza
 * flechas, indicadores y el autoplay (que se pausa al pasar el mouse o enfocar).
 */
@Component({
  selector: 'app-testimonial-carousel',
  templateUrl: './testimonial-carousel.html',
  host: { class: 'block' },
})
export class TestimonialCarousel {
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly reducedMotion =
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly current = signal(0);
  protected readonly paused = signal(false);

  protected readonly testimonials = (
    [
      {
        text: 'Siempre busco nuevos métodos para hacer mis clases más divertidas y iRead cumplió con todo lo que estaba buscando.',
        name: 'Elena Pérez',
        role: 'Docente',
      },
      {
        text: 'Me aburre mucho hacer resúmenes o buscar palabras, pero al usar iRead hace que me sienta intrigada en las sesiones de clase de mi docente.',
        name: 'Andrea Vilela',
        role: 'Estudiante',
      },
      {
        text: 'Las otras plataformas se me complican en usar. iRead es muy intuitiva y creo las historias para mi sesión de clase en menos tiempo que antes.',
        name: 'Verónica Zambrano',
        role: 'Docente',
      },
    ] satisfies Testimonial[]
  ).map((t) => ({
    ...t,
    initials: t.name
      .split(' ')
      .map((word) => word[0])
      .join('')
      .slice(0, 2),
  }));

  constructor() {
    if (this.reducedMotion) return;
    const timer = setInterval(() => {
      if (!this.paused()) this.next();
    }, AUTOPLAY_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected next(): void {
    this.goTo((this.current() + 1) % this.testimonials.length);
  }

  protected prev(): void {
    this.goTo((this.current() - 1 + this.testimonials.length) % this.testimonials.length);
  }

  protected goTo(index: number): void {
    const el = this.track().nativeElement;
    el.scrollTo({
      left: index * el.clientWidth,
      behavior: this.reducedMotion ? 'auto' : 'smooth',
    });
    this.current.set(index);
  }

  /** Mantiene el indicador activo sincronizado cuando el usuario hace swipe. */
  protected onScroll(): void {
    const el = this.track().nativeElement;
    this.current.set(Math.round(el.scrollLeft / el.clientWidth));
  }
}
