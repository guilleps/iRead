import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { PATHS, URLS } from '../../../core/routing/app-paths';
import { StoriesStore } from '../../../shared/data/stories.store';
import { Story } from '../../../shared/models/story.model';

/**
 * Resuelve la historia de `:storyId` una sola vez para todas las pantallas de la sesión.
 * Llega a cada componente como `story = input.required<Story>()` (withComponentInputBinding).
 * Si no existe, redirige al listado de historias.
 * TODO: obtenerla del backend (StoriesService).
 */
export const storyResolver: ResolveFn<Story> = (route) => {
  const story = inject(StoriesStore).find(route.paramMap.get(PATHS.teacher.storyId) ?? '');
  if (story) return story;

  const router = inject(Router);
  return new RedirectCommand(router.parseUrl(URLS.teacher.stories));
};
