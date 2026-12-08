import { Component } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { Page } from '../../../shared/components/page/page';
import { ModeOptions } from './mode-options';

/** Primer paso al crear una historia: elegir cómo se va a contar. */
@Component({
  selector: 'app-story-mode-picker',
  imports: [Page, ModeOptions],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page [backLink]="urls.teacher.dashboard">
      <h1 class="text-[2.25rem] leading-tight font-extrabold text-brand-blue sm:text-[2.75rem]">
        ¿Cómo quieres crear tu historia?
      </h1>
      <p class="mt-1 mb-8 text-lg text-ink-soft">
        Elige el formato; en todos podrás escribir las preguntas y sus respuestas.
      </p>
      <app-mode-options />
    </app-page>
  `,
})
export class StoryModePicker {
  protected readonly urls = URLS;
}
