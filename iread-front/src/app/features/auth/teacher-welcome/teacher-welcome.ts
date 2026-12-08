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
    <app-card-page heading="Hola, docente">
      <p class="text-lg leading-relaxed text-ink-soft">
        Crea historias para tu clase, compártelas con un código y revisa cuánto comprendió cada
        estudiante.
      </p>

      <a [routerLink]="urls.auth.register" class="btn btn-primary btn-lg btn-block mt-8">
        Crear mi cuenta
      </a>
      <div class="divider-text my-7">¿Ya tienes una cuenta?</div>
      <a [routerLink]="urls.auth.login" class="btn btn-secondary btn-lg btn-block"
        >Iniciar sesión</a
      >
    </app-card-page>
  `,
})
export class TeacherWelcome {
  protected readonly urls = URLS;
}
