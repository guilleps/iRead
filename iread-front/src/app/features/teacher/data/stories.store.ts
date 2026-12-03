import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../../../core/api/api-error';
import { StoriesApi } from '../../../core/api/clients/stories.api';
import { Story, StoryDraft, StoryResults, StorySummary } from '../../../shared/models/story.model';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/**
 * Historias del docente. Mantiene el listado de "Mis historias" (con su estado de carga)
 * y expone las operaciones del backend como promesas para las pantallas.
 */
@Injectable({ providedIn: 'root' })
export class StoriesStore {
  private readonly api = inject(StoriesApi);

  private readonly list = signal<StorySummary[]>([]);
  private readonly status = signal<LoadStatus>('idle');

  readonly stories = this.list.asReadonly();
  readonly loading = computed(() => this.status() === 'loading');
  readonly loadError = signal<string | null>(null);

  /** Vuelve a pedir el listado (los contadores cambian mientras los estudiantes responden). */
  async load(): Promise<void> {
    this.status.set('loading');
    this.loadError.set(null);
    try {
      this.list.set(await firstValueFrom(this.api.list()));
      this.status.set('ready');
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudieron cargar tus historias.'));
      this.status.set('error');
    }
  }

  get(id: number): Promise<Story> {
    return firstValueFrom(this.api.get(id));
  }

  create(draft: StoryDraft): Promise<Story> {
    return firstValueFrom(this.api.create(draft));
  }

  update(id: number, draft: StoryDraft): Promise<Story> {
    return firstValueFrom(this.api.update(id, draft));
  }

  async remove(id: number): Promise<void> {
    await firstValueFrom(this.api.remove(id));
    this.list.update((list) => list.filter((story) => story.id !== id));
  }

  start(id: number): Promise<Story> {
    return firstValueFrom(this.api.start(id));
  }

  close(id: number): Promise<StoryResults> {
    return firstValueFrom(this.api.close(id));
  }

  results(id: number): Promise<StoryResults> {
    return firstValueFrom(this.api.results(id));
  }
}
