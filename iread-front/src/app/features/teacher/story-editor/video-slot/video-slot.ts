import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ACCEPTED_VIDEO_TYPES, MediaUpload } from '../../../../core/media/media-upload.service';
import { VideoTrimmer } from '../../../../core/media/video-trimmer.service';
import { FileDrop } from '../../../../shared/components/file-drop/file-drop';
import { MediaView } from '../../../../shared/components/media-view/media-view';
import { VideoPlayer } from '../../../../shared/components/video-player/video-player';
import { StoryMedia } from '../../../../shared/models/story.model';

type Tab = 'upload' | 'trim';

/** Largo sugerido del primer tramo al cargar un video completo (segundos). */
const DEFAULT_SEGMENT = 15;

const formatTime = (seconds: number) => {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = (safe % 60).toFixed(1).padStart(4, '0');
  return `${minutes}:${rest}`;
};

/**
 * Video de una pregunta (modo "con videos"). Dos formas:
 * - Subir un clip ya recortado.
 * - Recortar un tramo (inicio → fin) de un video completo con FFmpeg.wasm.
 *   El video completo NO se sube: solo el tramo recortado.
 *
 * `source` (video completo) es compartido por todas las preguntas del editor,
 * así el docente lo elige una vez y marca un tramo por pregunta.
 */
@Component({
  selector: 'app-video-slot',
  imports: [FileDrop, MediaView, VideoPlayer],
  templateUrl: './video-slot.html',
  host: { class: 'block' },
})
export class VideoSlot {
  readonly media = input<StoryMedia | null>(null);
  readonly mediaChange = output<StoryMedia | null>();
  /** Video completo elegido para recortar (compartido entre preguntas). */
  readonly source = model<File | null>(null);
  /** `true` mientras se recorta o sube (el editor bloquea cambiar de pregunta). */
  readonly busy = model(false);

  private readonly uploader = inject(MediaUpload);
  private readonly trimmer = inject(VideoTrimmer);
  private readonly player = viewChild<VideoPlayer>('player');

  protected readonly accept = ACCEPTED_VIDEO_TYPES.join(',');
  protected readonly formatTime = formatTime;
  protected readonly tab = signal<Tab>('upload');

  protected readonly sourceUrl = signal<string | null>(null);
  protected readonly start = signal(0);
  protected readonly end = signal(0);
  protected readonly duration = computed(() => this.player()?.duration() ?? 0);
  protected readonly segmentLength = computed(() => Math.max(0, this.end() - this.start()));
  protected readonly segmentValid = computed(
    () => this.duration() > 0 && this.segmentLength() >= 0.5,
  );

  /** Tarea en curso (recorte o subida). */
  protected readonly task = signal<'trim' | 'upload' | null>(null);
  protected readonly uploadProgress = signal(0);
  protected readonly taskLabel = computed(() => {
    if (this.task() === 'upload') {
      return `Subiendo clip… ${(this.uploadProgress() * 100).toFixed(0)}%`;
    }
    const progress = this.trimmer.progress();
    return progress > 0
      ? `Recortando… ${(progress * 100).toFixed(0)}%`
      : 'Preparando el recortador (solo la primera vez puede tardar)…';
  });
  protected readonly taskProgress = computed(() =>
    this.task() === 'upload' ? this.uploadProgress() : this.trimmer.progress(),
  );
  protected readonly error = signal<string | null>(null);
  private readonly previewing = signal(false);

  constructor() {
    effect(() => this.busy.set(this.task() !== null));

    // URL temporal del video completo (se libera al cambiarlo o al salir).
    effect((onCleanup) => {
      const file = this.source();
      if (!file) {
        this.sourceUrl.set(null);
        return;
      }
      const url = URL.createObjectURL(file);
      this.sourceUrl.set(url);
      this.start.set(0);
      this.end.set(0);
      onCleanup(() => URL.revokeObjectURL(url));
    });

    // Al conocer la duración, propone un primer tramo.
    effect(() => {
      const duration = this.duration();
      if (duration > 0 && this.end() === 0) {
        this.end.set(Math.min(duration, DEFAULT_SEGMENT));
      }
    });

    // "Ver tramo": se detiene al llegar al fin.
    effect(() => {
      const player = this.player();
      if (player && this.previewing() && player.currentTime() >= this.end()) {
        player.pause();
        this.previewing.set(false);
      }
    });
  }

  // --- Subir clip -------------------------------------------------------------

  protected async uploadClip(file: File): Promise<void> {
    if (!this.isVideo(file)) return;
    await this.uploadAndUse(file);
  }

  // --- Recortar ---------------------------------------------------------------

  protected chooseSource(file: File): void {
    if (this.isVideo(file)) this.source.set(file);
  }

  protected setStart(value: number): void {
    this.start.set(Math.min(Math.max(0, value), Math.max(0, this.end() - 0.5)));
  }

  protected setEnd(value: number): void {
    this.end.set(Math.max(Math.min(this.duration(), value), this.start() + 0.5));
  }

  protected markStart(): void {
    this.setStart(this.player()?.currentTime() ?? 0);
  }

  protected markEnd(): void {
    this.setEnd(this.player()?.currentTime() ?? 0);
  }

  protected previewSegment(): void {
    const player = this.player();
    if (!player) return;
    player.seek(this.start());
    player.play();
    this.previewing.set(true);
  }

  protected async trimAndUse(): Promise<void> {
    const file = this.source();
    if (!file || !this.segmentValid()) return;
    this.error.set(null);
    this.player()?.pause();
    this.task.set('trim');
    try {
      // Antes de recortar (puede tardar), confirma que luego se podrá subir.
      await this.uploader.ensureServer();
      const clip = await this.trimmer.trim(file, this.start(), this.end());
      const used = await this.uploadAndUse(clip);
      if (used) {
        // Propone el siguiente tramo a continuación del recién usado.
        const length = this.segmentLength();
        this.start.set(this.end());
        this.end.set(Math.min(this.duration(), this.end() + length));
      }
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo recortar el video.');
      this.task.set(null);
    }
  }

  // --- Común ------------------------------------------------------------------

  protected clear(): void {
    this.error.set(null);
    this.mediaChange.emit(null);
  }

  private async uploadAndUse(file: Blob): Promise<boolean> {
    this.task.set('upload');
    this.uploadProgress.set(0);
    try {
      const url = await this.uploader.upload(file, (ratio) => this.uploadProgress.set(ratio));
      this.mediaChange.emit({ kind: 'video', url });
      return true;
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'No se pudo subir el clip.');
      return false;
    } finally {
      this.task.set(null);
    }
  }

  private isVideo(file: File): boolean {
    if (ACCEPTED_VIDEO_TYPES.includes(file.type)) {
      this.error.set(null);
      return true;
    }
    this.error.set('El archivo debe ser un video MP4, WebM o MOV.');
    return false;
  }

  protected percent(seconds: number): number {
    return this.duration() ? (seconds / this.duration()) * 100 : 0;
  }
}
