import { Component, computed, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { map, merge, of, switchMap } from 'rxjs';

let nextId = 0;

/**
 * Campo de texto con etiqueta para formularios reactivos.
 * - Asterisco automático si el control tiene `Validators.required`.
 * - Mensaje de error bajo el campo cuando el usuario ya lo tocó.
 * - Botón mostrar/ocultar en campos de contraseña.
 */
@Component({
  selector: 'app-form-field',
  imports: [ReactiveFormsModule],
  host: { class: 'block' },
  template: `
    <label class="form-label" [for]="id">
      {{ label() }}
      @if (required()) {
        <span class="text-bad" aria-hidden="true">*</span>
      }
    </label>
    <div class="relative">
      <input
        class="input"
        [class.pr-12]="type() === 'password'"
        [id]="id"
        [type]="type() === 'password' && revealed() ? 'text' : type()"
        [formControl]="control()"
        [placeholder]="placeholder()"
        [attr.autocomplete]="autocomplete()"
        [attr.aria-invalid]="!!error()"
        [attr.aria-describedby]="error() ? id + '-error' : null"
      />
      @if (type() === 'password') {
        <button
          type="button"
          class="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-ink-soft transition-colors hover:bg-desk hover:text-brand-blue"
          [attr.aria-label]="revealed() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
          (click)="revealed.update((v) => !v)"
        >
          <svg
            class="size-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke-width="1.8"
            stroke="currentColor"
          >
            @if (revealed()) {
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3.98 8.223A10.477 10.477 0 0 0 1.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.451 10.451 0 0 1 12 4.5c4.756 0 8.773 3.162 10.065 7.498a10.522 10.522 0 0 1-4.293 5.774M6.228 6.228 3 3m3.228 3.228 3.65 3.65m7.894 7.894L21 21m-3.228-3.228-3.65-3.65m0 0a3 3 0 1 0-4.243-4.243m4.242 4.242L9.88 9.88"
              />
            } @else {
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M2.036 12.322a1.012 1.012 0 0 1 0-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178Z"
              />
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
              />
            }
          </svg>
        </button>
      }
    </div>
    @if (error(); as message) {
      <p [id]="id + '-error'" class="field-error">{{ message }}</p>
    }
  `,
})
export class FormField {
  readonly label = input.required<string>();
  readonly control = input.required<FormControl>();
  readonly type = input<'text' | 'email' | 'password'>('text');
  readonly placeholder = input('');
  readonly autocomplete = input<string>();
  /** Mensajes propios por clave de error (ej. `{ pattern: 'Incluye un número' }`). */
  readonly messages = input<Record<string, string>>({});

  protected readonly id = `form-field-${nextId++}`;
  protected readonly revealed = signal(false);
  protected readonly required = computed(() => this.control().hasValidator(Validators.required));

  /** Mensaje del primer error, solo cuando el campo ya fue tocado. */
  protected readonly error = toSignal(
    toObservable(this.control).pipe(
      switchMap((control) =>
        merge(of(null), control.events).pipe(map(() => this.messageFor(control))),
      ),
    ),
    { initialValue: null },
  );

  private messageFor(control: FormControl): string | null {
    if (!control.touched || !control.errors) return null;
    const errors = control.errors;
    if (errors['server']) return errors['server'];
    const custom = Object.keys(errors).find((key) => this.messages()[key]);
    if (custom) return this.messages()[custom];
    if (errors['required']) return 'Este campo es obligatorio';
    if (errors['email']) return 'Ingresa un correo válido';
    if (errors['minlength']) {
      return `Debe tener al menos ${errors['minlength'].requiredLength} caracteres`;
    }
    if (errors['maxlength']) {
      return `Debe tener como máximo ${errors['maxlength'].requiredLength} caracteres`;
    }
    if (errors['pattern']) return 'El formato no es válido';
    return 'Valor no válido';
  }
}
