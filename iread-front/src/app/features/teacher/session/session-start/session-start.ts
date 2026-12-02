import { Component, inject, input } from '@angular/core';
import { URLS } from '../../../../core/routing/app-paths';
import { Router } from '@angular/router';
import { StoriesStore } from '../../../../shared/data/stories.store';
import { DEFAULT_DURATION_HOURS, formatDuration } from '../../../../shared/utils/availability';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Historia iniciada: muestra la palabra clave para compartir (antes body-iniciando). */
@Component({
  selector: 'app-session-start',
  imports: [Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light" [backLink]="urls.teacher.stories">
      <h1 class="page-title mt-4 mb-10">Has iniciado la historia</h1>
      <h3 class="mb-5 text-xl">
        Título: <span class="text-2xl font-bold">{{ story().title }}</span>
      </h3>

      <h2 class="page-title mt-8 mb-6">Palabra clave</h2>
      <p class="rounded-full bg-white px-10 py-3 text-3xl font-bold tracking-wide shadow-sm">
        {{ story().accessWord }}
      </p>

      <p class="mt-10 mb-4 text-2xl">
        Comparte esta palabra clave con tus <br class="hidden sm:block" />
        estudiantes para que se unan a la historia...
      </p>
      <p class="mb-6 rounded-full bg-brand-blue/10 px-4 py-1.5 font-semibold text-brand-blue">
        Al comenzar, estará disponible durante {{ duration() }}
      </p>

      <button type="button" class="btn btn-orange" (click)="begin()">Comenzar</button>
    </app-page>
  `,
})
export class SessionStart {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();

  private readonly stories = inject(StoriesStore);
  private readonly router = inject(Router);

  protected duration(): string {
    return formatDuration(this.story().durationHours ?? DEFAULT_DURATION_HOURS);
  }

  protected begin(): void {
    // TODO: activar la historia en el backend (StoriesService.activateStory).
    this.stories.start(this.story().id);
    this.router.navigateByUrl(URLS.teacher.sessionLive(this.story().id));
  }
}
