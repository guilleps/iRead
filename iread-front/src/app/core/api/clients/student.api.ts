import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  Attempt,
  AttemptResult,
  AttemptSubmission,
  StoryAccess,
} from '../../../shared/models/student.model';
import { API_CONFIG, publicRequest } from '../api.config';
import {
  AttemptResultResponse,
  AttemptStartResponse,
  StoryAccessResponse,
} from '../dto/student.dto';
import {
  toAttempt,
  toAttemptFinishRequest,
  toAttemptResult,
  toStoryAccess,
} from '../mappers/student.mapper';

/** `/api/student/**` — flujo público del estudiante (sin cuenta). */
@Injectable({ providedIn: 'root' })
export class StudentApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/student`;

  /** 404: el código no existe · 410: la historia ya cerró. */
  access(accessWord: string): Observable<StoryAccess> {
    return this.http
      .post<StoryAccessResponse>(
        `${this.url}/access`,
        { accessWord: accessWord.trim() },
        { context: publicRequest() },
      )
      .pipe(map(toStoryAccess));
  }

  /** Registra al estudiante y devuelve las preguntas (sin las respuestas correctas). */
  startAttempt(accessWord: string, studentName: string): Observable<Attempt> {
    return this.http
      .post<AttemptStartResponse>(
        `${this.storyUrl(accessWord)}/attempts`,
        { studentName: studentName.trim() },
        { context: publicRequest() },
      )
      .pipe(map(toAttempt));
  }

  /** El puntaje lo calcula el backend. */
  finishAttempt(
    accessWord: string,
    attemptId: number,
    submission: AttemptSubmission,
  ): Observable<AttemptResult> {
    return this.http
      .post<AttemptResultResponse>(
        `${this.storyUrl(accessWord)}/attempts/${attemptId}/finish`,
        toAttemptFinishRequest(submission),
        { context: publicRequest() },
      )
      .pipe(map(toAttemptResult));
  }

  private storyUrl(accessWord: string): string {
    return `${this.url}/stories/${encodeURIComponent(accessWord.trim())}`;
  }
}
