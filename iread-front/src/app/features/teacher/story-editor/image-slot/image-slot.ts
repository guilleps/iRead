import { Component, effect, inject, input, model, output, signal } from '@angular/core';
import { errorMessage } from '../../../../core/api/api-error';
import { ACCEPTED_IMAGE_TYPES, MediaUpload } from '../../../../core/media/media-upload.service';
import { FileDrop } from '../../../../shared/components/file-drop/file-drop';
import { MediaView } from '../../../../shared/components/media-view/media-view';
import { StoryMedia } from '../../../../shared/models/story.model';

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

/** Imagen de una pregunta (modo "con imágenes"): subir, reemplazar o quitar. */
@Component({
  selector: 'app-image-slot',
  imports: [FileDrop, MediaView],
  host: { class: 'block' },
  template: `
    @if (media(); as current) {
      <app-media-view [media]="current" />
      <div class="mt-3 flex gap-2">
        <label class="btn btn-outline btn-sm cursor-pointer">
          Reemplazar
          <input type="file" class="sr-only" [accept]="accept" (change)="onReplace($event)" />
        </label>
        <button type="button" class="btn btn-sm text-red-600 hover:bg-red-50" (click)="clear()">
          Quitar
        </button>
      </div>
    } @else if (progress() === null) {
      <app-file-drop
        [accept]="accept"
        title="Arrastra una imagen o haz clic para elegirla"
        hint="JPG, PNG, WebP o GIF · máximo 20 MB"
        (picked)="upload($event)"
      />
    }

    @if (progress(); as value) {
      <div class="mt-3" role="status">
        <p class="mb-1 text-sm text-gray-600">Subiendo imagen… {{ (value * 100).toFixed(0) }}%</p>
        <div class="h-2 overflow-hidden rounded-full bg-gray-200">
          <div class="h-full bg-brand-orange transition-all" [style.width.%]="value * 100"></div>
        </div>
      </div>
    }
    @if (error(); as message) {
      <p class="mt-3 text-sm font-medium text-red-600" role="alert">{{ message }}</p>
    }
  `,
})
export class ImageSlot {
  readonly media = input<StoryMedia | null>(null);
  readonly mediaChange = output<StoryMedia | null>();
  /** `true` mientras se sube (el editor bloquea cambiar de pregunta). */
  readonly busy = model(false);

  private readonly uploader = inject(MediaUpload);

  protected readonly accept = ACCEPTED_IMAGE_TYPES.join(',');
  protected readonly progress = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => this.busy.set(this.progress() !== null));
  }

  protected async upload(file: File): Promise<void> {
    this.error.set(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      this.error.set('El archivo debe ser una imagen JPG, PNG, WebP o GIF.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      this.error.set('La imagen supera el máximo de 20 MB.');
      return;
    }

    this.progress.set(0.01);
    try {
      const media = await this.uploader.upload(file, (ratio) =>
        this.progress.set(Math.max(ratio, 0.01)),
      );
      this.mediaChange.emit(media);
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo subir la imagen.'));
    } finally {
      this.progress.set(null);
    }
  }

  protected onReplace(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (file) this.upload(file);
  }

  protected clear(): void {
    this.error.set(null);
    this.mediaChange.emit(null);
  }
}
