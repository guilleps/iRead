import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { BackButton } from '../back-button/back-button';

/**
 * Contenedor estándar de página del docente ("cuaderno"): pupitre gris azulado,
 * contenido alineado a la izquierda en una columna de ancho máximo y "volver" opcional.
 *
 * - `backLink`: navega a esa ruta (con `backLabel` como texto).
 * - `showBack` + `(backPressed)`: el padre decide qué hacer (ej. retroceder un paso).
 * - `centered`: centra el contenido (pantallas de un solo mensaje).
 */
@Component({
  selector: 'app-page',
  imports: [BackButton],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <section
      class="relative flex flex-1 flex-col px-4 pt-6 pb-12 sm:px-6 md:pt-8"
      [class.bg-desk]="tone() === 'desk'"
      [class.bg-paper]="tone() === 'paper'"
      [class.justify-center]="centered()"
    >
      <div
        class="mx-auto flex w-full flex-col"
        [class]="width() === 'narrow' ? 'max-w-xl' : 'max-w-6xl'"
        [class.items-center]="centered()"
        [class.text-center]="centered()"
      >
        @if (hasBack()) {
          <app-back-button
            class="mb-5 self-start"
            [link]="backLink()"
            [label]="backLabel()"
            (pressed)="backPressed.emit()"
          />
        }
        <ng-content />
      </div>
    </section>
  `,
})
export class Page {
  readonly backLink = input<string>();
  readonly backLabel = input('Volver');
  readonly showBack = input(false, { transform: booleanAttribute });
  readonly tone = input<'desk' | 'paper'>('desk');
  readonly width = input<'wide' | 'narrow'>('wide');
  /** Centra el contenido vertical y horizontalmente. */
  readonly centered = input(false, { transform: booleanAttribute });
  readonly backPressed = output<void>();

  protected readonly hasBack = computed(() => !!this.backLink() || this.showBack());
}
