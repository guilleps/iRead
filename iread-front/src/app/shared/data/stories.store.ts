import { effect, Injectable, signal } from '@angular/core';
import { STORIES_MOCK } from '../mocks/data.mock';
import { Story } from '../models/story.model';

const STORAGE_KEY = 'iread.stories';
const DEFAULT_PREVIEW = 'assets/interactua.png';

function readStories(): Story[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Story[]) : STORIES_MOCK;
  } catch {
    return STORIES_MOCK;
  }
}

/**
 * Historias del docente (simuladas en el cliente, persistidas en localStorage).
 * Se inicializa con los datos de ejemplo.
 * TODO: reemplazar por StoriesService + API cuando exista el backend.
 */
@Injectable({ providedIn: 'root' })
export class StoriesStore {
  readonly stories = signal<Story[]>(readStories());

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.stories()));
      } catch {
        // Storage no disponible: se mantiene en memoria.
      }
    });
  }

  find(id: number | string): Story | undefined {
    return this.stories().find((story) => story.id === Number(id));
  }

  add({ title, accessWord }: Pick<Story, 'title' | 'accessWord'>): Story {
    const story: Story = {
      id: Math.max(0, ...this.stories().map((s) => s.id)) + 1,
      title: title.trim(),
      accessWord: accessWord.trim(),
      dateCreation: new Date().toISOString(),
      imgPreview: DEFAULT_PREVIEW,
      active: false,
    };
    this.stories.update((list) => [story, ...list]);
    return story;
  }
}
