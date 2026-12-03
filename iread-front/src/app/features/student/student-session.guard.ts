import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { URLS } from '../../core/routing/app-paths';
import { StudentSession } from './student-session';

/** Sala de espera: solo con el código validado y el nombre ingresado. */
export const studentJoinedGuard: CanActivateFn = () =>
  inject(StudentSession).hasJoined() ? true : inject(Router).parseUrl(URLS.student.access);

/** Historia: solo con una participación registrada en el backend. */
export const studentAttemptGuard: CanActivateFn = () => {
  const session = inject(StudentSession);
  if (session.attempt()) return true;
  return inject(Router).parseUrl(
    session.hasJoined() ? URLS.student.waitingRoom : URLS.student.access,
  );
};
