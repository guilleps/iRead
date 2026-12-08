import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { URLS } from '../../../core/routing/app-paths';
import { StoryMode } from '../../../shared/models/story.model';

interface ModeOption {
  mode: StoryMode;
  title: string;
  description: string;
  icon: string;
  /** Color del logo que identifica el formato. */
  tile: string;
}

/** Formatos de historia que el docente puede crear (en "Crea" y al elegir el tipo). */
@Component({
  selector: 'app-mode-options',
  imports: [RouterLink],
  host: { class: 'block' },
  template: `
    <ul class="grid gap-4 md:grid-cols-3">
      @for (option of options; track option.mode) {
        <li>
          <a
            [routerLink]="urls.teacher.newStoryWith(option.mode)"
            class="group sheet flex h-full flex-col p-5 transition-colors hover:border-brand-blue sm:p-6"
          >
            <span
              class="grid size-14 place-items-center rounded-[14px] text-ink shadow-[inset_0_-5px_0_rgb(20_40_80/0.16)]"
              [class]="option.tile"
            >
              <svg
                class="size-7"
                fill="none"
                viewBox="0 0 24 24"
                stroke-width="1.9"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="option.icon" />
              </svg>
            </span>
            <h2 class="mt-5 text-[1.375rem] leading-tight font-bold text-ink">
              {{ option.title }}
            </h2>
            <p class="mt-1.5 flex-1 text-ink-soft">{{ option.description }}</p>
            <span
              class="mt-5 font-display font-bold text-brand-blue underline-offset-4 group-hover:underline"
              >Empezar</span
            >
          </a>
        </li>
      }

      <!-- Tercera opción: reservada -->
      <li>
        <div
          class="flex h-full min-h-48 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-rule p-6 text-center"
          aria-disabled="true"
        >
          <span class="font-display text-lg font-semibold text-ink-soft">Próximamente</span>
          <span class="mt-1 text-[0.9375rem] text-ink-soft">Más formatos de historia</span>
        </div>
      </li>
    </ul>
  `,
})
export class ModeOptions {
  protected readonly urls = URLS;

  protected readonly options: ModeOption[] = [
    {
      mode: 'images',
      title: 'Con imágenes',
      description: 'Sube una imagen por cada parte de la historia que muestre lo que pasa.',
      icon: 'm2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z',
      tile: 'bg-brand-sky',
    },
    {
      mode: 'videos',
      title: 'Con videos',
      description:
        'Sube un clip por pregunta o recorta tramos de tu propio video (de qué punto a qué punto).',
      icon: 'm15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z',
      tile: 'bg-brand-pink',
    },
  ];
}
