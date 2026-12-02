import { Component, input } from '@angular/core';
import { URLS } from '../../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { IreadLoader } from '../../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Historia en curso (antes body-progreso). */
@Component({
  selector: 'app-session-progress',
  imports: [RouterLink, Page, IreadLoader],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light">
      <h1 class="page-title mt-12 mb-8">La historia ha comenzado</h1>
      <h3 class="mb-12 text-2xl font-bold">TÍTULO: {{ story().title }}</h3>

      <app-iread-loader label="Historia en curso" />

      <!-- TODO: desactivar la historia en el backend (StoriesService.deactivateStory). -->
      <a
        [routerLink]="urls.teacher.sessionLoading(story().id)"
        class="btn btn-orange mt-14 w-72 px-4 text-xl"
      >
        Terminar y ver resultados
      </a>
    </app-page>
  `,
})
export class SessionProgress {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();
}
