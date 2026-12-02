import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Botón "Volver" en forma de pastilla (chevron + texto).
 * - Con `link`: es un enlace real (<a>), así funciona abrir en otra pestaña, etc.
 * - Sin `link`: es un <button> que emite `pressed` (ej. retroceder un paso).
 */
@Component({
  selector: 'app-back-button',
  imports: [RouterLink, NgTemplateOutlet],
  host: { class: 'inline-block' },
  template: `
    @if (link(); as url) {
      <a [routerLink]="url" [class]="classes">
        <ng-container [ngTemplateOutlet]="content" />
      </a>
    } @else {
      <button type="button" [class]="classes" (click)="pressed.emit()">
        <ng-container [ngTemplateOutlet]="content" />
      </button>
    }

    <ng-template #content>
      <svg
        class="size-4 transition-transform group-hover:-translate-x-0.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="2.5"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path stroke-linecap="round" stroke-linejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
      </svg>
      <span>{{ label() }}</span>
    </ng-template>
  `,
})
export class BackButton {
  readonly link = input<string>();
  readonly label = input('Volver');
  readonly pressed = output<void>();

  protected readonly classes =
    'group inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-white/90 py-2 pr-4 pl-3 text-sm font-semibold text-gray-700 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:text-black hover:shadow-md hover:ring-black/15 focus-visible:ring-2 focus-visible:ring-brand-orange focus-visible:outline-none';
}
