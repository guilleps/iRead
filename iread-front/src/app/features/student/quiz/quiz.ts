import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { URLS } from '../../../core/routing/app-paths';
import { MediaView } from '../../../shared/components/media-view/media-view';
import { StoriesStore } from '../../../shared/data/stories.store';
import { QUIZ_MOCK } from '../../../shared/mocks/data.mock';
import { ConsultedWord } from '../../../shared/models/story.model';
import { formatRemaining, hasExpired, remainingMs } from '../../../shared/utils/availability';
import { StudentSession } from '../student-session';

const SECONDS_PER_QUESTION = 300;
/** Escala de calificación (vigesimal): se reparte entre las preguntas de la historia. */
const MAX_SCORE = 20;
const LETTERS = 'ABCDEFGHIJ';

/** Desarrollo de la historia por parte del estudiante (antes body-interaccion). */
@Component({
  selector: 'app-quiz',
  imports: [RouterLink, MediaView],
  templateUrl: './quiz.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Quiz {
  protected readonly urls = URLS;
  protected readonly letters = LETTERS;

  private readonly session = inject(StudentSession);
  private readonly stories = inject(StoriesStore);
  private readonly accessWord = this.session.accessWord();

  // TODO: obtener la historia y sus preguntas del backend (StoriesService.getAllActivities).
  /** Historia del código ingresado (se lee "en vivo" por si el docente la cierra). */
  protected readonly story = computed(() => this.stories.findByAccessWord(this.accessWord));
  /** Preguntas de la historia; si no tiene, las de ejemplo. */
  protected readonly questions = this.story()?.questions ?? QUIZ_MOCK;
  protected readonly title = this.story()?.title ?? 'Historia de ejemplo';
  protected readonly studentName = this.session.name;

  protected readonly index = signal(0);
  protected readonly selected = signal<number | null>(null);
  protected readonly openHelp = signal<number | null>(null);
  protected readonly correct = signal(0);
  protected readonly counter = signal(SECONDS_PER_QUESTION);
  protected readonly completed = signal(false);
  /** La historia cerró (plazo vencido o el docente la terminó) antes de acabar. */
  protected readonly timeUp = signal(false);
  protected readonly consultedWords = signal<ConsultedWord[]>([]);
  private readonly now = signal(Date.now());

  protected readonly question = computed(() => this.questions[this.index()]);
  /** Palabra de ayuda desplegada en la pregunta actual. */
  protected readonly openEntry = computed(() => {
    const i = this.openHelp();
    return i === null ? null : (this.question().vocabulary[i] ?? null);
  });
  protected readonly isLast = computed(() => this.index() === this.questions.length - 1);
  protected readonly progress = computed(() =>
    Math.round((this.index() / this.questions.length) * 100),
  );
  protected readonly points = computed(
    () => Math.round(((this.correct() * MAX_SCORE) / this.questions.length) * 10) / 10,
  );
  protected readonly maxPoints = MAX_SCORE;
  protected readonly incorrect = computed(() => this.questions.length - this.correct());
  protected readonly scorePercent = computed(() => (this.points() / MAX_SCORE) * 100);
  /** Mensaje del resultado según cuántas acertó. */
  protected readonly resultMessage = computed(() => {
    const correct = this.correct();
    const incorrect = this.incorrect();
    if (incorrect === 0) return '¡Eres asombroso';
    if (correct === 0) return '¡Para la próxima';
    if (correct >= incorrect) return '¡Sigue así';
    return '¡No te rindas';
  });

  /** Tiempo de la pregunta en mm:ss. */
  protected readonly clock = computed(() => {
    const s = Math.max(0, this.counter());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  /** Tiempo hasta que la historia cierra (null si no tiene plazo en curso). */
  protected readonly availability = computed(() => {
    const ms = remainingMs(this.story(), this.now());
    return ms === null ? null : formatRemaining(ms);
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.completed()) return;
      this.now.set(Date.now());
      if (hasExpired(this.story(), this.now())) {
        this.timeUp.set(true);
        this.finish();
        return;
      }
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
      this.finish();
      return;
    }

    this.index.update((i) => i + 1);
    this.selected.set(null);
    this.openHelp.set(null);
    this.counter.set(SECONDS_PER_QUESTION);
  }

  private finish(): void {
    // TODO: enviar resultado y palabras consultadas al backend (StudentService.completeActivity).
    this.completed.set(true);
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
