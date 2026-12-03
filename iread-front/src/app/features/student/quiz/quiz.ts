import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { MediaView } from '../../../shared/components/media-view/media-view';
import { ConsultedWord } from '../../../shared/models/story.model';
import { AttemptAnswer, AttemptResult } from '../../../shared/models/student.model';
import { formatRemaining, hasExpired, remainingMs } from '../../../shared/utils/availability';
import { StudentSession } from '../student-session';

const SECONDS_PER_QUESTION = 300;
const LETTERS = 'ABCDEFGHIJ';

/**
 * Desarrollo de la historia por parte del estudiante (antes body-interaccion).
 * Las preguntas llegan sin la respuesta correcta: el puntaje lo calcula el backend al enviar.
 */
@Component({
  selector: 'app-quiz',
  imports: [MediaView],
  templateUrl: './quiz.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Quiz {
  protected readonly letters = LETTERS;

  private readonly session = inject(StudentSession);
  private readonly router = inject(Router);
  /** El guard garantiza que hay una participación registrada. */
  private readonly attempt = this.session.attempt()!;

  protected readonly title = this.attempt.story.title;
  protected readonly questions = this.attempt.story.questions;
  protected readonly studentName = this.attempt.studentName;

  protected readonly index = signal(0);
  /** Opción elegida en la pregunta actual (id). */
  protected readonly selected = signal<number | null>(null);
  protected readonly openHelp = signal<number | null>(null);
  protected readonly counter = signal(SECONDS_PER_QUESTION);
  /** Respuestas dadas hasta ahora (una por pregunta). */
  private readonly answers = signal<AttemptAnswer[]>([]);
  protected readonly consultedWords = signal<ConsultedWord[]>([]);
  /** La historia cerró (plazo vencido o el docente la terminó) antes de acabar. */
  protected readonly timeUp = signal(false);
  private readonly now = signal(Date.now());

  /** Ya respondió todo: se envía al backend. */
  protected readonly completed = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly result = signal<AttemptResult | null>(null);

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
  protected readonly scorePercent = computed(() => {
    const r = this.result();
    return r ? (r.score / r.maxScore) * 100 : 0;
  });
  /** Mensaje del resultado según cuántas acertó. */
  protected readonly resultMessage = computed(() => {
    const r = this.result();
    if (!r) return '';
    if (r.incorrectCount === 0) return '¡Eres asombroso';
    if (r.correctCount === 0) return '¡Para la próxima';
    if (r.correctCount >= r.incorrectCount) return '¡Sigue así';
    return '¡No te rindas';
  });

  /** Tiempo de la pregunta en mm:ss. */
  protected readonly clock = computed(() => {
    const s = Math.max(0, this.counter());
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  /** Tiempo hasta que la historia cierra (null si no tiene plazo). */
  protected readonly availability = computed(() => {
    const ms = remainingMs(this.attempt.story.closesAt, this.now());
    return ms === null ? null : formatRemaining(ms);
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.completed()) return;
      this.now.set(Date.now());
      if (hasExpired(this.attempt.story.closesAt, this.now())) {
        this.timeUp.set(true);
        this.complete();
        return;
      }
      this.counter.update((s) => s - 1);
      if (this.counter() <= 0) this.next();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected select(optionId: number): void {
    this.selected.set(optionId);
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

  /** Guarda la respuesta (o "sin responder" si se acabó el tiempo) y avanza. */
  protected next(): void {
    this.answers.update((list) => [
      ...list,
      { questionId: this.question().id, optionId: this.selected() },
    ]);

    if (this.isLast()) {
      this.complete();
      return;
    }
    this.index.update((i) => i + 1);
    this.selected.set(null);
    this.openHelp.set(null);
    this.counter.set(SECONDS_PER_QUESTION);
  }

  /** Envía las respuestas. Las preguntas que no llegó a ver cuentan como no respondidas. */
  protected async submit(): Promise<void> {
    this.submitting.set(true);
    this.submitError.set(null);
    try {
      this.result.set(
        await this.session.finishAttempt({
          answers: this.answers(),
          consultedWords: this.consultedWords(),
          timeUp: this.timeUp(),
        }),
      );
    } catch (error) {
      // 410: cerró hace más de 2 minutos · 409: ya se enviaron.
      this.submitError.set(
        hasStatus(error, 410)
          ? 'La historia cerró y ya no se pueden enviar respuestas.'
          : errorMessage(error),
      );
    } finally {
      this.submitting.set(false);
    }
  }

  protected exit(): void {
    this.session.reset();
    this.router.navigateByUrl(URLS.student.access);
  }

  private complete(): void {
    this.completed.set(true);
    this.submit();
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
