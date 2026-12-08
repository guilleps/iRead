import { StoryStatus } from '../../../shared/models/story.model';

/** Cómo se muestra el estado de una historia al docente: cada estado tiene su color del logo. */
export const STORY_STATUS: Record<StoryStatus, { label: string; chip: string }> = {
  'not-started': { label: 'Sin iniciar', chip: 'bg-desk text-ink-soft' },
  waiting: { label: 'Sala de espera abierta', chip: 'bg-brand-sky text-ink' },
  open: { label: 'En curso', chip: 'bg-brand-green text-ink' },
  closed: { label: 'Finalizada', chip: 'bg-ink/8 text-ink-soft' },
};
