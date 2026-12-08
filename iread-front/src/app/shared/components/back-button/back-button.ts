import { NgTemplateOutlet } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Botón "Volver": enlace de texto con chevron.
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
        class="size-4 -translate-y-px transition-transform group-hover:-translate-x-0.5"
        fill="none"
        viewBox="0 0 24 24"
        stroke-width="2.75"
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
    'group -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 font-display text-base font-semibold text-brand-blue transition-colors hover:bg-brand-blue/8';
}
