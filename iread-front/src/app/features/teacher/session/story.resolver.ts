import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';
import { PATHS, URLS } from '../../../core/routing/app-paths';
import { Story, StoryResults } from '../../../shared/models/story.model';
import { StoriesStore } from '../data/stories.store';

const storyId = (value: string | null) => Number(value);

const backToStories = () => {
  const router = inject(Router);
  return new RedirectCommand(router.parseUrl(URLS.teacher.stories));
};

/**
 * Resuelve la historia de `:storyId` para el editor y las pantallas de la sesión.
 * Llega a cada componente como `story = input.required<Story>()` (withComponentInputBinding).
 * Si no existe o no es del docente, vuelve al listado.
 */
export const storyResolver: ResolveFn<Story> = (route) => {
  const id = storyId(route.paramMap.get(PATHS.teacher.storyId));
  const redirect = backToStories();
  return inject(StoriesStore)
    .get(id)
    .catch(() => redirect);
};

/** Resultados de la historia (puntajes y palabras consultadas). */
export const storyResultsResolver: ResolveFn<StoryResults> = (route) => {
  const id = storyId(route.paramMap.get(PATHS.teacher.storyId));
  const redirect = backToStories();
  return inject(StoriesStore)
    .results(id)
    .catch(() => redirect);
};
