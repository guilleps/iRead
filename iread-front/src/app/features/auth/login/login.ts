import { Component, inject } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { FormField } from '../../../shared/components/form-field/form-field';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, CardPage, FormField],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-card-page heading="Iniciar Sesión" [backLink]="urls.auth.join">
      <p class="text-xl leading-relaxed text-gray-600">Ingresa con tu cuenta de docente.</p>

      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-8 space-y-5 text-left" novalidate>
        <app-form-field
          label="Correo electrónico"
          type="email"
          placeholder="ejemplo@gmail.com"
          autocomplete="email"
          [control]="form.controls.email"
        />
        <app-form-field
          label="Contraseña"
          type="password"
          placeholder="*********"
          autocomplete="current-password"
          [control]="form.controls.password"
        />

        <button type="submit" class="btn btn-black btn-block mt-3">Ingresar</button>
      </form>

      <div class="divider-text my-8">¿No tienes cuenta?</div>
      <a [routerLink]="urls.auth.register" class="btn btn-outline w-full">Regístrate</a>
    </app-card-page>
  `,
})
export class Login {
  protected readonly urls = URLS;

  private readonly router = inject(Router);
  private readonly account = inject(TeacherAccount);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // TODO: autenticar contra el backend (AuthService) y guardar el token.
    this.account.signIn(this.form.controls.email.value);
    this.router.navigateByUrl(URLS.teacher.dashboard);
  }
}
