import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthSession } from '../../auth/auth-session';
import { API_CONFIG, PUBLIC_REQUEST } from '../api.config';

/** Agrega `Authorization: Bearer <token>` a las peticiones protegidas del backend. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const { baseUrl } = inject(API_CONFIG);
  const token = inject(AuthSession).token();

  if (!token || req.context.get(PUBLIC_REQUEST) || !req.url.startsWith(baseUrl)) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }));
};
