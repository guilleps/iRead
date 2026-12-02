import { Component, inject } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { FormField } from '../../../shared/components/form-field/form-field';
import { Page } from '../../../shared/components/page/page';

/** Paso 1 de creación: título y palabra de acceso (antes body-id-title). */
@Component({
  selector: 'app-story-create',
  imports: [ReactiveFormsModule, Page, FormField],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page [backLink]="urls.teacher.dashboard">
      <h1 class="page-title my-8">Crea tu Historia</h1>

      <form
        [formGroup]="form"
        (ngSubmit)="submit()"
        class="flex w-full flex-col items-center text-left"
        novalidate
      >
        <div class="form-card">
          <app-form-field
            label="Título"
            placeholder="Ingresa un título creativo"
            [control]="form.controls.title"
          />
          <app-form-field
            label="Palabra de acceso"
            placeholder="Al menos 10 letras"
            [control]="form.controls.accessWord"
          />
          <p class="pt-2 text-center text-base font-normal text-[#3b3b3b]">
            Comparte la clave con tus estudiantes...
          </p>
        </div>

        <button type="submit" class="btn btn-orange mt-12 rounded-[20px] text-2xl">
          Siguiente
        </button>
      </form>
    </app-page>
  `,
})
export class StoryCreate {
  protected readonly urls = URLS;

  private readonly router = inject(Router);

  protected readonly form = inject(NonNullableFormBuilder).group({
    title: ['', Validators.required],
    accessWord: ['', [Validators.required, Validators.minLength(10)]],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // TODO: crear la historia en el backend (StoriesService.createStory).
    this.router.navigateByUrl(URLS.teacher.newStoryQuestions);
  }
}
