import { Component, computed, inject, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { QuizQuestion } from '../../../shared/models/story.model';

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

/**
 * Editor de preguntas + vocabulario por página (antes body-question).
 * El lienzo de CreativeEditor SDK queda como placeholder para integrarlo después.
 */
@Component({
  selector: 'app-story-editor',
  imports: [FormsModule, RouterLink],
  templateUrl: './story-editor.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryEditor {
  protected readonly urls = URLS;

  private readonly router = inject(Router);

  protected readonly total = TOTAL_QUESTIONS;
  protected readonly maxWords = MAX_WORDS;
  protected readonly questions: QuizQuestion[] = Array.from(
    { length: TOTAL_QUESTIONS },
    emptyQuestion,
  );

  protected readonly page = signal(1);
  protected readonly current = computed(() => this.questions[this.page() - 1]);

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

  protected next(): void {
    this.page.update((p) => Math.min(p + 1, TOTAL_QUESTIONS));
  }

  protected save(): void {
    // TODO: exportar lienzos y asignar la actividad a la historia (StoriesService.assignActivityToStory).
    this.router.navigateByUrl(URLS.teacher.stories);
  }
}
