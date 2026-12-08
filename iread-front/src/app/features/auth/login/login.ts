import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-error';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { URLS } from '../../../core/routing/app-paths';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { FormField } from '../../../shared/components/form-field/form-field';

/** Solo se vuelve a rutas internas del panel docente (evita redirecciones abiertas). */
const safeReturnUrl = (url: string | undefined) =>
  url?.startsWith('/teacher/') ? url : URLS.teacher.dashboard;

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, CardPage, FormField],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-card-page heading="Iniciar sesión" [backLink]="urls.auth.join">
      <p class="text-lg leading-relaxed text-ink-soft">Ingresa con tu cuenta de docente.</p>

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

        @if (error(); as message) {
          <p class="notice-bad" role="alert">
            {{ message }}
          </p>
        }

        <button
          type="submit"
          class="btn btn-primary btn-lg btn-block mt-2"
          [disabled]="submitting()"
        >
          {{ submitting() ? 'Ingresando…' : 'Ingresar' }}
        </button>
        <p class="text-center text-[0.9375rem] text-ink-soft">
          ¿No te llegó el correo de confirmación?
          <a [routerLink]="urls.auth.confirm" class="font-semibold text-brand-blue hover:underline"
            >Reenviar enlace</a
          >
        </p>
      </form>

      <div class="divider-text my-7">¿No tienes cuenta?</div>
      <a [routerLink]="urls.auth.register" class="btn btn-secondary btn-lg btn-block">Regístrate</a>
    </app-card-page>
  `,
})
export class Login {
  protected readonly urls = URLS;

  /** `?returnUrl=` que deja el guard o el interceptor al pedir iniciar sesión. */
  readonly returnUrl = input<string>();

  private readonly router = inject(Router);
  private readonly account = inject(TeacherAccount);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      // 401: credenciales incorrectas o correo sin confirmar · 429: demasiados intentos.
      await this.account.signIn(this.form.getRawValue());
      await this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    } catch (error) {
      this.error.set(errorMessage(error));
    } finally {
      this.submitting.set(false);
    }
  }
}
