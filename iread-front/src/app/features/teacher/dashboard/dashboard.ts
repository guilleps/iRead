import { Component } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { Page } from '../../../shared/components/page/page';

/** Bienvenida del panel docente (antes body-crear). */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light" centered>
      <h1 class="page-title-hero mb-8">Hola, Docente</h1>
      <p class="mb-10 text-2xl">
        Empieza a crear historias interactivas <br class="hidden sm:block" />
        que revolucionen tus sesiones de clase.
      </p>
      <a [routerLink]="urls.teacher.newStory" class="btn btn-orange px-10 py-5">Ir a Editor</a>
    </app-page>
  `,
})
export class Dashboard {
  protected readonly urls = URLS;
}
