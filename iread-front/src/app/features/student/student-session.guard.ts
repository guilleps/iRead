import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { URLS } from '../../core/routing/app-paths';
import { StudentSession } from './student-session';

/**
 * Evita entrar a la sala de espera / historia sin haber ingresado
 * el código y el nombre. Redirige al formulario de acceso.
 */
export const studentSessionGuard: CanActivateChildFn = () => {
  const session = inject(StudentSession);
  return session.accessWord() && session.name()
    ? true
    : inject(Router).parseUrl(URLS.student.access);
};
