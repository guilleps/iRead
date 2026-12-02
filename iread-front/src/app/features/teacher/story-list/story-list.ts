import { DatePipe } from '@angular/common';
import { Component, computed, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { STORIES_MOCK } from '../../../shared/mocks/data.mock';

type SortMode = 'none' | 'alpha' | 'recent';

/** Listado "Mis historias creadas" (antes body-historial). */
@Component({
  selector: 'app-story-list',
  imports: [DatePipe, RouterLink],
  templateUrl: './story-list.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryList {
  protected readonly urls = URLS;

  // TODO: obtener las historias del docente desde el backend (StoriesService.getStoriesByTeacherId).
  private readonly stories = signal(STORIES_MOCK);
  protected readonly sort = signal<SortMode>('none');

  protected readonly sortedStories = computed(() => {
    const list = [...this.stories()];
    switch (this.sort()) {
      case 'alpha':
        return list.sort((a, b) => a.title.localeCompare(b.title));
      case 'recent':
        return list.sort((a, b) => Date.parse(b.dateCreation) - Date.parse(a.dateCreation));
      default:
        return list;
    }
  });

  protected onSortChange(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortMode);
  }
}
