import { computed, effect, Injectable, signal } from '@angular/core';
import { TeacherProfile } from '../../shared/models/teacher.model';

const STORAGE_KEY = 'iread.auth';
/** setTimeout no admite más de ~24,8 días. */
const MAX_TIMER_MS = 2_147_483_647;

/** Sesión del docente tras confirmar su cuenta o iniciar sesión. */
export interface AuthenticatedSession {
  accessToken: string;
  /** ISO-8601: el token deja de servir a esta hora. */
  expiresAt: string;
  teacher: TeacherProfile;
}

const isExpired = (session: AuthenticatedSession, now = Date.now()) =>
  !(Date.parse(session.expiresAt) > now);

function readStored(): AuthenticatedSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const session = raw ? (JSON.parse(raw) as AuthenticatedSession) : null;
    return session?.accessToken && !isExpired(session) ? session : null;
  } catch {
    return null;
  }
}

function writeStored(session: AuthenticatedSession | null): void {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage no disponible: la sesión dura lo que la pestaña.
  }
}

/**
 * Único lugar donde vive el token JWT. Se guarda en localStorage (sin cookies por ahora)
 * y se descarta solo al vencer. No hace peticiones: de eso se encarga {@link TeacherAccount}.
 */
@Injectable({ providedIn: 'root' })
export class AuthSession {
  private readonly state = signal<AuthenticatedSession | null>(readStored());

  readonly token = computed(() => this.state()?.accessToken ?? null);
  readonly teacher = computed(() => this.state()?.teacher ?? null);
  readonly isAuthenticated = computed(() => this.state() !== null);

  constructor() {
    effect(() => writeStored(this.state()));

    // Al vencer el token se cierra la sesión sin esperar a que el backend responda 401.
    effect((onCleanup) => {
      const session = this.state();
      if (!session) return;
      const ms = Date.parse(session.expiresAt) - Date.now();
      const timer = setTimeout(() => this.clear(), Math.min(Math.max(ms, 0), MAX_TIMER_MS));
      onCleanup(() => clearTimeout(timer));
    });
  }

  start(session: AuthenticatedSession): void {
    this.state.set(isExpired(session) ? null : session);
  }

  updateTeacher(teacher: TeacherProfile): void {
    this.state.update((session) => (session ? { ...session, teacher } : session));
  }

  clear(): void {
    this.state.set(null);
  }
}
