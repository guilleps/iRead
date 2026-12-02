import { booleanAttribute, Component, computed, input, output } from '@angular/core';
import { BackButton } from '../back-button/back-button';

/**
 * Contenedor estándar de página: fondo gris, contenido centrado
 * y flecha "volver" opcional.
 *
 * - `backLink`: navega a esa ruta.
 * - `showBack` + `(backPressed)`: el padre decide qué hacer (ej. retroceder un paso).
 */
@Component({
  selector: 'app-page',
  imports: [BackButton],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <section
      class="relative flex flex-1 flex-col items-center px-4 pt-10 pb-10 text-center"
      [class.bg-surface]="tone() === 'surface'"
      [class.bg-surface-light]="tone() === 'light'"
      [class.justify-center]="centered()"
    >
      @if (hasBack()) {
        <!-- Absoluta: queda en la esquina sin ocupar una fila del layout -->
        <app-back-button
          class="absolute top-4 left-4 z-10 md:left-10"
          [link]="backLink()"
          (pressed)="backPressed.emit()"
        />
      }
      <ng-content />
    </section>
  `,
})
export class Page {
  readonly backLink = input<string>();
  readonly showBack = input(false, { transform: booleanAttribute });
  readonly tone = input<'surface' | 'light'>('surface');
  /** Centra el contenido verticalmente. */
  readonly centered = input(false, { transform: booleanAttribute });
  readonly backPressed = output<void>();

  protected readonly hasBack = computed(() => !!this.backLink() || this.showBack());
}
