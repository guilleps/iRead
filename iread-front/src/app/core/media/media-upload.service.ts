import { Injectable } from '@angular/core';

const UPLOAD_URL = '/media/files';
const HEALTH_URL = '/media/health';
const HEALTH_TIMEOUT_MS = 3000;

const SERVER_DOWN =
  'El servidor de medios no está corriendo. Inicia la app con "npm start" (o ejecuta "npm run media").';

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ACCEPTED_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

/**
 * Sube imágenes y clips al servidor de medios local (vía proxy `/media`).
 * Usa XMLHttpRequest para poder informar el progreso de subida.
 * TODO: apuntar al endpoint de subida del backend cuando exista.
 */
@Injectable({ providedIn: 'root' })
export class MediaUpload {
  async upload(file: Blob, onProgress?: (ratio: number) => void): Promise<string> {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new Error('El archivo supera el máximo de 500 MB.');
    }
    // Falla rápido y con un mensaje claro si el servidor no está levantado,
    // en vez de dejar la barra de progreso detenida.
    await this.ensureServer();
    return this.send(file, onProgress);
  }

  /** Elimina un archivo subido (sin bloquear si falla). */
  remove(url: string): void {
    if (url.startsWith(`${UPLOAD_URL}/`)) {
      fetch(url, { method: 'DELETE' }).catch(() => {});
    }
  }

  /** Lanza un error con mensaje claro si el servidor de medios no responde. */
  async ensureServer(): Promise<void> {
    try {
      const response = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) });
      if (!response.ok) throw new Error();
    } catch {
      throw new Error(SERVER_DOWN);
    }
  }

  private send(file: Blob, onProgress?: (ratio: number) => void): Promise<string> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', UPLOAD_URL);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      };
      xhr.onload = () => {
        const body = this.parse(xhr.responseText);
        if (xhr.status === 201 && typeof body?.url === 'string') {
          resolve(body.url);
        } else {
          reject(new Error(body?.error ?? SERVER_DOWN));
        }
      };
      xhr.onerror = () => reject(new Error(SERVER_DOWN));
      xhr.onabort = () => reject(new Error('La subida se canceló.'));
      xhr.send(file);
    });
  }

  private parse(text: string): { url?: string; error?: string } | null {
    try {
      return JSON.parse(text) as { url?: string; error?: string };
    } catch {
      return null;
    }
  }
}
