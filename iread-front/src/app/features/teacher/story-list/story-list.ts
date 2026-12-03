import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { ShareStory } from '../../../shared/components/share-story/share-story';
import { DEFAULT_COVER, StorySummary } from '../../../shared/models/story.model';
import { StoriesStore } from '../data/stories.store';

type SortMode = 'recent' | 'alpha';

/** Listado "Mis historias creadas" (antes body-historial). */
@Component({
  selector: 'app-story-list',
  imports: [DatePipe, RouterLink, Dialog, ShareStory],
  templateUrl: './story-list.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryList implements OnInit {
  protected readonly urls = URLS;
  protected readonly defaultCover = DEFAULT_COVER;

  protected readonly store = inject(StoriesStore);
  private readonly confirm = inject(ConfirmService);

  /** Historia cuyo enlace/QR se está compartiendo. */
  protected readonly sharing = signal<StorySummary | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly sort = signal<SortMode>('recent');
  protected readonly sortOptions: { value: SortMode; label: string }[] = [
    { value: 'recent', label: 'Recientes' },
    { value: 'alpha', label: 'A–Z' },
  ];
  protected readonly storyCount = computed(() => this.store.stories().length);

  protected readonly sortedStories = computed(() => {
    const list = [...this.store.stories()];
    return this.sort() === 'alpha'
      ? list.sort((a, b) => a.title.localeCompare(b.title))
      : list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  });

  ngOnInit(): void {
    this.store.load();
  }

  /** El backend solo permite editar si está cerrada y nadie la respondió aún. */
  protected editBlockedReason(story: StorySummary): string | null {
    if (story.open) return 'No se puede editar mientras está en curso';
    if (story.studentCount > 0) return 'Ya tiene respuestas de estudiantes: no se puede editar';
    return null;
  }

  protected async remove(story: StorySummary): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar esta historia?',
      message: `Se eliminará "${story.title}" con sus preguntas, imágenes, videos y resultados. Esta acción no se puede deshacer.`,
      cancelLabel: 'Cancelar',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmed) return;

    this.actionError.set(null);
    try {
      // El backend borra también sus archivos y las respuestas de los estudiantes.
      await this.store.remove(story.id);
    } catch (error) {
      this.actionError.set(errorMessage(error, 'No se pudo eliminar la historia.'));
    }
  }
}
