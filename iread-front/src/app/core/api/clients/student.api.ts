import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  Attempt,
  AttemptAnswer,
  AttemptResult,
  AttemptStatus,
  StoryAccess,
} from '../../../shared/models/student.model';
import { API_CONFIG, publicRequest } from '../api.config';
import {
  AttemptJoinRequest,
  AttemptResultResponse,
  AttemptStartResponse,
  AttemptStatusResponse,
  StoryAccessRequest,
  StoryAccessResponse,
} from '../dto/student.dto';
import {
  toAnswerRequest,
  toAttempt,
  toAttemptResult,
  toAttemptStatus,
  toStoryAccess,
} from '../mappers/student.mapper';

/**
 * `/api/student/**` — flujo público del estudiante (sin cuenta), con el código de 7 dígitos:
 * validar código → unirse (sala de espera) → señales de vida → empezar →
 * una respuesta por pregunta → finalizar.
 */
@Injectable({ providedIn: 'root' })
export class StudentApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/student`;
  private readonly options = { context: publicRequest() };

  /** 404: el código no existe · 410: la historia ya cerró. */
  access(accessCode: string): Observable<StoryAccess> {
    const body: StoryAccessRequest = { accessCode };
    return this.http
      .post<StoryAccessResponse>(`${this.url}/access`, body, this.options)
      .pipe(map(toStoryAccess));
  }

  /** Registra al estudiante en la sala de espera (aunque la historia aún no se inicie). */
  join(accessCode: string, studentName: string): Observable<AttemptStatus> {
    const body: AttemptJoinRequest = { studentName: studentName.trim() };
    return this.http
      .post<AttemptStatusResponse>(this.attemptsUrl(accessCode), body, this.options)
      .pipe(map(toAttemptStatus));
  }

  /** Señal de vida; `open` indica si ya puede empezar (410 cuando la historia cerró). */
  heartbeat(accessCode: string, attemptId: number): Observable<AttemptStatus> {
    return this.http
      .post<AttemptStatusResponse>(
        this.attemptUrl(accessCode, attemptId, 'heartbeat'),
        null,
        this.options,
      )
      .pipe(map(toAttemptStatus));
  }

  /** Preguntas de la historia (sin las respuestas correctas). 410 si no está abierta. */
  start(accessCode: string, attemptId: number): Observable<Attempt> {
    return this.http
      .post<AttemptStartResponse>(
        this.attemptUrl(accessCode, attemptId, 'start'),
        null,
        this.options,
      )
      .pipe(map(toAttempt));
  }

  /** Guarda una respuesta en cuanto se da. 410: la historia cerró y ya no acepta respuestas. */
  answer(accessCode: string, attemptId: number, answer: AttemptAnswer): Observable<void> {
    return this.http.post<void>(
      this.attemptUrl(accessCode, attemptId, 'answers'),
      toAnswerRequest(answer),
      this.options,
    );
  }

  /** Termina con lo respondido hasta ahora; el puntaje lo calcula el backend (se puede repetir). */
  finish(accessCode: string, attemptId: number): Observable<AttemptResult> {
    return this.http
      .post<AttemptResultResponse>(
        this.attemptUrl(accessCode, attemptId, 'finish'),
        null,
        this.options,
      )
      .pipe(map(toAttemptResult));
  }

  private attemptsUrl(accessCode: string): string {
    return `${this.url}/stories/${encodeURIComponent(accessCode)}/attempts`;
  }

  private attemptUrl(accessCode: string, attemptId: number, action: string): string {
    return `${this.attemptsUrl(accessCode)}/${attemptId}/${action}`;
  }
}
