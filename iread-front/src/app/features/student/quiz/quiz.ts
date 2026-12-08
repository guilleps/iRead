import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { tileColor } from '../../../shared/components/code-tiles/code-tiles';
import { IreadLoader } from '../../../shared/components/iread-loader/iread-loader';
import { MediaView } from '../../../shared/components/media-view/media-view';
import { ConsultedWord } from '../../../shared/models/story.model';
import { AttemptResult } from '../../../shared/models/student.model';
import { formatRemaining, hasExpired, remainingMs } from '../../../shared/utils/availability';
import { createPolling } from '../../../shared/utils/polling';
import { StudentSession } from '../student-session';

const SECONDS_PER_QUESTION = 300;
const LETTERS = 'ABCDEFGHIJ';
/** Cada cuánto se comprueba que la historia siga abierta (el docente puede terminarla antes). */
export const QUIZ_CHECK_MS = 5000;

/**
 * Desarrollo de la historia por parte del estudiante (antes body-interaccion).
 * Las preguntas llegan sin la respuesta correcta; cada respuesta se guarda en el backend en
 * cuanto se da. Si la historia cierra (por tiempo o porque el docente la terminó), ya no puede
 * seguir: se finaliza con lo respondido y el resto queda vacío.
 */
@Component({
  selector: 'app-quiz',
  imports: [MediaView, IreadLoader],
  templateUrl: './quiz.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Quiz implements OnInit {
  protected readonly letters = LETTERS;
  protected readonly tileColor = tileColor;

  private readonly session = inject(StudentSession);
  private readonly router = inject(Router);
  /** El guard garantiza que hay una participación registrada. */
  private readonly attempt = this.session.attempt()!;

  protected readonly title = this.attempt.story.title;
  protected readonly questions = this.attempt.story.questions;
  protected readonly studentName = this.attempt.studentName;

  /** Al recargar la página se retoma desde la primera pregunta sin responder. */
  protected readonly index = signal(
    Math.min(this.attempt.answeredQuestionIds.length, this.questions.length - 1),
  );
  /** Opción elegida en la pregunta actual (id). */
  protected readonly selected = signal<number | null>(null);
  protected readonly openHelp = signal<number | null>(null);
  protected readonly counter = signal(SECONDS_PER_QUESTION);
  /** Palabras de ayuda consultadas en la pregunta actual (se envían con su respuesta). */
  private readonly questionWords = signal<ConsultedWord[]>([]);
  /** La historia cerró (plazo vencido o el docente la terminó) antes de acabar. */
  protected readonly timeUp = signal(false);
  /** Problema pasajero al guardar (sin conexión): las respuestas se reenvían solas. */
  protected readonly notice = signal<string | null>(null);
  private readonly now = signal(Date.now());

  /** Ya terminó (respondió todo o la historia cerró): se pide el resultado al backend. */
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
  /** Una ficha por pregunta: primero las acertadas, luego las falladas y las sin responder. */
  protected readonly resultTiles = computed(() => {
    const r = this.result();
    if (!r) return [];
    return [
      ...Array<'ok'>(r.correctCount).fill('ok'),
      ...Array<'bad'>(r.incorrectCount).fill('bad'),
      ...Array<'none'>(r.unansweredCount).fill('none'),
    ];
  });
  /** Mensaje del resultado según cuántas acertó. */
  protected readonly resultMessage = computed(() => {
    const r = this.result();
    if (!r) return '';
    const missed = r.incorrectCount + r.unansweredCount;
    if (missed === 0) return '¡Eres asombroso';
    if (r.correctCount === 0) return '¡Para la próxima';
    if (r.correctCount >= missed) return '¡Sigue así';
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

  /** Comprueba que siga abierta y reenvía las respuestas que no llegaron. */
  private readonly watch = createPolling(() => this.checkStillOpen(), {
    intervalMs: QUIZ_CHECK_MS,
  });

  constructor() {
    const timer = setInterval(() => {
      if (this.completed()) return;
      this.now.set(Date.now());
      if (hasExpired(this.attempt.story.closesAt, this.now())) {
        this.closed();
        return;
      }
      this.counter.update((s) => s - 1);
      if (this.counter() <= 0) this.next();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  ngOnInit(): void {
    // Recargó después de responder la última pregunta: solo falta el resultado.
    if (this.attempt.answeredQuestionIds.length >= this.questions.length) {
      this.complete();
      return;
    }
    this.watch.start(false);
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
    if (this.completed()) return;
    const answer = {
      questionId: this.question().id,
      optionId: this.selected(),
      consultedWords: this.questionWords(),
    };
    // Primero se registra (así el resultado ya la incluye) y luego avanza la pantalla.
    this.session.saveAnswer(answer).then(
      () => this.notice.set(null),
      (error) => this.handleSaveError(error),
    );
    if (this.isLast()) {
      this.complete();
      return;
    }
    this.index.update((i) => i + 1);
    this.selected.set(null);
    this.openHelp.set(null);
    this.questionWords.set([]);
    this.counter.set(SECONDS_PER_QUESTION);
  }

  /** Pide el resultado: el backend lo calcula con lo que llegó a responder. */
  protected async submit(): Promise<void> {
    this.submitting.set(true);
    this.submitError.set(null);
    try {
      this.result.set(await this.session.finishAttempt());
    } catch (error) {
      this.submitError.set(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }

  protected exit(): void {
    this.session.reset();
    this.router.navigateByUrl(URLS.student.access);
  }

  /** La historia cerró: ya no puede seguir respondiendo. */
  private closed(): void {
    if (this.completed()) return;
    this.timeUp.set(true);
    this.complete();
  }

  private complete(): void {
    this.completed.set(true);
    this.watch.stop();
    this.submit();
  }

  private async checkStillOpen(): Promise<void> {
    try {
      if (this.session.hasPendingAnswers()) await this.session.sendPendingAnswers();
      this.notice.set(null);
      if (!(await this.session.isStillOpen())) this.closed();
    } catch (error) {
      this.handleSaveError(error);
    }
  }

  private handleSaveError(error: unknown): void {
    if (hasStatus(error, 410)) {
      this.closed();
    } else if (!this.completed()) {
      this.notice.set('Sin conexión: tus respuestas se enviarán en cuanto vuelva.');
    }
  }

  private registerConsult(word: string): void {
    this.questionWords.update((list) => {
      const found = list.find((item) => item.word === word);
      return found
        ? list.map((item) => (item === found ? { ...item, count: item.count + 1 } : item))
        : [...list, { word, count: 1 }];
    });
  }
}
