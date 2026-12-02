import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { MediaView } from '../../../shared/components/media-view/media-view';
import { StoriesStore } from '../../../shared/data/stories.store';
import { QUIZ_MOCK } from '../../../shared/mocks/data.mock';
import { ConsultedWord } from '../../../shared/models/story.model';
import { StudentSession } from '../student-session';

const SECONDS_PER_QUESTION = 300;
/** Escala de calificación (vigesimal): se reparte entre las preguntas de la historia. */
const MAX_SCORE = 20;

/** Desarrollo de la historia por parte del estudiante (antes body-interaccion). */
@Component({
  selector: 'app-quiz',
  imports: [RouterLink, MediaView],
  templateUrl: './quiz.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Quiz {
  protected readonly urls = URLS;

  // TODO: obtener las preguntas del backend (StoriesService.getAllActivities).
  private readonly session = inject(StudentSession);
  /** Preguntas de la historia del código ingresado; si no tiene, las de ejemplo. */
  protected readonly questions =
    inject(StoriesStore).findByAccessWord(this.session.accessWord())?.questions ?? QUIZ_MOCK;
  protected readonly studentName = this.session.name;
  /** Las historias con imágenes o videos no tienen vocabulario: se oculta la columna de ayudas. */
  protected readonly hasVocabulary = computed(() =>
    this.questions.some((q) => q.vocabulary.length > 0),
  );

  protected readonly index = signal(0);
  protected readonly selected = signal<number | null>(null);
  protected readonly openHelp = signal<number | null>(null);
  protected readonly correct = signal(0);
  protected readonly counter = signal(SECONDS_PER_QUESTION);
  protected readonly completed = signal(false);
  protected readonly consultedWords = signal<ConsultedWord[]>([]);

  protected readonly question = computed(() => this.questions[this.index()]);
  protected readonly isLast = computed(() => this.index() === this.questions.length - 1);
  protected readonly progress = computed(() => (this.index() / this.questions.length) * 100);
  protected readonly points = computed(
    () => Math.round(((this.correct() * MAX_SCORE) / this.questions.length) * 10) / 10,
  );
  protected readonly maxPoints = MAX_SCORE;
  protected readonly incorrect = computed(() => this.questions.length - this.correct());

  constructor() {
    const timer = setInterval(() => {
      if (this.completed()) return;
      this.counter.update((s) => s - 1);
      if (this.counter() <= 0) this.next();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected select(optionIndex: number): void {
    this.selected.set(optionIndex);
  }

  protected toggleHelp(helpIndex: number): void {
    if (this.openHelp() === helpIndex) {
      this.openHelp.set(null);
      return;
    }
    this.openHelp.set(helpIndex);
    const word = this.question().vocabulary[helpIndex]?.word;
    if (word) this.registerConsult(word);
  }

  protected next(): void {
    const chosen = this.selected();
    if (chosen !== null && this.question().options[chosen]?.correct) {
      this.correct.update((c) => c + 1);
    }

    if (this.isLast()) {
      // TODO: enviar resultado y palabras consultadas al backend (StudentService.completeActivity).
      this.completed.set(true);
      return;
    }

    this.index.update((i) => i + 1);
    this.selected.set(null);
    this.openHelp.set(null);
    this.counter.set(SECONDS_PER_QUESTION);
  }

  private registerConsult(word: string): void {
    this.consultedWords.update((list) => {
      const found = list.find((item) => item.word === word);
      return found
        ? list.map((item) => (item === found ? { ...item, count: item.count + 1 } : item))
        : [...list, { word, count: 1 }];
    });
  }
}
