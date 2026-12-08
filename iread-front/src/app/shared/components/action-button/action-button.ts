import { Component, input } from '@angular/core';

export type ButtonAction = 'add' | 'remove';

const BASE =
  'group inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg pt-0.5 font-display font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40';

const TONES: Record<ButtonAction, string> = {
  add: 'bg-brand-blue/8 text-brand-blue hover:bg-brand-blue hover:text-white',
  remove: 'bg-desk text-ink-soft hover:bg-bad-soft hover:text-bad',
};

/**
 * Botón de agregar (+) o quitar (−). Se aplica sobre un <button> nativo
 * (mismo patrón que `button[mat-button]`), así conserva `disabled`, `click`,
 * foco y accesibilidad. El tamaño se ajusta con clases desde el uso.
 *
 *   <button appActionButton="add" class="h-8 px-3 text-sm">Pregunta</button>
 *   <button appActionButton="remove" class="size-8" aria-label="Quitar palabra"></button>
 */
@Component({
  selector: 'button[appActionButton]',
  host: { type: 'button', '[class]': 'classes()' },
  template: `
    <svg
      class="size-4 shrink-0 transition-transform duration-200"
      [class]="action() === 'add' ? 'group-hover:rotate-90' : ''"
      fill="none"
      viewBox="0 0 24 24"
      stroke-width="2.5"
      stroke="currentColor"
      aria-hidden="true"
    >
      @if (action() === 'add') {
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
      } @else {
        <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14" />
      }
    </svg>
    <ng-content />
  `,
})
export class ActionButton {
  readonly action = input<ButtonAction>('add', { alias: 'appActionButton' });

  protected classes(): string {
    return `${BASE} ${TONES[this.action()]}`;
  }
}
