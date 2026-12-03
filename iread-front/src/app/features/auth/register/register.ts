import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { URLS } from '../../../core/routing/app-paths';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FormField } from '../../../shared/components/form-field/form-field';
import { applyServerErrors } from '../../../shared/utils/server-errors';

/** Mismas reglas que `TeacherRegisterRequest` del backend. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
const LETTER_AND_NUMBER = /^(?=.*\p{L})(?=.*\d).*$/u;

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, CardPage, FormField, Dialog],
  templateUrl: './register.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Register {
  protected readonly urls = URLS;

  private readonly router = inject(Router);
  private readonly account = inject(TeacherAccount);

  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Correo al que se envió la confirmación (abre el diálogo). */
  protected readonly registeredEmail = signal<string | null>(null);
  protected readonly resendMessage = signal<string | null>(null);
  protected readonly resending = signal(false);

  protected readonly passwordMessages = {
    pattern: 'Debe incluir al menos una letra y un número',
  };

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, Validators.maxLength(50)]],
    surname: ['', [Validators.required, Validators.maxLength(50)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    password: [
      '',
      [
        Validators.required,
        Validators.minLength(PASSWORD_MIN),
        Validators.maxLength(PASSWORD_MAX),
        Validators.pattern(LETTER_AND_NUMBER),
      ],
    ],
    /** Obligatorio: aceptar los Términos y Condiciones. */
    acceptTerms: [false, Validators.requiredTrue],
    newsletter: [false],
  });

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.error.set(null);
    try {
      this.registeredEmail.set(await this.account.register(this.form.getRawValue()));
    } catch (error) {
      if (hasStatus(error, 409)) {
        // Correo ya registrado: se muestra bajo el campo.
        this.form.controls.email.setErrors({ server: error.message });
        this.form.controls.email.markAsTouched();
      } else if (!applyServerErrors(this.form, error)) {
        this.error.set(errorMessage(error));
      }
    } finally {
      this.submitting.set(false);
    }
  }

  protected async resend(): Promise<void> {
    const email = this.registeredEmail();
    if (!email) return;
    this.resending.set(true);
    try {
      this.resendMessage.set(await this.account.resendConfirmation(email));
    } catch (error) {
      this.resendMessage.set(errorMessage(error));
    } finally {
      this.resending.set(false);
    }
  }

  protected finish(): void {
    this.registeredEmail.set(null);
    this.router.navigateByUrl(URLS.auth.login);
  }
}
