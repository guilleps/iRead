import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { ShareStory } from '../../../shared/components/share-story/share-story';
import { MediaUpload } from '../../../core/media/media-upload.service';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm.service';
import { StoriesStore, storyMediaUrls } from '../../../shared/data/stories.store';
import { Story } from '../../../shared/models/story.model';

type SortMode = 'recent' | 'alpha';

/** Listado "Mis historias creadas" (antes body-historial). */
@Component({
  selector: 'app-story-list',
  imports: [DatePipe, RouterLink, Dialog, ShareStory],
  templateUrl: './story-list.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryList {
  protected readonly urls = URLS;

  // TODO: obtener las historias del docente desde el backend (StoriesService.getStoriesByTeacherId).
  private readonly store = inject(StoriesStore);
  private readonly stories = this.store.stories;
  private readonly confirm = inject(ConfirmService);
  private readonly uploader = inject(MediaUpload);
  /** Historia cuyo enlace/QR se está compartiendo. */
  protected readonly sharing = signal<Story | null>(null);
  protected readonly sort = signal<SortMode>('recent');
  protected readonly sortOptions: { value: SortMode; label: string }[] = [
    { value: 'recent', label: 'Recientes' },
    { value: 'alpha', label: 'A–Z' },
  ];
  protected readonly storyCount = computed(() => this.stories().length);

  protected readonly sortedStories = computed(() => {
    const list = [...this.stories()];
    return this.sort() === 'alpha'
      ? list.sort((a, b) => a.title.localeCompare(b.title))
      : list.sort((a, b) => Date.parse(b.dateCreation) - Date.parse(a.dateCreation));
  });

  protected async remove(story: Story): Promise<void> {
    const confirmed = await this.confirm.ask({
      title: '¿Eliminar esta historia?',
      message: `Se eliminará "${story.title}" con sus preguntas, imágenes y videos. Esta acción no se puede deshacer.`,
      cancelLabel: 'Cancelar',
      confirmLabel: 'Eliminar',
      danger: true,
    });
    if (!confirmed) return;

    // TODO: eliminar en el backend (StoriesService.deleteStory).
    this.store.remove(story.id);
    storyMediaUrls(story).forEach((url) => this.uploader.remove(url));
  }
}
