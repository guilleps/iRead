import { effect, Injectable, signal } from '@angular/core';
import { STORIES_MOCK } from '../mocks/data.mock';
import { QuizQuestion, Story, StoryMode } from '../models/story.model';

const STORAGE_KEY = 'iread.stories';
/** Portada que se usa cuando el docente no elige una. */
export const DEFAULT_COVER = 'assets/default_image.webp';

export interface StoryInput {
  title: string;
  accessWord: string;
  mode?: StoryMode;
  questions?: QuizQuestion[];
  /** URL de la portada; si no se indica, se usa la imagen por defecto. */
  cover?: string | null;
}

function readStories(): Story[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Story[]) : STORIES_MOCK;
  } catch {
    return STORIES_MOCK;
  }
}

/** Copia independiente del editor, sin entradas de vocabulario vacías. */
const cleanQuestions = (questions?: QuizQuestion[]) =>
  questions?.map((q) => ({
    ...structuredClone(q),
    vocabulary: q.vocabulary.filter((v) => v.word.trim() && v.meaning.trim()),
  }));

const toFields = ({ title, accessWord, mode, questions, cover }: StoryInput) => ({
  title: title.trim(),
  accessWord: accessWord.trim(),
  imgPreview: cover || DEFAULT_COVER,
  mode,
  questions: cleanQuestions(questions),
});

/** Todas las URLs de medios (portada + imágenes/clips) que usa una historia. */
export const storyMediaUrls = (story: Story): string[] => [
  story.imgPreview,
  ...(story.questions ?? []).flatMap((q) => (q.media ? [q.media.url] : [])),
];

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

  findByAccessWord(accessWord: string): Story | undefined {
    const key = accessWord.trim().toLowerCase();
    return this.stories().find((story) => story.accessWord.toLowerCase() === key);
  }

  add(data: StoryInput): Story {
    const story: Story = {
      id: Math.max(0, ...this.stories().map((s) => s.id)) + 1,
      dateCreation: new Date().toISOString(),
      active: false,
      ...toFields(data),
    };
    this.stories.update((list) => [story, ...list]);
    return story;
  }

  update(id: number, data: StoryInput): Story {
    const current = this.find(id);
    if (!current) throw new Error(`La historia ${id} no existe.`);
    const updated: Story = { ...current, ...toFields(data) };
    this.stories.update((list) => list.map((s) => (s.id === id ? updated : s)));
    return updated;
  }

  remove(id: number): void {
    this.stories.update((list) => list.filter((s) => s.id !== id));
  }
}
