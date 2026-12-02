import { Component, computed, ElementRef, inject, signal, viewChild } from '@angular/core';
import { FormsModule, NonNullableFormBuilder, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { URLS } from '../../../core/routing/app-paths';
import { StoriesStore } from '../../../shared/data/stories.store';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FormField } from '../../../shared/components/form-field/form-field';
import { ShareStory } from '../../../shared/components/share-story/share-story';
import { HasPendingChanges, warnBeforeUnload } from '../../../shared/guards/pending-changes.guard';
import { QuizQuestion, Story } from '../../../shared/models/story.model';

const TOTAL_QUESTIONS = 5;
const MAX_WORDS = 2;

const emptyQuestion = (): QuizQuestion => ({
  canvas: '',
  questionText: '',
  options: [
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false },
  ],
  vocabulary: [{ word: '', meaning: '' }],
});

const hasText = (value: string) => value.trim().length > 0;

/**
 * Creación de una historia en una sola pantalla:
 * arriba los datos (título y palabra de acceso), abajo el editor de preguntas
 * + vocabulario por página. El lienzo de CreativeEditor SDK queda como placeholder.
 */
@Component({
  selector: 'app-story-editor',
  imports: [FormsModule, RouterLink, FormField, Dialog, ShareStory],
  templateUrl: './story-editor.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryEditor implements HasPendingChanges {
  protected readonly urls = URLS;

  private readonly router = inject(Router);
  private readonly stories = inject(StoriesStore);
  private readonly detailsSection = viewChild.required<ElementRef<HTMLElement>>('detailsSection');

  /** Datos de la historia (sección superior). */
  protected readonly details = inject(NonNullableFormBuilder).group({
    title: ['', Validators.required],
    accessWord: ['', [Validators.required, Validators.minLength(10)]],
  });

  protected readonly total = TOTAL_QUESTIONS;
  protected readonly maxWords = MAX_WORDS;
  protected readonly questions: QuizQuestion[] = Array.from(
    { length: TOTAL_QUESTIONS },
    emptyQuestion,
  );

  protected readonly page = signal(1);
  protected readonly current = computed(() => this.questions[this.page() - 1]);
  protected readonly detailsError = signal(false);

  /** Historia ya guardada: se muestra el diálogo para compartirla. */
  protected readonly savedStory = signal<Story | null>(null);

  constructor() {
    warnBeforeUnload(() => this.hasPendingChanges());
  }

  /** Hay avance si se escribió algo (datos o preguntas) y aún no se guardó. */
  hasPendingChanges(): boolean {
    if (this.savedStory()) return false;
    const questionsTouched = this.questions.some(
      (q) =>
        hasText(q.questionText) ||
        q.options.some((o) => hasText(o.text)) ||
        q.vocabulary.some((v) => hasText(v.word) || hasText(v.meaning)),
    );
    return this.details.dirty || questionsTouched;
  }

  protected setCorrect(optionIndex: number): void {
    this.current().options.forEach((option, i) => (option.correct = i === optionIndex));
  }

  protected addWord(): void {
    const vocabulary = this.current().vocabulary;
    if (vocabulary.length < MAX_WORDS) vocabulary.push({ word: '', meaning: '' });
  }

  protected removeWord(): void {
    const vocabulary = this.current().vocabulary;
    if (vocabulary.length > 1) vocabulary.pop();
  }

  protected previous(): void {
    this.page.update((p) => Math.max(p - 1, 1));
  }

  protected next(): void {
    this.page.update((p) => Math.min(p + 1, TOTAL_QUESTIONS));
  }

  protected save(): void {
    if (this.details.invalid) {
      this.details.markAllAsTouched();
      this.detailsError.set(true);
      this.detailsSection().nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.detailsError.set(false);
    // TODO: crear la historia (StoriesService.createStory) y asignarle la actividad
    // con los lienzos exportados (StoriesService.assignActivityToStory).
    const { title, accessWord } = this.details.getRawValue();
    this.savedStory.set(this.stories.add({ title, accessWord }));
  }

  protected goTo(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected startNow(): void {
    const story = this.savedStory();
    if (story) this.goTo(URLS.teacher.session(story.id));
  }
}
