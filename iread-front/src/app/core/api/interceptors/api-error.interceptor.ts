import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { AuthSession } from '../../auth/auth-session';
import { URLS } from '../../routing/app-paths';
import { ApiError } from '../api-error';
import { PUBLIC_REQUEST } from '../api.config';

/**
 * Traduce cualquier error HTTP a {@link ApiError}.
 * Si una petición con token responde 401 (token vencido o inválido), cierra la sesión
 * y lleva al inicio de sesión, recordando a dónde quería ir.
 */
export const apiErrorInterceptor: HttpInterceptorFn = (req, next) => {
  const session = inject(AuthSession);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) return throwError(() => error);

      if (error.status === 401 && !req.context.get(PUBLIC_REQUEST) && session.token()) {
        session.clear();
        const returnUrl = router.url;
        router.navigate([URLS.auth.login], {
          queryParams: returnUrl.startsWith(URLS.auth.login) ? {} : { returnUrl },
        });
      }
      return throwError(() => ApiError.from(error));
    }),
  );
};
