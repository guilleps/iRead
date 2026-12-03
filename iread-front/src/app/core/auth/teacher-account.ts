import { computed, inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  Credentials,
  TeacherProfileChanges,
  TeacherRegistration,
} from '../../shared/models/teacher.model';
import { AuthApi } from '../api/clients/auth.api';
import { TeacherApi } from '../api/clients/teacher.api';
import { AuthSession } from './auth-session';

/**
 * Cuenta del docente: lo que usan las pantallas (registro, login, perfil, header).
 * Orquesta {@link AuthApi}/{@link TeacherApi} y guarda el resultado en {@link AuthSession}.
 * Los métodos devuelven promesas; los errores llegan como `ApiError`.
 */
@Injectable({ providedIn: 'root' })
export class TeacherAccount {
  private readonly session = inject(AuthSession);
  private readonly authApi = inject(AuthApi);
  private readonly teacherApi = inject(TeacherApi);

  readonly profile = this.session.teacher;
  readonly isSignedIn = this.session.isAuthenticated;
  readonly fullName = computed(() => {
    const p = this.profile();
    return p ? `${p.name} ${p.surname}`.trim() : '';
  });
  readonly firstName = computed(() => this.profile()?.name.split(' ')[0] ?? '');
  readonly isProfileComplete = computed(() => {
    const p = this.profile();
    return !!p && (p.independent || !!p.institution.trim());
  });

  /** Crea la cuenta; queda pendiente hasta confirmar el correo. Devuelve el correo usado. */
  async register(data: TeacherRegistration): Promise<string> {
    const { email } = await firstValueFrom(this.authApi.register(data));
    return email;
  }

  /** Confirma el correo con el token del enlace e inicia la sesión. */
  async confirm(token: string): Promise<void> {
    this.session.start(await firstValueFrom(this.authApi.confirm(token)));
  }

  /** Devuelve el mensaje del backend (no revela si el correo existe). */
  resendConfirmation(email: string): Promise<string> {
    return firstValueFrom(this.authApi.resendConfirmation(email));
  }

  async signIn(credentials: Credentials): Promise<void> {
    this.session.start(await firstValueFrom(this.authApi.login(credentials)));
  }

  /** Trae el perfil actualizado (y valida que el token siga sirviendo). */
  async refresh(): Promise<void> {
    if (!this.isSignedIn()) return;
    this.session.updateTeacher(await firstValueFrom(this.teacherApi.me()));
  }

  async updateProfile(changes: TeacherProfileChanges): Promise<void> {
    this.session.updateTeacher(await firstValueFrom(this.teacherApi.updateMe(changes)));
  }

  /** El token es stateless: basta con olvidarlo. */
  signOut(): void {
    this.session.clear();
  }
}
