import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { URLS } from '../routing/app-paths';
import { TeacherAccount } from './teacher-account';

/** Protege el panel docente: sin sesión redirige al inicio de sesión. */
export const teacherAuthGuard: CanActivateFn = () =>
  inject(TeacherAccount).isSignedIn() ? true : inject(Router).parseUrl(URLS.auth.login);
