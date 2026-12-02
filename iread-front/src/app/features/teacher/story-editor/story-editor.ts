import {
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import {
  FormsModule,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { MediaUpload } from '../../../core/media/media-upload.service';
import { URLS } from '../../../core/routing/app-paths';
import { ActionButton } from '../../../shared/components/action-button/action-button';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FormField } from '../../../shared/components/form-field/form-field';
import { ShareStory } from '../../../shared/components/share-story/share-story';
import { DEFAULT_COVER, StoriesStore, storyMediaUrls } from '../../../shared/data/stories.store';
import { HasPendingChanges, warnBeforeUnload } from '../../../shared/guards/pending-changes.guard';
import { QuizQuestion, Story, StoryMedia, StoryMode } from '../../../shared/models/story.model';
import {
  DEFAULT_DURATION_HOURS,
  DURATION_PRESETS,
  formatDuration,
  MAX_DURATION_HOURS,
  MIN_DURATION_HOURS,
} from '../../../shared/utils/availability';
import { ImageSlot } from './image-slot/image-slot';
import { VideoSlot } from './video-slot/video-slot';

/** Una historia necesita al menos 2 preguntas. */
export const MIN_QUESTIONS = 2;
/** Tope razonable para mantener la navegación manejable. */
export const MAX_QUESTIONS = 20;
/** Cada pregunta tiene entre 2 y 10 respuestas. */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;

const emptyQuestion = (): QuizQuestion => ({
  media: null,
  questionText: '',
  options: [
    { text: '', correct: true },
    { text: '', correct: false },
    { text: '', correct: false },
    { text: '', correct: false },
  ],
  // Las historias con imágenes o videos no usan vocabulario.
  vocabulary: [],
});

const hasText = (value: string) => value.trim().length > 0;

/** La pregunta tiene algo escrito o un medio asignado. */
const hasContent = (q: QuizQuestion) =>
  !!q.media || hasText(q.questionText) || q.options.some((o) => hasText(o.text));

/**
 * Crear o editar una historia en una sola pantalla:
 * arriba los datos (título y palabra de acceso), abajo, por cada pregunta,
 * su imagen o video (según el tipo) + la pregunta y sus respuestas.
 * Al guardar se elige (opcionalmente) la imagen de portada.
 *
 * Archivos: lo subido en esta sesión se borra si se descarta; lo que ya tenía
 * la historia solo se borra al guardar (así cancelar una edición no rompe nada).
 */
@Component({
  selector: 'app-story-editor',
  imports: [
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    FormField,
    Dialog,
    ShareStory,
    ImageSlot,
    VideoSlot,
    ActionButton,
  ],
  templateUrl: './story-editor.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StoryEditor implements HasPendingChanges, OnInit {
  protected readonly urls = URLS;

  /** Tipo de historia nueva (de `data.mode` de la ruta). */
  readonly routeMode = input<StoryMode | undefined>(undefined, { alias: 'mode' });
  /** Historia a editar (resuelta por `storyResolver`); vacío al crear. */
  readonly story = input<Story | undefined>(undefined);

  protected readonly isEdit = computed(() => !!this.story());
  protected readonly mode = computed<StoryMode>(
    () => this.story()?.mode ?? this.routeMode() ?? 'images',
  );
  protected readonly mediaLabel = computed(() => (this.mode() === 'videos' ? 'video' : 'imagen'));
  /** Video completo elegido para recortar; se comparte entre todas las preguntas. */
  protected readonly videoSource = signal<File | null>(null);
  /** Hay una subida/recorte en curso: no se puede cambiar de pregunta ni guardar. */
  protected readonly mediaBusy = signal(false);

  private readonly router = inject(Router);
  private readonly stories = inject(StoriesStore);
  private readonly confirm = inject(ConfirmService);
  private readonly uploader = inject(MediaUpload);
  private readonly detailsSection = viewChild.required<ElementRef<HTMLElement>>('detailsSection');

  /** Datos de la historia (sección superior). */
  protected readonly details = inject(NonNullableFormBuilder).group({
    title: ['', Validators.required],
    accessWord: ['', [Validators.required, Validators.minLength(10)]],
    /** Horas que la historia queda abierta desde que se inicia (máx. 2 días). */
    durationHours: [
      DEFAULT_DURATION_HOURS,
      [Validators.required, Validators.min(MIN_DURATION_HOURS), Validators.max(MAX_DURATION_HOURS)],
    ],
  });
  protected readonly durationPresets = DURATION_PRESETS;
  protected readonly formatDuration = formatDuration;
  protected readonly minDuration = MIN_DURATION_HOURS;
  protected readonly maxDuration = MAX_DURATION_HOURS;

  protected readonly minQuestions = MIN_QUESTIONS;
  protected readonly maxQuestions = MAX_QUESTIONS;
  protected readonly minOptions = MIN_OPTIONS;
  protected readonly maxOptions = MAX_OPTIONS;
  /** Preguntas de la historia: el docente puede agregar o quitar (mínimo 2). */
  protected readonly questions = signal<QuizQuestion[]>(
    Array.from({ length: MIN_QUESTIONS }, emptyQuestion),
  );
  protected readonly total = computed(() => this.questions().length);

  protected readonly page = signal(1);
  protected readonly current = computed(() => this.questions()[this.page() - 1]);
  protected readonly detailsError = signal(false);

  /** Portada opcional (null = imagen por defecto). Se elige al guardar. */
  protected readonly cover = signal<string | null>(null);
  protected readonly coverMedia = computed<StoryMedia | null>(() => {
    const url = this.cover();
    return url ? { kind: 'image', url } : null;
  });
  protected readonly defaultCover = DEFAULT_COVER;
  protected readonly coverDialogOpen = signal(false);
  protected readonly coverBusy = signal(false);

  /** Historia ya guardada: se muestra el diálogo para compartirla. */
  protected readonly savedStory = signal<Story | null>(null);

  // --- Seguimiento de archivos ------------------------------------------------
  /** Archivos que ya tenía la historia al abrir el editor. */
  private readonly originalUrls = new Set<string>();
  /** Archivos subidos en esta sesión (se borran si no se guarda). */
  private readonly uploadedUrls = new Set<string>();
  /** Archivos originales reemplazados o quitados (se borran al guardar). */
  private readonly urlsToDelete = new Set<string>();
  /** Estado inicial, para saber si hay cambios sin guardar. */
  private initialSnapshot = '';

  constructor() {
    warnBeforeUnload(() => this.hasPendingChanges());
    inject(DestroyRef).onDestroy(() => {
      // Se salió sin guardar: lo subido en esta sesión queda huérfano.
      if (!this.savedStory()) this.uploadedUrls.forEach((url) => this.uploader.remove(url));
    });
  }

  ngOnInit(): void {
    const story = this.story();
    if (story) {
      this.details.reset({
        title: story.title,
        accessWord: story.accessWord,
        durationHours: story.durationHours ?? DEFAULT_DURATION_HOURS,
      });
      if (story.questions?.length) {
        this.questions.set(structuredClone(story.questions));
      }
      this.cover.set(story.imgPreview === DEFAULT_COVER ? null : story.imgPreview);
      storyMediaUrls(story).forEach((url) => this.originalUrls.add(url));
    }
    this.initialSnapshot = this.snapshot();
  }

  /** Hay cambios respecto a cómo se abrió el editor y aún no se guardaron. */
  hasPendingChanges(): boolean {
    if (this.savedStory()) return false;
    return this.details.dirty || this.snapshot() !== this.initialSnapshot;
  }

  // --- Preguntas --------------------------------------------------------------

  protected addQuestion(): void {
    if (this.total() >= MAX_QUESTIONS) return;
    this.questions.update((list) => [...list, emptyQuestion()]);
    this.page.set(this.total());
  }

  protected async removeQuestion(): Promise<void> {
    if (this.total() <= MIN_QUESTIONS) return;
    const index = this.page() - 1;
    const question = this.questions()[index];

    if (
      hasContent(question) &&
      !(await this.confirm.ask({
        title: `¿Eliminar la pregunta ${index + 1}?`,
        message: 'Se perderá lo que escribiste en ella y su imagen o video.',
        cancelLabel: 'Conservar',
        confirmLabel: 'Eliminar',
        danger: true,
      }))
    ) {
      return;
    }

    if (question.media) this.discardMedia(question.media.url);
    this.questions.update((list) => list.filter((_, i) => i !== index));
    this.page.set(Math.min(index + 1, this.total()));
  }

  protected setMedia(media: StoryMedia | null): void {
    const previous = this.current().media?.url ?? null;
    this.current().media = media;
    this.trackMedia(previous, media?.url ?? null);
  }

  protected setCorrect(optionIndex: number): void {
    this.current().options.forEach((option, i) => (option.correct = i === optionIndex));
  }

  protected addOption(): void {
    const options = this.current().options;
    if (options.length < MAX_OPTIONS) options.push({ text: '', correct: false });
  }

  protected removeOption(optionIndex: number): void {
    const options = this.current().options;
    if (options.length <= MIN_OPTIONS) return;
    const [removed] = options.splice(optionIndex, 1);
    // Siempre debe quedar una respuesta correcta.
    if (removed.correct) options[0].correct = true;
  }

  protected previous(): void {
    this.page.update((p) => Math.max(p - 1, 1));
  }

  protected next(): void {
    this.page.update((p) => Math.min(p + 1, this.total()));
  }

  // --- Guardar ----------------------------------------------------------------

  /** Valida los datos y abre el paso de portada (opcional). */
  protected save(): void {
    if (this.details.invalid) {
      this.details.markAllAsTouched();
      this.detailsError.set(true);
      this.detailsSection().nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.detailsError.set(false);
    this.coverDialogOpen.set(true);
  }

  protected setDuration(hours: number): void {
    const control = this.details.controls.durationHours;
    control.setValue(hours);
    control.markAsDirty();
  }

  protected setCover(media: StoryMedia | null): void {
    const previous = this.cover();
    this.cover.set(media?.url ?? null);
    this.trackMedia(previous, media?.url ?? null);
  }

  /** Guarda la historia (nueva o editada) con la portada elegida o la por defecto. */
  protected confirmSave(): void {
    // TODO: crear/actualizar la historia en el backend (StoriesService).
    const { title, accessWord, durationHours } = this.details.getRawValue();
    const data = {
      title,
      accessWord,
      durationHours,
      mode: this.mode(),
      questions: this.questions(),
      cover: this.cover(),
    };
    const editing = this.story();
    const saved = editing ? this.stories.update(editing.id, data) : this.stories.add(data);

    this.urlsToDelete.forEach((url) => this.uploader.remove(url));
    this.urlsToDelete.clear();
    this.uploadedUrls.clear();
    this.coverDialogOpen.set(false);
    this.savedStory.set(saved);
  }

  protected goTo(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected startNow(): void {
    const story = this.savedStory();
    if (story) this.goTo(URLS.teacher.session(story.id));
  }

  // --- Archivos ---------------------------------------------------------------

  private trackMedia(previous: string | null, next: string | null): void {
    if (next && !this.originalUrls.has(next)) this.uploadedUrls.add(next);
    if (previous && previous !== next) this.discardMedia(previous);
  }

  private discardMedia(url: string): void {
    if (this.uploadedUrls.delete(url)) {
      this.uploader.remove(url); // nunca se guardó: se borra ya
    } else if (this.originalUrls.has(url)) {
      this.urlsToDelete.add(url); // era de la historia: se borra al guardar
    }
  }

  private snapshot(): string {
    return JSON.stringify({ questions: this.questions(), cover: this.cover() });
  }
}
