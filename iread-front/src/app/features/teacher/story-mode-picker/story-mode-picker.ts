import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { URLS } from '../../../core/routing/app-paths';
import { StoryMode } from '../../../shared/models/story.model';

interface ModeOption {
  mode: StoryMode;
  title: string;
  description: string;
  icon: string;
}

/** Primer paso al crear una historia: elegir cómo se va a contar. */
@Component({
  selector: 'app-story-mode-picker',
  imports: [RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <section class="flex-1 bg-surface-light px-4 py-10 md:px-10">
      <div class="mx-auto max-w-5xl">
        <header class="mb-8 text-center">
          <h1 class="text-3xl font-bold text-brand-blue md:text-4xl">
            ¿Cómo quieres crear tu historia?
          </h1>
          <p class="mt-2 text-gray-500">
            Elige el formato; en todos podrás crear las preguntas y el vocabulario.
          </p>
        </header>

        <ul class="grid gap-6 md:grid-cols-3">
          @for (option of options; track option.mode) {
            <li>
              <a
                [routerLink]="urls.teacher.newStoryWith(option.mode)"
                class="group flex h-full flex-col rounded-2xl bg-white p-6 ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:shadow-lg hover:ring-brand-orange/40"
              >
                <span
                  class="mb-4 grid size-12 place-items-center rounded-xl bg-brand-orange/10 text-brand-orange transition group-hover:bg-brand-orange group-hover:text-white"
                >
                  <svg
                    class="size-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke-width="1.8"
                    stroke="currentColor"
                    aria-hidden="true"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="option.icon" />
                  </svg>
                </span>
                <h2 class="text-xl font-semibold">{{ option.title }}</h2>
                <p class="mt-1 flex-1 text-gray-500">{{ option.description }}</p>
                <span class="mt-5 font-semibold text-brand-blue">Empezar →</span>
              </a>
            </li>
          }

          <!-- Tercera opción: reservada (próximamente) -->
          <li>
            <div
              class="flex h-full min-h-56 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 p-6 text-center text-gray-400"
              aria-disabled="true"
            >
              <span class="text-sm font-semibold tracking-wide uppercase">Próximamente</span>
            </div>
          </li>
        </ul>
      </div>
    </section>
  `,
})
export class StoryModePicker {
  protected readonly urls = URLS;

  protected readonly options: ModeOption[] = [
    {
      mode: 'images',
      title: 'Con imágenes',
      description: 'Sube una imagen por cada parte de la historia que muestre lo que pasa.',
      icon: 'm2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z',
    },
    {
      mode: 'videos',
      title: 'Con videos',
      description:
        'Sube un clip por pregunta o recorta tramos de tu propio video (de qué punto a qué punto).',
      icon: 'm15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z',
    },
  ];
}
