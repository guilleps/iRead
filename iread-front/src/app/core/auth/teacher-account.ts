import { computed, effect, Injectable, signal } from '@angular/core';
import { TeacherProfile, TeacherRegistration } from '../../shared/models/teacher.model';

const PROFILES_KEY = 'iread.teacher.profiles';
const SESSION_KEY = 'iread.teacher.session';

type ProfilesByEmail = Record<string, TeacherProfile>;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage no disponible o lleno: la app sigue funcionando en memoria.
  }
}

/**
 * Cuenta del docente (simulada en el cliente).
 *
 * Guarda los perfiles por correo y la sesión actual en localStorage, de modo que
 * al cerrar sesión y volver a entrar con el mismo correo se recupera el perfil.
 * TODO: reemplazar por AuthService + API cuando exista el backend.
 */
@Injectable({ providedIn: 'root' })
export class TeacherAccount {
  private readonly profiles = signal<ProfilesByEmail>(readStorage(PROFILES_KEY, {}));
  private readonly sessionEmail = signal<string | null>(readStorage(SESSION_KEY, null));

  readonly profile = computed<TeacherProfile | null>(() => {
    const email = this.sessionEmail();
    return email ? (this.profiles()[email] ?? null) : null;
  });

  readonly isSignedIn = computed(() => this.profile() !== null);
  readonly fullName = computed(() => {
    const p = this.profile();
    return p ? `${p.name} ${p.surname}`.trim() : '';
  });
  readonly firstName = computed(() => this.profile()?.name.split(' ')[0] ?? '');
  readonly isProfileComplete = computed(() => {
    const p = this.profile();
    return !!p && !!p.surname && (p.independent || !!p.institution.trim());
  });

  constructor() {
    effect(() => writeStorage(PROFILES_KEY, this.profiles()));
    effect(() => writeStorage(SESSION_KEY, this.sessionEmail()));
  }

  /** TODO: llamar al endpoint de registro. */
  register({ name, surname, email }: TeacherRegistration): void {
    const key = normalizeEmail(email);
    const previous = this.profiles()[key];
    this.profiles.update((all) => ({
      ...all,
      [key]: {
        institution: previous?.institution ?? '',
        independent: previous?.independent ?? false,
        photo: previous?.photo ?? null,
        name: name.trim(),
        surname: surname.trim(),
        email: key,
      },
    }));
    this.sessionEmail.set(key);
  }

  /**
   * TODO: autenticar contra el backend.
   * Si el correo no tiene perfil guardado, se crea uno básico para completar en "Mi perfil".
   */
  signIn(email: string): void {
    const key = normalizeEmail(email);
    if (!this.profiles()[key]) {
      this.profiles.update((all) => ({
        ...all,
        [key]: {
          name: 'Docente',
          surname: '',
          email: key,
          institution: '',
          independent: false,
          photo: null,
        },
      }));
    }
    this.sessionEmail.set(key);
  }

  update(changes: Partial<Omit<TeacherProfile, 'email'>>): void {
    const current = this.profile();
    if (!current) return;
    this.profiles.update((all) => ({ ...all, [current.email]: { ...current, ...changes } }));
  }

  signOut(): void {
    this.sessionEmail.set(null);
  }
}
