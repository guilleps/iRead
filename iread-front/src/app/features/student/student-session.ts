import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { hasStatus } from '../../core/api/api-error';
import { StudentApi } from '../../core/api/clients/student.api';
import {
  Attempt,
  AttemptAnswer,
  AttemptResult,
  AttemptStatus,
  StoryAccess,
} from '../../shared/models/student.model';
import { normalizeAccessCode } from '../../shared/utils/access-code';

const STORAGE_KEY = 'iread.student';

interface StudentState {
  /** Código de 7 dígitos de la sesión. */
  accessCode: string;
  name: string;
  /** Resultado de validar el código (título, si ya está abierta...). */
  access: StoryAccess | null;
  /** Participación registrada al ingresar el nombre (sala de espera). */
  attemptId: number | null;
  /** Preguntas recibidas al empezar a responder. */
  attempt: Attempt | null;
  /** Respuestas dadas que aún no llegan al backend (sin conexión): se reenvían en orden. */
  pendingAnswers: AttemptAnswer[];
}

const EMPTY: StudentState = {
  accessCode: '',
  name: '',
  access: null,
  attemptId: null,
  attempt: null,
  pendingAnswers: [],
};

function readStored(): StudentState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<StudentState>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/**
 * Estado del estudiante durante una historia (sin cuenta). Se guarda en sessionStorage
 * para que recargar la página no pierda la participación; se borra al cerrar la pestaña.
 *
 * Flujo: `checkCode` → `join` (sala de espera) → `heartbeat` periódico → `startAttempt` →
 * `saveAnswer` por cada pregunta → `finishAttempt`.
 */
@Injectable({ providedIn: 'root' })
export class StudentSession {
  private readonly api = inject(StudentApi);
  private readonly state = signal<StudentState>(readStored());
  /** Envío de respuestas en curso: se encadenan para no enviarlas dos veces ni desordenadas. */
  private sending: Promise<void> = Promise.resolve();

  readonly accessCode = computed(() => this.state().accessCode);
  readonly name = computed(() => this.state().name);
  readonly access = computed(() => this.state().access);
  readonly attemptId = computed(() => this.state().attemptId);
  readonly attempt = computed(() => this.state().attempt);
  /** Ya está registrado en la sala de espera. */
  readonly hasJoined = computed(() => this.attemptId() !== null);
  /** Hay respuestas guardadas solo en este dispositivo (sin conexión). */
  readonly hasPendingAnswers = computed(() => this.state().pendingAnswers.length > 0);

  constructor() {
    effect(() => {
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.state()));
      } catch {
        // Storage no disponible: el estado vive solo en memoria.
      }
    });
  }

  /** Valida el código (404: no existe · 410: ya cerró). Empieza una participación nueva. */
  async checkCode(code: string): Promise<StoryAccess> {
    const accessCode = normalizeAccessCode(code);
    const access = await firstValueFrom(this.api.access(accessCode));
    this.state.set({ ...EMPTY, accessCode, access, name: this.name() });
    return access;
  }

  /** Registra al estudiante con su nombre: desde ahora el docente lo ve en la sala de espera. */
  async join(name: string): Promise<AttemptStatus> {
    const status = await firstValueFrom(this.api.join(this.accessCode(), name));
    this.state.update((s) => ({
      ...s,
      name: status.studentName,
      attemptId: status.attemptId,
      attempt: null,
      pendingAnswers: [],
    }));
    return status;
  }

  /**
   * Señal de vida desde la sala de espera. Si el backend ya no tiene la participación
   * (la borró tras mucho tiempo sin señales), vuelve a registrarlo con el mismo nombre.
   */
  async heartbeat(): Promise<AttemptStatus> {
    try {
      return await firstValueFrom(this.api.heartbeat(this.accessCode(), this.requireAttemptId()));
    } catch (error) {
      if (hasStatus(error, 404)) return this.join(this.name());
      throw error;
    }
  }

  /** Mientras responde: `false` si la historia ya cerró (por tiempo o porque el docente la terminó). */
  async isStillOpen(): Promise<boolean> {
    try {
      const status = await firstValueFrom(
        this.api.heartbeat(this.accessCode(), this.requireAttemptId()),
      );
      return status.open;
    } catch (error) {
      if (hasStatus(error, 410)) return false;
      throw error;
    }
  }

  /** Recibe las preguntas (sin las respuestas correctas) cuando la historia ya está abierta. */
  async startAttempt(): Promise<Attempt> {
    const attempt = await firstValueFrom(
      this.api.start(this.accessCode(), this.requireAttemptId()),
    );
    this.state.update((s) => ({ ...s, attempt }));
    return attempt;
  }

  /**
   * Registra la respuesta (la pantalla avanza aunque no haya conexión) y la envía al backend.
   * Rechaza con 410 si la historia ya cerró: esa respuesta no cuenta.
   */
  saveAnswer(answer: AttemptAnswer): Promise<void> {
    this.state.update((s) => ({
      ...s,
      attempt: s.attempt && {
        ...s.attempt,
        answeredQuestionIds: [...s.attempt.answeredQuestionIds, answer.questionId],
      },
      pendingAnswers: [...s.pendingAnswers, answer],
    }));
    return this.sendPendingAnswers();
  }

  /**
   * Envía en orden las respuestas pendientes. Si falla la conexión quedan para el próximo intento;
   * si el backend ya no las acepta (cerró, terminó...) se descartan.
   */
  sendPendingAnswers(): Promise<void> {
    const run = this.sending.catch(() => undefined).then(() => this.sendQueue());
    this.sending = run;
    return run;
  }

  /** Termina con lo respondido (lo que falta queda vacío). El puntaje lo calcula el backend. */
  async finishAttempt(): Promise<AttemptResult> {
    const attempt = this.attempt();
    if (!attempt) throw new Error('No hay una participación en curso.');
    try {
      await this.sendPendingAnswers();
    } catch (error) {
      // Si la historia cerró, igual se finaliza con lo que sí llegó.
      if (!hasStatus(error, 410)) throw error;
    }
    return firstValueFrom(this.api.finish(this.accessCode(), attempt.attemptId));
  }

  /** Al salir: la próxima historia empieza de cero (se conserva el nombre). */
  reset(): void {
    this.state.set({ ...EMPTY, name: this.name() });
  }

  private async sendQueue(): Promise<void> {
    for (let next = this.state().pendingAnswers[0]; next; next = this.state().pendingAnswers[0]) {
      try {
        await firstValueFrom(this.api.answer(this.accessCode(), this.requireAttemptId(), next));
        this.dropPending(1);
      } catch (error) {
        if (hasStatus(error, 400)) {
          this.dropPending(1); // respuesta inválida: no tiene sentido reenviarla
        } else if (hasStatus(error, 404, 409, 410)) {
          this.dropPending(this.state().pendingAnswers.length); // ya no se aceptan respuestas
          throw error;
        } else {
          throw error; // sin conexión o error del servidor: se reintenta luego
        }
      }
    }
  }

  private dropPending(count: number): void {
    this.state.update((s) => ({ ...s, pendingAnswers: s.pendingAnswers.slice(count) }));
  }

  private requireAttemptId(): number {
    const id = this.attemptId();
    if (id === null) throw new Error('Aún no ingresaste a la sala de espera.');
    return id;
  }
}
