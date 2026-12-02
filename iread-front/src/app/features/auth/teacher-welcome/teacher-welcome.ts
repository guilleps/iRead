import { Component } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { CardPage } from '../../../shared/components/card-page/card-page';

/** Pantalla "Únete y crea" (antes inicio / body-inicio). */
@Component({
  selector: 'app-teacher-welcome',
  imports: [RouterLink, CardPage],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-card-page heading="¡Hola Docente!">
      <p class="text-xl leading-relaxed text-gray-600 md:text-2xl">
        Estás a punto de revolucionar la manera de <br class="hidden sm:block" />
        evaluar el hábito lector en tus estudiantes.
      </p>

      <!-- Registro -->
      <p class="mt-10 mb-4 text-lg font-semibold text-gray-800 md:text-xl">
        ¿Aún no tienes una cuenta?
      </p>
      <a [routerLink]="urls.auth.register" class="group btn btn-black btn-block gap-2">
        Regístrate
        <svg
          class="size-5 transition-transform group-hover:translate-x-1"
          fill="none"
          viewBox="0 0 24 24"
          stroke-width="2.5"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            stroke-linecap="round"
            stroke-linejoin="round"
            d="M13.5 4.5 21 12l-7.5 7.5M21 12H3"
          />
        </svg>
      </a>

      <!-- Separador -->
      <div class="divider-text my-8">o si ya tienes una</div>

      <!-- Inicio de sesión -->
      <a [routerLink]="urls.auth.login" class="btn btn-outline w-full"> Iniciar Sesión </a>
    </app-card-page>
  `,
})
export class TeacherWelcome {
  protected readonly urls = URLS;
}
