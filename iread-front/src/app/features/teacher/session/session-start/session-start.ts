import { Component, input } from '@angular/core';
import { URLS } from '../../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Historia iniciada: muestra la palabra clave para compartir (antes body-iniciando). */
@Component({
  selector: 'app-session-start',
  imports: [RouterLink, Page],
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

      <p class="mt-10 mb-6 text-2xl">
        Comparte esta palabra clave con tus <br class="hidden sm:block" />
        estudiantes para que se unan a la historia...
      </p>

      <!-- TODO: activar la historia en el backend (StoriesService.activateStory). -->
      <a [routerLink]="urls.teacher.sessionLive(story().id)" class="btn btn-orange">Comenzar</a>
    </app-page>
  `,
})
export class SessionStart {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();
}
