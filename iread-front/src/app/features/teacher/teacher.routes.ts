import { Routes } from '@angular/router';
import { TEACHER_LINKS, withHeader } from '../../core/layout/header/nav-links';
import { teacherAuthGuard } from '../../core/auth/teacher-auth.guard';
import { Layout } from '../../core/layout/layout';
import { PATHS } from '../../core/routing/app-paths';
import { pendingChangesGuard } from '../../shared/guards/pending-changes.guard';
import { StoryMode } from '../../shared/models/story.model';
import { storyResolver, storyResultsResolver } from './session/story.resolver';

const { teacher } = PATHS;

/**
 * /teacher/... — panel docente (requiere sesión).
 * El header (navegación + avatar) se declara una sola vez aquí y es el mismo
 * en todas las pantallas del docente.
 */
export default [
  {
    path: '',
    component: Layout,
    canActivate: [teacherAuthGuard],
    data: withHeader({ links: TEACHER_LINKS, showAccount: true }),
    children: [
      { path: '', pathMatch: 'full', redirectTo: teacher.dashboard },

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
      {
        path: teacher.profile,
        title: 'Mi perfil',
        loadComponent: () => import('./profile/profile').then((m) => m.Profile),
      },

      // Creación de historia: primero se elige el tipo, luego el editor de ese tipo.
      // El editor avisa antes de salir si hay avance sin guardar.
      {
        path: `${teacher.stories}/${teacher.newStory}`,
        children: [
          {
            path: '',
            title: 'Crea tu historia',
            loadComponent: () =>
              import('./story-mode-picker/story-mode-picker').then((m) => m.StoryModePicker),
          },
          {
            path: teacher.images,
            title: 'Historia con imágenes',
            data: { mode: 'images' satisfies StoryMode },
            canDeactivate: [pendingChangesGuard],
            loadComponent: () => import('./story-editor/story-editor').then((m) => m.StoryEditor),
          },
          {
            path: teacher.videos,
            title: 'Historia con videos',
            data: { mode: 'videos' satisfies StoryMode },
            canDeactivate: [pendingChangesGuard],
            loadComponent: () => import('./story-editor/story-editor').then((m) => m.StoryEditor),
          },
        ],
      },

      // Editar una historia existente (mismo editor, precargado).
      {
        path: `${teacher.stories}/:${teacher.storyId}/${teacher.edit}`,
        title: 'Editar historia',
        resolve: { story: storyResolver },
        canDeactivate: [pendingChangesGuard],
        loadComponent: () => import('./story-editor/story-editor').then((m) => m.StoryEditor),
      },

      // Sesión en vivo de una historia.
      // Ruta sin componente: los hijos reciben `story` resuelta como input.
      // Se vuelve a pedir en cada paso (iniciar → en curso → resultados) porque su estado cambia.
      {
        path: `${teacher.stories}/:${teacher.storyId}/${teacher.session}`,
        resolve: { story: storyResolver },
        runGuardsAndResolvers: 'always',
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
            resolve: { results: storyResultsResolver },
            loadComponent: () =>
              import('./session/session-results/session-results').then((m) => m.SessionResults),
          },
        ],
      },
    ],
  },
] satisfies Routes;
