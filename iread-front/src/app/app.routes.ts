import { Routes } from '@angular/router';
import { PATHS } from './core/routing/app-paths';

/**
 * Rutas raíz: solo delegan a cada feature (lazy loading).
 * Cada feature define sus rutas en su propio `*.routes.ts`.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing').then((m) => m.Landing),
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
    path: '**',
    title: 'Página no encontrada',
    loadComponent: () => import('./features/not-found/not-found').then((m) => m.NotFound),
  },
];
