import { Routes } from '@angular/router';
import { PUBLIC_LINKS, withHeader } from './core/layout/header/nav-links';
import { Layout } from './core/layout/layout';
import { PATHS, URLS } from './core/routing/app-paths';

/**
 * Rutas raíz: solo delegan a cada feature (lazy loading).
 * Cada feature define sus rutas en su propio `*.routes.ts`.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    component: Layout,
    data: withHeader({
      links: PUBLIC_LINKS,
      cta: { label: 'Iniciar sesión', link: URLS.auth.login },
    }),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
      },
    ],
  },
  {
    path: PATHS.auth.root,
    loadChildren: () => import('./features/auth/auth.routes'),
  },
  {
    path: PATHS.student.root,
    loadChildren: () => import('./features/student/student.routes'),
  },
  {
    path: PATHS.teacher.root,
    loadChildren: () => import('./features/teacher/teacher.routes'),
  },
  {
    path: PATHS.terms,
    component: Layout,
    data: withHeader({ links: PUBLIC_LINKS }),
    children: [
      {
        path: '',
        title: 'Términos y Condiciones',
        loadComponent: () => import('./features/legal/terms/terms').then((m) => m.Terms),
      },
    ],
  },
  {
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
