import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { URLS } from '../../../core/routing/app-paths';
import { Page } from '../../../shared/components/page/page';

/** Bienvenida del panel docente (antes body-crear). */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Page],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light" centered>
      @if (!account.isProfileComplete()) {
        <a
          [routerLink]="urls.teacher.profile"
          class="mb-10 inline-flex items-center gap-3 rounded-full bg-white px-5 py-2.5 text-base text-gray-700 shadow-sm ring-1 ring-black/5 transition hover:ring-brand-orange"
        >
          <span class="size-2.5 shrink-0 rounded-full bg-brand-orange"></span>
          Completa tu perfil para que tus estudiantes te reconozcan
          <span class="font-semibold text-brand-blue">Ir a mi perfil →</span>
        </a>
      }

      <h1 class="page-title-hero mb-8">Hola, {{ account.firstName() }}</h1>
      <p class="mb-10 text-2xl">
        Empieza a crear historias interactivas <br class="hidden sm:block" />
        que revolucionen tus sesiones de clase.
      </p>
      <a [routerLink]="urls.teacher.newStory" class="btn btn-orange px-10 py-5">Ir a Editor</a>
    </app-page>
  `,
})
export class Dashboard {
  protected readonly urls = URLS;
  protected readonly account = inject(TeacherAccount);
}
