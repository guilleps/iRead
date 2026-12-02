import { Component, DestroyRef, inject } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { Router } from '@angular/router';
import { IreadLoader } from '../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../shared/components/page/page';

/** Sala de espera hasta que el docente inicie la historia (antes body-espera). */
@Component({
  selector: 'app-waiting-room',
  imports: [Page, IreadLoader],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page [backLink]="urls.student.access" centered>
      <h1 class="page-title mb-10">Has ingresado a la historia</h1>
      <app-iread-loader label="Esperando, cargando la historia" />
      <p class="mt-10 text-2xl font-bold md:text-3xl">
        Esperando a que el docente inicie la historia...
      </p>
    </app-page>
  `,
})
export class WaitingRoom {
  protected readonly urls = URLS;

  constructor() {
    // TODO: reemplazar por polling al backend (StudentService.accessStory) hasta que la historia esté activa.
    const router = inject(Router);
    const timer = setTimeout(() => router.navigateByUrl(URLS.student.quiz), 5000);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
