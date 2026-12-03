import { Component, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../../core/api/api-error';
import { URLS } from '../../../../core/routing/app-paths';
import { Page } from '../../../../shared/components/page/page';
import { Story, StoryResults } from '../../../../shared/models/story.model';
import { StoriesStore } from '../../data/stories.store';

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
  /** Resueltos por storyResultsResolver. */
  readonly results = input.required<StoryResults>();

  private readonly stories = inject(StoriesStore);
  /** Se puede actualizar: quien estaba respondiendo tiene 2 minutos para enviar. */
  protected readonly current = linkedSignal(() => this.results());
  protected readonly refreshing = signal(false);
  protected readonly error = signal<string | null>(null);

  protected async refresh(): Promise<void> {
    this.refreshing.set(true);
    this.error.set(null);
    try {
      this.current.set(await this.stories.results(this.story().id));
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudieron actualizar los resultados.'));
    } finally {
      this.refreshing.set(false);
    }
  }
}
