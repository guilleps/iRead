import { Component, inject, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { Dialog } from '../../../shared/components/dialog/dialog';
import { FormField } from '../../../shared/components/form-field/form-field';

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, CardPage, FormField, Dialog],
  templateUrl: './register.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Register {
  protected readonly urls = URLS;

  private readonly router = inject(Router);

  protected readonly successOpen = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', Validators.required],
    surname: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    newsletter: [false],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    // TODO: registrar al docente en el backend (AuthService).
    this.successOpen.set(true);
  }

  protected finish(): void {
    this.successOpen.set(false);
    this.router.navigateByUrl(URLS.teacher.dashboard);
  }
}
