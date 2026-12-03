import { inject, Injectable } from '@angular/core';
import { MediaApi } from '../api/clients/media.api';
import { StoryMedia } from '../../shared/models/story.model';

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
/** Mismo límite que `spring.servlet.multipart.max-file-size` del backend. */
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

/**
 * Sube imágenes y clips al backend (`POST /api/media`) informando el avance.
 * Devuelve el archivo guardado (`id` para la historia, `url` para mostrarlo).
 */
@Injectable({ providedIn: 'root' })
export class MediaUpload {
  private readonly api = inject(MediaApi);

  upload(file: Blob, onProgress?: (ratio: number) => void): Promise<StoryMedia> {
    if (file.size > MAX_UPLOAD_BYTES) {
      return Promise.reject(new Error('El archivo supera el máximo de 500 MB.'));
    }
    return new Promise((resolve, reject) => {
      this.api.upload(file).subscribe({
        next: (event) => (event.type === 'done' ? resolve(event.media) : onProgress?.(event.ratio)),
        error: reject,
      });
    });
  }

  /** Descarta un archivo que ninguna historia llegó a usar (sin bloquear si falla). */
  remove(id: number): void {
    this.api.remove(id).subscribe({ error: () => {} });
  }
}
