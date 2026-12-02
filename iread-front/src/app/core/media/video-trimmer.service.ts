import { Injectable, signal } from '@angular/core';
import type { FFmpeg } from '@ffmpeg/ffmpeg';

/** Archivos de FFmpeg copiados a /ffmpeg desde node_modules (ver angular.json → assets). */
const assetUrl = (path: string) => new URL(path, document.baseURI).href;

/**
 * Recorta videos en el navegador con FFmpeg.wasm (no sube el video completo).
 * FFmpeg (~30 MB) se descarga solo la primera vez que se recorta.
 */
@Injectable({ providedIn: 'root' })
export class VideoTrimmer {
  /** Progreso del recorte en curso, de 0 a 1. */
  readonly progress = signal(0);

  private ffmpeg?: Promise<FFmpeg>;
  /** El último video de origen queda cargado para recortar varias preguntas sin releerlo. */
  private loadedSource?: { file: File; name: string };

  async trim(source: File, start: number, end: number): Promise<Blob> {
    if (end - start < 0.5) throw new Error('El tramo debe durar al menos medio segundo.');

    const ffmpeg = await this.load();
    const input = await this.writeSource(ffmpeg, source);
    const output = 'clip.mp4';
    this.progress.set(0);

    // Re-codifica (ultrafast) para que el corte sea exacto y no dependa de los keyframes.
    const code = await ffmpeg.exec([
      '-ss',
      start.toFixed(3),
      '-i',
      input,
      '-t',
      (end - start).toFixed(3),
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      '26',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      output,
    ]);
    if (code !== 0) throw new Error('No se pudo recortar el video. Prueba con otro formato (MP4).');

    try {
      const data = (await ffmpeg.readFile(output)) as Uint8Array;
      this.progress.set(1);
      return new Blob([new Uint8Array(data)], { type: 'video/mp4' });
    } finally {
      await ffmpeg.deleteFile(output).catch(() => {});
    }
  }

  private load(): Promise<FFmpeg> {
    this.ffmpeg ??= (async () => {
      const { FFmpeg } = await import('@ffmpeg/ffmpeg');
      const ffmpeg = new FFmpeg();
      ffmpeg.on('progress', ({ progress }) =>
        this.progress.set(Math.min(1, Math.max(0, progress))),
      );
      await ffmpeg.load({
        coreURL: assetUrl('ffmpeg/core/ffmpeg-core.js'),
        wasmURL: assetUrl('ffmpeg/core/ffmpeg-core.wasm'),
        classWorkerURL: assetUrl('ffmpeg/worker/worker.js'),
      });
      return ffmpeg;
    })().catch((error) => {
      this.ffmpeg = undefined; // permite reintentar
      throw error;
    });
    return this.ffmpeg;
  }

  private async writeSource(ffmpeg: FFmpeg, file: File): Promise<string> {
    if (this.loadedSource?.file === file) return this.loadedSource.name;
    if (this.loadedSource) await ffmpeg.deleteFile(this.loadedSource.name).catch(() => {});

    const extension = file.name.match(/\.[a-z0-9]+$/i)?.[0] ?? '.mp4';
    const name = `source${extension}`;
    await ffmpeg.writeFile(name, new Uint8Array(await file.arrayBuffer()));
    this.loadedSource = { file, name };
    return name;
  }
}
