import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Credentials, TeacherRegistration } from '../../../shared/models/teacher.model';
import { AuthenticatedSession } from '../../auth/auth-session';
import { API_CONFIG, publicRequest } from '../api.config';
import { AuthResponse, MessageResponse, RegisterRequest, RegisterResponse } from '../dto/auth.dto';
import { toTeacherProfile } from '../mappers/teacher.mapper';

const toSession = (dto: AuthResponse): AuthenticatedSession => ({
  accessToken: dto.accessToken,
  expiresAt: dto.expiresAt,
  teacher: toTeacherProfile(dto.teacher),
});

/** `/api/auth/**` — registro, confirmación de correo e inicio de sesión (públicos). */
@Injectable({ providedIn: 'root' })
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/auth`;

  /** Crea la cuenta pendiente de confirmar; el backend envía el correo. */
  register(data: TeacherRegistration): Observable<RegisterResponse> {
    const body: RegisterRequest = {
      name: data.name.trim(),
      surname: data.surname.trim(),
      email: data.email.trim(),
      password: data.password,
      acceptTerms: data.acceptTerms,
      newsletter: data.newsletter,
    };
    return this.http.post<RegisterResponse>(`${this.url}/register`, body, {
      context: publicRequest(),
    });
  }

  /** Confirma el correo con el token del enlace y devuelve la sesión iniciada. */
  confirm(token: string): Observable<AuthenticatedSession> {
    return this.http
      .post<AuthResponse>(`${this.url}/confirm`, { token }, { context: publicRequest() })
      .pipe(map(toSession));
  }

  resendConfirmation(email: string): Observable<string> {
    return this.http
      .post<MessageResponse>(
        `${this.url}/resend-confirmation`,
        { email: email.trim() },
        { context: publicRequest() },
      )
      .pipe(map((res) => res.message));
  }

  login({ email, password }: Credentials): Observable<AuthenticatedSession> {
    return this.http
      .post<AuthResponse>(
        `${this.url}/login`,
        { email: email.trim(), password },
        { context: publicRequest() },
      )
      .pipe(map(toSession));
  }
}
