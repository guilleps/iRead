import { Component, input } from '@angular/core';
import { URLS } from '../../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { Page } from '../../../../shared/components/page/page';
import { SESSION_RESULTS_MOCK } from '../../../../shared/mocks/data.mock';
import { Story } from '../../../../shared/models/story.model';

/** Resultados de la sesión para el docente (antes body-finalizado). */
@Component({
  selector: 'app-session-results',
  imports: [RouterLink, Page],
  templateUrl: './session-results.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class SessionResults {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();
  // TODO: obtener los resultados reales del backend.
  protected readonly students = SESSION_RESULTS_MOCK;
}
