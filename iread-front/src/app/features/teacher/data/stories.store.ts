import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../../../core/api/api-error';
import { StoriesApi } from '../../../core/api/clients/stories.api';
import {
  Availability,
  Story,
  StoryDraft,
  StoryResults,
  StorySummary,
  WaitingRoom,
} from '../../../shared/models/story.model';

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

  /** Pide el listado mostrando el estado de carga (al entrar a "Mis historias"). */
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

  /**
   * Actualiza el listado en segundo plano (contadores de la sala de espera y de estudiantes).
   * Si falla, se conserva lo último que se mostró: el polling lo reintentará.
   */
  async refresh(): Promise<void> {
    if (this.status() !== 'ready') return;
    try {
      this.list.set(await firstValueFrom(this.api.list()));
    } catch {
      // Sin conexión momentánea: se mantiene el último listado.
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

  prepareSession(id: number): Promise<Story> {
    return firstValueFrom(this.api.prepareSession(id));
  }

  start(id: number, availability: Availability): Promise<Story> {
    return firstValueFrom(this.api.start(id, availability));
  }

  close(id: number): Promise<StoryResults> {
    return firstValueFrom(this.api.close(id));
  }

  waitingRoom(id: number): Promise<WaitingRoom> {
    return firstValueFrom(this.api.waitingRoom(id));
  }

  results(id: number): Promise<StoryResults> {
    return firstValueFrom(this.api.results(id));
  }
}
