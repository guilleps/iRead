import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { errorMessage } from '../../../core/api/api-error';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { URLS } from '../../../core/routing/app-paths';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { FormField } from '../../../shared/components/form-field/form-field';

type Step = 'confirming' | 'confirmed' | 'failed' | 'resend';

const HEADINGS: Record<Step, string> = {
  confirming: 'Confirmando…',
  confirmed: '¡Cuenta confirmada!',
  failed: 'No pudimos confirmar tu cuenta',
  resend: 'Reenviar confirmación',
};

/**
 * Destino del enlace del correo de confirmación (`/auth/confirm?token=...`).
 * Activa la cuenta e inicia la sesión. Sin token (o si el enlace venció)
 * permite pedir un enlace nuevo.
 */
@Component({
  selector: 'app-confirm-account',
  imports: [ReactiveFormsModule, RouterLink, CardPage, FormField],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-card-page [heading]="heading()" [backLink]="urls.auth.login">
      @switch (step()) {
        @case ('confirming') {
          <p class="text-xl text-gray-600" role="status">Confirmando tu cuenta…</p>
        }
        @case ('confirmed') {
          <p class="text-xl leading-relaxed text-gray-600">
            ¡Listo, {{ account.firstName() }}! Tu cuenta está activa.
          </p>
          <a [routerLink]="urls.teacher.dashboard" class="btn btn-black btn-block mt-8"
            >Empezar a crear</a
          >
        }
        @default {
          @if (step() === 'failed') {
            <p
              class="rounded-2xl bg-red-50 px-4 py-3 text-left text-sm font-medium text-red-700"
              role="alert"
            >
              {{ error() }}
            </p>
          }
          <p class="mt-6 text-lg leading-relaxed text-gray-600">
            Ingresa tu correo y te enviaremos un nuevo enlace de confirmación.
          </p>
          <form
            [formGroup]="form"
            (ngSubmit)="resend()"
            class="mt-6 space-y-5 text-left"
            novalidate
          >
            <app-form-field
              label="Correo electrónico"
              type="email"
              placeholder="ejemplo@gmail.com"
              autocomplete="email"
              [control]="form.controls.email"
            />
            @if (resendMessage(); as message) {
              <p class="rounded-2xl bg-gray-50 px-4 py-3 text-sm text-gray-700" role="status">
                {{ message }}
              </p>
            }
            <button type="submit" class="btn btn-black btn-block" [disabled]="sending()">
              {{ sending() ? 'Enviando…' : 'Enviar enlace' }}
            </button>
          </form>
        }
      }
    </app-card-page>
  `,
})
export class ConfirmAccount implements OnInit {
  protected readonly urls = URLS;

  /** `?token=` del enlace del correo. */
  readonly token = input<string>();

  protected readonly account = inject(TeacherAccount);
  protected readonly step = signal<Step>('resend');
  protected readonly error = signal<string | null>(null);
  protected readonly sending = signal(false);
  protected readonly resendMessage = signal<string | null>(null);

  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected readonly heading = computed(() => HEADINGS[this.step()]);

  async ngOnInit(): Promise<void> {
    const token = this.token()?.trim();
    if (!token) return;
    this.step.set('confirming');
    try {
      await this.account.confirm(token);
      this.step.set('confirmed');
    } catch (error) {
      // 400: enlace no válido o ya usado · 410: enlace vencido.
      this.error.set(errorMessage(error));
      this.step.set('failed');
    }
  }

  protected async resend(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.sending.set(true);
    try {
      this.resendMessage.set(await this.account.resendConfirmation(this.form.controls.email.value));
    } catch (error) {
      this.resendMessage.set(errorMessage(error));
    } finally {
      this.sending.set(false);
    }
  }
}
