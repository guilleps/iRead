import { Routes } from '@angular/router';
import { PUBLIC_LINKS, withHeader } from '../../core/layout/header/nav-links';
import { Layout } from '../../core/layout/layout';
import { PATHS } from '../../core/routing/app-paths';
import { studentSessionGuard } from './student-session.guard';

/** /student/... — flujo del estudiante. */
export default [
  {
    path: '',
    component: Layout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: PATHS.student.access },
      {
        path: PATHS.student.access,
        title: 'Soy estudiante',
        data: withHeader({ links: PUBLIC_LINKS }),
        loadComponent: () => import('./access/student-access').then((m) => m.StudentAccess),
      },
      {
        // Enlace directo compartido por el docente (código ya incluido)
        path: `${PATHS.student.join}/:${PATHS.student.code}`,
        title: 'Únete a la historia',
        data: withHeader({ links: PUBLIC_LINKS }),
        loadComponent: () => import('./access/student-access').then((m) => m.StudentAccess),
      },
      {
        // Sin header de navegación (solo logo) y solo con código + nombre ingresados
        path: '',
        canActivateChild: [studentSessionGuard],
        children: [
          {
            path: PATHS.student.waitingRoom,
            title: 'Sala de espera',
            loadComponent: () => import('./waiting-room/waiting-room').then((m) => m.WaitingRoom),
          },
          {
            path: PATHS.student.quiz,
            title: 'Historia',
            loadComponent: () => import('./quiz/quiz').then((m) => m.Quiz),
          },
        ],
      },
    ],
  },
] satisfies Routes;
