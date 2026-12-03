import { AbstractControl, FormGroup } from '@angular/forms';
import { ApiError } from '../../core/api/api-error';

/**
 * Muestra bajo cada campo los errores de validación que devolvió el backend
 * (`errors: { email: '...' }`). Se borran solos cuando el usuario edita el campo.
 * Devuelve `true` si algún error correspondía a un campo del formulario.
 */
export function applyServerErrors(form: FormGroup, error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  let applied = false;
  for (const [field, message] of Object.entries(error.fieldErrors)) {
    const control: AbstractControl | null = form.get(field);
    if (!control) continue;
    control.setErrors({ ...control.errors, server: message });
    control.markAsTouched();
    applied = true;
  }
  return applied;
}
