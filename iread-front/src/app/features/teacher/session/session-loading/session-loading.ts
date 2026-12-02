import { Component, DestroyRef, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { URLS } from '../../../../core/routing/app-paths';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Pantalla de carga previa a los resultados (antes body-pre-fin). */
@Component({
  selector: 'app-session-loading',
  imports: [Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page centered>
      <h1 class="page-title mb-16">Cargando todos los resultados...</h1>
      <div
        class="size-40 animate-spin rounded-full border-[0.8em] border-brand-blue border-r-transparent md:size-60"
        role="status"
      >
        <span class="sr-only">Cargando...</span>
      </div>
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
