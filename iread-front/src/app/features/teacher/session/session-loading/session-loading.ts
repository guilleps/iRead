import { Component, DestroyRef, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { URLS } from '../../../../core/routing/app-paths';
import { IreadLoader } from '../../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Pantalla de carga previa a los resultados (antes body-pre-fin). */
@Component({
  selector: 'app-session-loading',
  imports: [Page, IreadLoader],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page centered>
      <app-iread-loader class="w-72" label="Cargando los resultados" />
      <h1 class="mt-2 text-[2rem] leading-tight font-extrabold text-brand-blue" role="status">
        Reuniendo los resultados…
      </h1>
      <p class="mt-2 text-lg text-ink-soft">
        En unos segundos verás cómo le fue a cada estudiante.
      </p>
    </app-page>
  `,
})
export class SessionLoading {
  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();

  constructor() {
    const router = inject(Router);
    const timer = setTimeout(
      () => router.navigateByUrl(URLS.teacher.sessionResults(this.story().id)),
      3000,
    );
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
