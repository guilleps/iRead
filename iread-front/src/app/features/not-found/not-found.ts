import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { URLS } from '../../core/routing/app-paths';
import { CardPage } from '../../shared/components/card-page/card-page';

/** Página 404 para cualquier ruta desconocida. */
@Component({
  selector: 'app-not-found',
  imports: [RouterLink, CardPage],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-card-page heading="Página no encontrada">
      <p class="text-lg leading-relaxed text-ink-soft">
        La página que buscas no existe o fue movida.
      </p>
      <a [routerLink]="urls.home" class="btn btn-primary btn-lg btn-block mt-8">Volver al inicio</a>
    </app-card-page>
  `,
})
export class NotFound {
  protected readonly urls = URLS;
}
