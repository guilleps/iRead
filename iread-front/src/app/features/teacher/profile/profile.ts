import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../../core/api/api-error';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { MediaUpload } from '../../../core/media/media-upload.service';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { FormField } from '../../../shared/components/form-field/form-field';
import { Page } from '../../../shared/components/page/page';
import { TeacherProfile } from '../../../shared/models/teacher.model';
import { resizeImage } from '../../../shared/utils/image';
import { applyServerErrors } from '../../../shared/utils/server-errors';

type TeachingType = 'institution' | 'independent';

interface SavedPhoto {
  id: number;
  url: string;
}

const savedPhoto = (profile: TeacherProfile | null): SavedPhoto | null =>
  profile?.photoMediaId && profile.photoUrl
    ? { id: profile.photoMediaId, url: profile.photoUrl }
    : null;

/** Perfil del docente: foto, nombres, institución donde enseña y novedades por correo. */
@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, Page, Avatar, FormField],
  templateUrl: './profile.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Profile {
  protected readonly account = inject(TeacherAccount);
  private readonly uploader = inject(MediaUpload);
  private readonly destroyRef = inject(DestroyRef);
  private savedTimer?: ReturnType<typeof setTimeout>;

  /** Foto guardada que se conserva (null si se quitó). */
  private readonly keptPhoto = signal<SavedPhoto | null>(savedPhoto(this.account.profile()));
  /** Foto nueva elegida: se sube recién al guardar. */
  private readonly pendingPhoto = signal<Blob | null>(null);
  private readonly pendingPreview = signal<string | null>(null);
  protected readonly photo = computed(() => this.pendingPreview() ?? this.keptPhoto()?.url ?? null);

  protected readonly photoError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly saved = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.account.profile()?.name ?? '', [Validators.required, Validators.maxLength(50)]],
    surname: [
      this.account.profile()?.surname ?? '',
      [Validators.required, Validators.maxLength(50)],
    ],
    teachingType: [
      (this.account.profile()?.independent ? 'independent' : 'institution') as TeachingType,
    ],
    institution: [
      this.account.profile()?.institution ?? '',
      [Validators.required, Validators.maxLength(120)],
    ],
    newsletter: [this.account.profile()?.newsletter ?? false],
  });

  constructor() {
    const { teachingType, institution } = this.form.controls;
    // Si es independiente, el campo de institución no aplica (y no se valida).
    const syncInstitution = (type: TeachingType) =>
      type === 'independent' ? institution.disable() : institution.enable();
    syncInstitution(teachingType.value);
    teachingType.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => syncInstitution(type));

    // Vista previa local de la foto elegida (se libera al cambiarla o al salir).
    effect((onCleanup) => {
      const blob = this.pendingPhoto();
      if (!blob) {
        this.pendingPreview.set(null);
        return;
      }
      const url = URL.createObjectURL(blob);
      this.pendingPreview.set(url);
      onCleanup(() => URL.revokeObjectURL(url));
    });

    this.destroyRef.onDestroy(() => clearTimeout(this.savedTimer));
  }

  protected async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;

    this.photoError.set(null);
    try {
      this.pendingPhoto.set(await resizeImage(file));
    } catch (error) {
      this.photoError.set(errorMessage(error, 'No se pudo cargar la imagen.'));
    }
  }

  protected removePhoto(): void {
    this.pendingPhoto.set(null);
    this.keptPhoto.set(null);
    this.photoError.set(null);
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, surname, teachingType, institution, newsletter } = this.form.getRawValue();
    const independent = teachingType === 'independent';

    this.saving.set(true);
    this.saveError.set(null);
    let uploaded: SavedPhoto | null = null;
    try {
      const pending = this.pendingPhoto();
      if (pending) uploaded = await this.uploader.upload(pending);
      const photo = uploaded ?? this.keptPhoto();

      // El backend borra la foto anterior si se reemplazó o quitó.
      await this.account.updateProfile({
        name,
        surname,
        independent,
        institution: independent ? '' : institution,
        photoMediaId: photo?.id ?? null,
        newsletter,
      });
      this.keptPhoto.set(photo);
      this.pendingPhoto.set(null);
      this.form.markAsPristine();
      this.flashSaved();
    } catch (error) {
      // La foto recién subida no llegó a guardarse en el perfil: se descarta.
      if (uploaded) this.uploader.remove(uploaded.id);
      if (!applyServerErrors(this.form, error)) this.saveError.set(errorMessage(error));
    } finally {
      this.saving.set(false);
    }
  }

  private flashSaved(): void {
    this.saved.set(true);
    clearTimeout(this.savedTimer);
    this.savedTimer = setTimeout(() => this.saved.set(false), 3000);
  }
}
