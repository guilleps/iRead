import { Routes } from '@angular/router';
import { TEACHER_LINKS, withHeader } from '../../core/layout/header/nav-links';
import { Layout } from '../../core/layout/layout';
import { PATHS } from '../../core/routing/app-paths';
import { storyResolver } from './session/story.resolver';

const { teacher } = PATHS;

/**
 * /teacher/... — panel docente.
 * TODO: agregar `canActivate: [authGuard]` en la ruta raíz cuando exista el AuthService.
 */
export default [
  {
    path: '',
    component: Layout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: teacher.dashboard },

      // Con navegación del docente
      {
        path: '',
        data: withHeader({ links: TEACHER_LINKS }),
        children: [
          {
            path: teacher.dashboard,
            title: 'Crea',
            loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
          },
          {
            path: teacher.stories,
            pathMatch: 'full',
            title: 'Mis historias',
            loadComponent: () => import('./story-list/story-list').then((m) => m.StoryList),
          },
        ],
      },

      // Creación de historia (solo logo)
      {
        path: `${teacher.stories}/${teacher.newStory}`,
        children: [
          {
            path: '',
            title: 'Crea tu historia',
            loadComponent: () => import('./story-create/story-create').then((m) => m.StoryCreate),
          },
          {
            path: teacher.questions,
            title: 'Preguntas de la historia',
            loadComponent: () => import('./story-editor/story-editor').then((m) => m.StoryEditor),
          },
        ],
      },

      // Sesión en vivo de una historia (solo logo).
      // Ruta sin componente: los hijos reciben `story` resuelta como input.
      {
        path: `${teacher.stories}/:${teacher.storyId}/${teacher.session}`,
        resolve: { story: storyResolver },
        children: [
          {
            path: '',
            title: 'Iniciar historia',
            loadComponent: () =>
              import('./session/session-start/session-start').then((m) => m.SessionStart),
          },
          {
            path: teacher.live,
            title: 'Historia en curso',
            loadComponent: () =>
              import('./session/session-progress/session-progress').then((m) => m.SessionProgress),
          },
          {
            path: teacher.loading,
            title: 'Cargando resultados',
            loadComponent: () =>
              import('./session/session-loading/session-loading').then((m) => m.SessionLoading),
          },
          {
            path: teacher.results,
            title: 'Resultados',
            loadComponent: () =>
              import('./session/session-results/session-results').then((m) => m.SessionResults),
          },
        ],
      },
    ],
  },
] satisfies Routes;
