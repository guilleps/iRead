import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { URLS } from '../routing/app-paths';
import { TeacherAccount } from './teacher-account';

/** Protege el panel docente: sin sesión redirige al login y luego vuelve a donde iba. */
export const teacherAuthGuard: CanActivateFn = (_route, state) =>
  inject(TeacherAccount).isSignedIn()
    ? true
    : inject(Router).createUrlTree([URLS.auth.login], { queryParams: { returnUrl: state.url } });
