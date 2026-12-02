import { booleanAttribute, Component, input, output } from '@angular/core';
import { Page } from '../page/page';

/**
 * Página con tarjeta blanca centrada sobre fondo gris punteado
 * (estilo de /unete, /login, /registro y /estudiante).
 *
 * Acepta las mismas opciones de "volver" que `<app-page>` y un `heading`
 * opcional que se muestra con el acento azul debajo.
 */
@Component({
  selector: 'app-card-page',
  imports: [Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page
      centered
      class="[&>section]:bg-[radial-gradient(circle,rgb(0_0_0/0.07)_1px,transparent_1px)] [&>section]:bg-size-[22px_22px]"
      [backLink]="backLink()"
      [showBack]="showBack()"
      (backPressed)="backPressed.emit()"
    >
      <div
        class="w-full max-w-xl rounded-[2rem] bg-white px-6 py-10 shadow-xl ring-1 ring-black/5 transition duration-500 ease-out sm:px-12 sm:py-12 motion-reduce:transition-none starting:translate-y-4 starting:opacity-0"
      >
        @if (heading()) {
          <h1 class="page-title-hero">{{ heading() }}</h1>
          <span class="mx-auto mt-4 mb-6 block h-1.5 w-16 rounded-full bg-brand-blue/80"></span>
        }
        <ng-content />
      </div>
    </app-page>
  `,
})
export class CardPage {
  readonly heading = input<string>();
  readonly backLink = input<string>();
  readonly showBack = input(false, { transform: booleanAttribute });
  readonly backPressed = output<void>();
}
