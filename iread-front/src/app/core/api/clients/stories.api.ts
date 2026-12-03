import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { Story, StoryDraft, StoryResults, StorySummary } from '../../../shared/models/story.model';
import { API_CONFIG } from '../api.config';
import { StoryResponse, StoryResultsResponse, StorySummaryResponse } from '../dto/story.dto';
import { toStory, toStoryRequest, toStoryResults, toStorySummary } from '../mappers/story.mapper';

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

  /** La abre durante `durationHours` (si ya está abierta no cambia nada). */
  start(id: number): Observable<Story> {
    return this.http.post<StoryResponse>(`${this.url}/${id}/start`, null).pipe(map(toStory));
  }

  close(id: number): Observable<StoryResults> {
    return this.http
      .post<StoryResultsResponse>(`${this.url}/${id}/close`, null)
      .pipe(map(toStoryResults));
  }

  results(id: number): Observable<StoryResults> {
    return this.http
      .get<StoryResultsResponse>(`${this.url}/${id}/results`)
      .pipe(map(toStoryResults));
  }
}
