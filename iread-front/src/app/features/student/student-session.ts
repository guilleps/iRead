import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { StudentApi } from '../../core/api/clients/student.api';
import {
  Attempt,
  AttemptResult,
  AttemptSubmission,
  StoryAccess,
} from '../../shared/models/student.model';

const STORAGE_KEY = 'iread.student';

interface StudentState {
  accessWord: string;
  name: string;
  /** Resultado de validar el código (título, si ya está abierta...). */
  access: StoryAccess | null;
  /** Participación registrada en el backend (con sus preguntas). */
  attempt: Attempt | null;
}

const EMPTY: StudentState = { accessWord: '', name: '', access: null, attempt: null };

function readStored(): StudentState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as StudentState) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

/**
 * Estado del estudiante durante una historia (sin cuenta). Se guarda en sessionStorage
 * para que recargar la página no pierda la participación; se borra al cerrar la pestaña.
 */
@Injectable({ providedIn: 'root' })
export class StudentSession {
  private readonly api = inject(StudentApi);
  private readonly state = signal<StudentState>(readStored());

  readonly accessWord = computed(() => this.state().accessWord);
  readonly name = computed(() => this.state().name);
  readonly access = computed(() => this.state().access);
  readonly attempt = computed(() => this.state().attempt);
  /** Ya validó el código e ingresó su nombre: puede pasar a la sala de espera. */
  readonly hasJoined = computed(() => !!this.accessWord() && !!this.name());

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
    const accessWord = code.trim();
    const access = await firstValueFrom(this.api.access(accessWord));
    this.state.set({ ...EMPTY, accessWord, access, name: this.name() });
    return access;
  }

  setName(name: string): void {
    this.state.update((s) => ({ ...s, name: name.trim(), attempt: null }));
  }

  /** Vuelve a consultar si el docente ya la inició (sala de espera). */
  async refreshAccess(): Promise<StoryAccess> {
    const access = await firstValueFrom(this.api.access(this.accessWord()));
    this.state.update((s) => ({ ...s, access }));
    return access;
  }

  /** Registra al estudiante y recibe las preguntas (sin las respuestas correctas). */
  async startAttempt(): Promise<Attempt> {
    const attempt = await firstValueFrom(this.api.startAttempt(this.accessWord(), this.name()));
    this.state.update((s) => ({ ...s, attempt }));
    return attempt;
  }

  /** Envía las respuestas; el puntaje lo calcula el backend. */
  finishAttempt(submission: AttemptSubmission): Promise<AttemptResult> {
    const attempt = this.attempt();
    if (!attempt) return Promise.reject(new Error('No hay una participación en curso.'));
    return firstValueFrom(this.api.finishAttempt(this.accessWord(), attempt.attemptId, submission));
  }

  /** Al salir: la próxima historia empieza de cero (se conserva el nombre). */
  reset(): void {
    this.state.set({ ...EMPTY, name: this.name() });
  }
}
