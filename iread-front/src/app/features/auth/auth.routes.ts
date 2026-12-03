import { Routes } from '@angular/router';
import { PUBLIC_LINKS, withHeader } from '../../core/layout/header/nav-links';
import { Layout } from '../../core/layout/layout';
import { PATHS, URLS } from '../../core/routing/app-paths';

/** /auth/... — ingreso de docentes. */
export default [
  {
    path: '',
    component: Layout,
    data: withHeader({ links: PUBLIC_LINKS }),
    children: [
      { path: '', pathMatch: 'full', redirectTo: PATHS.auth.join },
      {
        path: PATHS.auth.join,
        title: 'Únete y crea',
        loadComponent: () =>
          import('./teacher-welcome/teacher-welcome').then((m) => m.TeacherWelcome),
      },
      {
        path: PATHS.auth.login,
        title: 'Iniciar sesión',
        data: withHeader({
          links: PUBLIC_LINKS,
          hint: '¿No tienes cuenta?',
          cta: { label: 'Regístrate', link: URLS.auth.register },
        }),
        loadComponent: () => import('./login/login').then((m) => m.Login),
      },
      {
        path: PATHS.auth.register,
        title: 'Regístrate',
        data: withHeader({
          links: PUBLIC_LINKS,
          hint: '¿Ya tienes una cuenta?',
          cta: { label: 'Inicia Sesión', link: URLS.auth.login },
        }),
        loadComponent: () => import('./register/register').then((m) => m.Register),
      },
      {
        path: PATHS.auth.confirm,
        title: 'Confirmar cuenta',
        loadComponent: () =>
          import('./confirm-account/confirm-account').then((m) => m.ConfirmAccount),
      },
    ],
  },
] satisfies Routes;
