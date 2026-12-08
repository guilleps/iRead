import { Routes } from '@angular/router';
import { PUBLIC_LINKS, withHeader } from '../../core/layout/header/nav-links';
import { Layout } from '../../core/layout/layout';
import { PATHS } from '../../core/routing/app-paths';
import { studentAttemptGuard, studentJoinedGuard } from './student-session.guard';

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
        data: withHeader({ links: PUBLIC_LINKS, kid: true }),
        loadComponent: () => import('./access/student-access').then((m) => m.StudentAccess),
      },
      {
        // Enlace directo compartido por el docente (código ya incluido)
        path: `${PATHS.student.join}/:${PATHS.student.code}`,
        title: 'Únete a la historia',
        data: withHeader({ links: PUBLIC_LINKS, kid: true }),
        loadComponent: () => import('./access/student-access').then((m) => m.StudentAccess),
      },
      {
        // Sin header de navegación (solo logo)
        path: '',
        data: withHeader({ kid: true }),
        children: [
          {
            // Con código + nombre: espera a que el docente la inicie
            path: PATHS.student.waitingRoom,
            title: 'Sala de espera',
            canActivate: [studentJoinedGuard],
            loadComponent: () => import('./waiting-room/waiting-room').then((m) => m.WaitingRoom),
          },
          {
            // Con la participación ya registrada en el backend
            path: PATHS.student.quiz,
            title: 'Historia',
            canActivate: [studentAttemptGuard],
            loadComponent: () => import('./quiz/quiz').then((m) => m.Quiz),
          },
        ],
      },
    ],
  },
] satisfies Routes;
