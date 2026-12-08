import { booleanAttribute, Component, input, output } from '@angular/core';
import { Page } from '../page/page';

/**
 * Página con una hoja centrada sobre el pupitre (ingreso del docente, 404...).
 * Acepta las mismas opciones de "volver" que `<app-page>` y un `heading` opcional.
 */
@Component({
  selector: 'app-card-page',
  imports: [Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page
      centered
      [backLink]="backLink()"
      [backLabel]="backLabel()"
      [showBack]="showBack()"
      (backPressed)="backPressed.emit()"
    >
      <div class="sheet w-full max-w-lg px-6 py-8 text-left sm:px-10 sm:py-10">
        @if (heading()) {
          <h1
            class="mb-2 text-[2rem] leading-tight font-extrabold text-brand-blue sm:text-[2.25rem]"
          >
            {{ heading() }}
          </h1>
        }
        <ng-content />
      </div>
    </app-page>
  `,
})
export class CardPage {
  readonly heading = input<string>();
  readonly backLink = input<string>();
  readonly backLabel = input('Volver');
  readonly showBack = input(false, { transform: booleanAttribute });
  readonly backPressed = output<void>();
}
