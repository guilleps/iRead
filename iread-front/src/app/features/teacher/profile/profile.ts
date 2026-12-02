import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { Avatar } from '../../../shared/components/avatar/avatar';
import { FormField } from '../../../shared/components/form-field/form-field';
import { Page } from '../../../shared/components/page/page';
import { resizeImage } from '../../../shared/utils/image';

type TeachingType = 'institution' | 'independent';

/** Perfil del docente: foto, nombres e institución donde enseña. */
@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, Page, Avatar, FormField],
  templateUrl: './profile.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Profile {
  protected readonly account = inject(TeacherAccount);
  private readonly destroyRef = inject(DestroyRef);
  private savedTimer?: ReturnType<typeof setTimeout>;

  /** Foto pendiente: se aplica al guardar. */
  protected readonly photo = signal<string | null>(this.account.profile()?.photo ?? null);
  protected readonly photoError = signal<string | null>(null);
  protected readonly saved = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.account.profile()?.name ?? '', Validators.required],
    surname: [this.account.profile()?.surname ?? '', Validators.required],
    teachingType: [
      (this.account.profile()?.independent ? 'independent' : 'institution') as TeachingType,
    ],
    institution: [this.account.profile()?.institution ?? '', Validators.required],
  });

  constructor() {
    const { teachingType, institution } = this.form.controls;
    // Si es independiente, el campo de institución no aplica (y no se valida).
    const syncInstitution = (type: TeachingType) =>
      type === 'independent' ? institution.disable() : institution.enable();
    syncInstitution(teachingType.value);
    teachingType.valueChanges.pipe(takeUntilDestroyed()).subscribe((type) => syncInstitution(type));

    this.destroyRef.onDestroy(() => clearTimeout(this.savedTimer));
  }

  protected async onPhotoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // permite volver a elegir el mismo archivo
    if (!file) return;

    this.photoError.set(null);
    try {
      this.photo.set(await resizeImage(file));
    } catch (error) {
      this.photoError.set(error instanceof Error ? error.message : 'No se pudo cargar la imagen.');
    }
  }

  protected removePhoto(): void {
    this.photo.set(null);
    this.photoError.set(null);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { name, surname, teachingType, institution } = this.form.getRawValue();
    const independent = teachingType === 'independent';

    // TODO: guardar en el backend (PATCH del perfil + subida de la foto).
    this.account.update({
      name: name.trim(),
      surname: surname.trim(),
      independent,
      institution: independent ? '' : institution.trim(),
      photo: this.photo(),
    });

    this.saved.set(true);
    clearTimeout(this.savedTimer);
    this.savedTimer = setTimeout(() => this.saved.set(false), 3000);
  }
}
