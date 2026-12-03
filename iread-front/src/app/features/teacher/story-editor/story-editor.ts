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
import { ApiError, errorMessage } from '../../../core/api/api-error';
import { MediaUpload } from '../../../core/media/media-upload.service';
import { URLS } from '../../../core/routing/app-paths';
import { ActionButton } from '../../../shared/components/action-button/action-button';
import { ConfirmService } from '../../../shared/components/confirm-dialog/confirm.service';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FormField } from '../../../shared/components/form-field/form-field';
import { ShareStory } from '../../../shared/components/share-story/share-story';
import { HasPendingChanges, warnBeforeUnload } from '../../../shared/guards/pending-changes.guard';
import {
  DEFAULT_COVER,
  QuizQuestion,
  Story,
  StoryMedia,
  StoryMode,
} from '../../../shared/models/story.model';
import {
  DEFAULT_DURATION_HOURS,
  DURATION_PRESETS,
  formatDuration,
  MAX_DURATION_HOURS,
  MIN_DURATION_HOURS,
} from '../../../shared/utils/availability';
import { StoriesStore } from '../data/stories.store';
import { ImageSlot } from './image-slot/image-slot';
import { VideoSlot } from './video-slot/video-slot';

/** Una historia necesita al menos 2 preguntas. */
export const MIN_QUESTIONS = 2;
/** Tope razonable para mantener la navegación manejable. */
export const MAX_QUESTIONS = 20;
/** Cada pregunta tiene entre 2 y 10 respuestas. */
export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 10;
/** Mismos límites que `StoryRequest` del backend. */
export const MAX_TITLE = 60;
export const MIN_ACCESS_WORD = 5;
export const MAX_ACCESS_WORD = 30;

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

/** Lista para guardar: pregunta escrita, todas sus respuestas escritas y una correcta. */
const isComplete = (q: QuizQuestion) =>
  hasText(q.questionText) &&
  q.options.every((o) => hasText(o.text)) &&
  q.options.filter((o) => o.correct).length === 1;

/**
 * Crear o editar una historia en una sola pantalla:
 * arriba los datos (título y palabra de acceso), abajo, por cada pregunta,
 * su imagen o video (según el tipo) + la pregunta y sus respuestas.
 * Al guardar se elige (opcionalmente) la imagen de portada.
 *
 * Archivos: lo subido en esta sesión y descartado (reemplazado, quitado o sin guardar)
 * se borra en el backend. Lo que ya tenía la historia lo limpia el backend al guardarla
 * (así cancelar una edición no rompe nada).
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
    title: ['', [Validators.required, Validators.maxLength(MAX_TITLE)]],
    accessWord: [
      '',
      [
        Validators.required,
        Validators.minLength(MIN_ACCESS_WORD),
        Validators.maxLength(MAX_ACCESS_WORD),
      ],
    ],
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

  protected readonly maxTitle = MAX_TITLE;
  protected readonly minAccessWord = MIN_ACCESS_WORD;
  protected readonly maxAccessWord = MAX_ACCESS_WORD;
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
  /** Pregunta incompleta que impide guardar (número, desde 1). */
  protected readonly incompleteQuestion = signal<number | null>(null);

  /** Portada opcional (null = imagen por defecto). Se elige al guardar. */
  protected readonly cover = signal<StoryMedia | null>(null);
  protected readonly defaultCover = DEFAULT_COVER;
  protected readonly coverDialogOpen = signal(false);
  protected readonly coverBusy = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string[] | null>(null);

  /** Historia ya guardada: se muestra el diálogo para compartirla. */
  protected readonly savedStory = signal<Story | null>(null);

  /** Archivos subidos en esta sesión y aún no guardados en la historia (por id). */
  private readonly uploadedIds = new Set<number>();
  /** Estado inicial, para saber si hay cambios sin guardar. */
  private initialSnapshot = '';

  constructor() {
    warnBeforeUnload(() => this.hasPendingChanges());
    inject(DestroyRef).onDestroy(() => {
      // Se salió sin guardar: lo subido en esta sesión queda huérfano.
      if (!this.savedStory()) this.uploadedIds.forEach((id) => this.uploader.remove(id));
    });
  }

  ngOnInit(): void {
    const story = this.story();
    if (story) {
      this.details.reset({
        title: story.title,
        accessWord: story.accessWord,
        durationHours: story.durationHours,
      });
      if (story.questions.length) {
        this.questions.set(structuredClone(story.questions));
      }
      this.cover.set(story.cover);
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

    if (question.media) this.discardMedia(question.media);
    this.questions.update((list) => list.filter((_, i) => i !== index));
    this.page.set(Math.min(index + 1, this.total()));
  }

  protected setMedia(media: StoryMedia | null): void {
    const previous = this.current().media;
    this.current().media = media;
    this.trackMedia(previous, media);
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

  /** Valida los datos y las preguntas y abre el paso de portada (opcional). */
  protected save(): void {
    if (this.details.invalid) {
      this.details.markAllAsTouched();
      this.detailsError.set(true);
      this.detailsSection().nativeElement.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      return;
    }
    this.detailsError.set(false);

    const incomplete = this.questions().findIndex((q) => !isComplete(q));
    if (incomplete >= 0) {
      this.page.set(incomplete + 1);
      this.incompleteQuestion.set(incomplete + 1);
      return;
    }
    this.incompleteQuestion.set(null);
    this.saveError.set(null);
    this.coverDialogOpen.set(true);
  }

  protected setDuration(hours: number): void {
    const control = this.details.controls.durationHours;
    control.setValue(hours);
    control.markAsDirty();
  }

  protected setCover(media: StoryMedia | null): void {
    const previous = this.cover();
    this.cover.set(media);
    this.trackMedia(previous, media);
  }

  /** Guarda la historia (nueva o editada) con la portada elegida o la por defecto. */
  protected async confirmSave(): Promise<void> {
    const { title, accessWord, durationHours } = this.details.getRawValue();
    const draft = {
      title,
      accessWord,
      durationHours: Number(durationHours),
      mode: this.mode(),
      cover: this.cover(),
      questions: this.questions(),
    };
    const editing = this.story();

    this.saving.set(true);
    this.saveError.set(null);
    try {
      const saved = editing
        ? await this.stories.update(editing.id, draft)
        : await this.stories.create(draft);
      // Ya son parte de la historia: no se descartan al salir.
      this.uploadedIds.clear();
      this.coverDialogOpen.set(false);
      this.savedStory.set(saved);
    } catch (error) {
      // 409: palabra de acceso en uso, o la historia está en curso / ya tiene respuestas.
      const fields = error instanceof ApiError ? error.fieldMessages : [];
      this.saveError.set(fields.length ? fields : [errorMessage(error)]);
    } finally {
      this.saving.set(false);
    }
  }

  protected goTo(url: string): void {
    this.router.navigateByUrl(url);
  }

  protected startNow(): void {
    const story = this.savedStory();
    if (story) this.goTo(URLS.teacher.session(story.id));
  }

  // --- Archivos ---------------------------------------------------------------

  /** `next` siempre viene de una subida recién hecha (o es null al quitar). */
  private trackMedia(previous: StoryMedia | null, next: StoryMedia | null): void {
    if (next) this.uploadedIds.add(next.id);
    if (previous && previous.id !== next?.id) this.discardMedia(previous);
  }

  /** Lo subido en esta sesión se borra ya; lo que era de la historia lo limpia el backend al guardar. */
  private discardMedia(media: StoryMedia): void {
    if (this.uploadedIds.delete(media.id)) this.uploader.remove(media.id);
  }

  private snapshot(): string {
    return JSON.stringify({ questions: this.questions(), cover: this.cover()?.id ?? null });
  }
}
