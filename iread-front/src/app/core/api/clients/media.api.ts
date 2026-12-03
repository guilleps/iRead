import { HttpClient, HttpEventType } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { filter, map, Observable } from 'rxjs';
import { StoryMedia } from '../../../shared/models/story.model';
import { API_CONFIG } from '../api.config';
import { MediaResponse } from '../dto/media.dto';
import { toStoryMedia } from '../mappers/media.mapper';

/** Avance de una subida: primero `progress` (0–1) y al final `done` con el archivo guardado. */
export type UploadEvent = { type: 'progress'; ratio: number } | { type: 'done'; media: StoryMedia };

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

/** `/api/media` — imágenes y videos del docente. */
@Injectable({ providedIn: 'root' })
export class MediaApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/media`;

  upload(file: Blob): Observable<UploadEvent> {
    const name = file instanceof File ? file.name : `archivo.${EXTENSIONS[file.type] ?? 'bin'}`;
    const body = new FormData();
    body.append('file', file, name);

    return this.http
      .post<MediaResponse>(this.url, body, { reportProgress: true, observe: 'events' })
      .pipe(
        filter(
          (event) =>
            event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response,
        ),
        map((event): UploadEvent => {
          if (event.type === HttpEventType.Response) {
            return { type: 'done', media: toStoryMedia(event.body!) };
          }
          return { type: 'progress', ratio: event.total ? event.loaded / event.total : 0 };
        }),
      );
  }

  /** Solo para archivos que ninguna historia usa (el backend responde 409 si alguna lo usa). */
  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
