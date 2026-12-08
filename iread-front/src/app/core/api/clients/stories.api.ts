import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  Availability,
  Story,
  StoryDraft,
  StoryResults,
  StorySummary,
  WaitingRoom,
} from '../../../shared/models/story.model';
import { API_CONFIG } from '../api.config';
import {
  StoryResponse,
  StoryResultsResponse,
  StorySummaryResponse,
  WaitingRoomResponse,
} from '../dto/story.dto';
import {
  toStartStoryRequest,
  toStory,
  toStoryRequest,
  toStoryResults,
  toStorySummary,
  toWaitingRoom,
} from '../mappers/story.mapper';

/** `/api/stories` — historias del docente autenticado. */
@Injectable({ providedIn: 'root' })
export class StoriesApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/stories`;

  list(): Observable<StorySummary[]> {
    return this.http
      .get<StorySummaryResponse[]>(this.url)
      .pipe(map((list) => list.map(toStorySummary)));
  }

  get(id: number): Observable<Story> {
    return this.http.get<StoryResponse>(`${this.url}/${id}`).pipe(map(toStory));
  }

  create(draft: StoryDraft): Observable<Story> {
    return this.http.post<StoryResponse>(this.url, toStoryRequest(draft)).pipe(map(toStory));
  }

  /** Solo si está cerrada y sin respuestas de estudiantes (si no, 409). */
  update(id: number, draft: StoryDraft): Observable<Story> {
    return this.http
      .put<StoryResponse>(`${this.url}/${id}`, toStoryRequest(draft))
      .pipe(map(toStory));
  }

  /** También borra las respuestas y los archivos que solo ella usaba. */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }

  /**
   * Prepara una sesión con un código de acceso nuevo (7 dígitos, único). Volver a llamarlo
   * cambia el código: quienes esperaban con el anterior tienen que volver a entrar.
   */
  prepareSession(id: number): Observable<Story> {
    return this.http.post<StoryResponse>(`${this.url}/${id}/access-code`, null).pipe(map(toStory));
  }

  /** La abre hasta la duración o fecha elegida (si ya está abierta no cambia nada). */
  start(id: number, availability: Availability): Observable<Story> {
    return this.http
      .post<StoryResponse>(`${this.url}/${id}/start`, toStartStoryRequest(availability))
      .pipe(map(toStory));
  }

  close(id: number): Observable<StoryResults> {
    return this.http
      .post<StoryResultsResponse>(`${this.url}/${id}/close`, null)
      .pipe(map(toStoryResults));
  }

  /** Estudiantes que ingresaron su nombre y esperan el inicio (pensado para polling). */
  waitingRoom(id: number): Observable<WaitingRoom> {
    return this.http
      .get<WaitingRoomResponse>(`${this.url}/${id}/waiting-room`)
      .pipe(map(toWaitingRoom));
  }

  results(id: number): Observable<StoryResults> {
    return this.http
      .get<StoryResultsResponse>(`${this.url}/${id}/results`)
      .pipe(map(toStoryResults));
  }

  /** Los resultados en Excel (.xlsx), con las fechas en la zona horaria indicada. */
  exportResults(id: number, timeZone: string): Observable<Blob> {
    return this.http.get(`${this.url}/${id}/results/export`, {
      params: { timeZone },
      responseType: 'blob',
    });
  }

  /** Borra los resultados de las sesiones anteriores (si está en curso, 409). */
  clearResults(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}/results`);
  }
}
