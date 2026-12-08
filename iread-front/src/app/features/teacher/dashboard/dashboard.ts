import { Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TeacherAccount } from '../../../core/auth/teacher-account';
import { URLS } from '../../../core/routing/app-paths';
import { Page } from '../../../shared/components/page/page';
import { StoriesStore } from '../data/stories.store';
import { STORY_STATUS } from '../data/story-status';
import { ModeOptions } from '../story-mode-picker/mode-options';

/** "Crea": inicio del docente. Lo que está pasando ahora en su clase y los formatos para crear. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Page, ModeOptions],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page>
      @if (!account.isProfileComplete()) {
        <a
          [routerLink]="urls.teacher.profile"
          class="mb-8 flex items-start gap-3 rounded-xl bg-brand-yellow/45 px-4 py-3 transition-colors hover:bg-brand-yellow/65"
        >
          <span
            class="mt-2 size-2.5 shrink-0 rounded-full bg-brand-orange-deep"
            aria-hidden="true"
          ></span>
          <span class="flex flex-1 flex-wrap items-baseline gap-x-3 gap-y-1">
            <span class="text-ink">Completa tu perfil para que tus estudiantes te reconozcan.</span>
            <span class="font-display font-bold text-brand-blue sm:ml-auto">Ir a mi perfil</span>
          </span>
        </a>
      }

      <h1 class="text-[2.5rem] leading-tight font-extrabold text-brand-blue sm:text-[3rem]">
        Hola, {{ account.firstName() }}
      </h1>
      <p class="mt-1 text-xl text-ink-soft">¿Qué historia vas a leer con tu clase?</p>

      @if (active().length) {
        <section class="mt-10" aria-labelledby="now-title">
          <h2 id="now-title" class="text-[1.375rem] font-bold text-ink">Ahora en tu clase</h2>
          <ul class="mt-3 space-y-2">
            @for (story of active(); track story.id) {
              <li class="sheet flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                <span
                  class="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-4"
                >
                  <span class="chip shrink-0" [class]="status[story.status].chip">
                    {{ status[story.status].label }}
                  </span>
                  <span class="min-w-0 font-display text-lg font-semibold sm:truncate">
                    {{ story.title }}
                  </span>
                </span>
                <span class="flex items-center justify-between gap-4">
                  <span class="text-[0.9375rem] text-ink-soft">
                    @if (story.open) {
                      {{ story.studentCount }}
                      {{
                        story.studentCount === 1
                          ? 'estudiante respondiendo'
                          : 'estudiantes respondiendo'
                      }}
                    } @else {
                      {{ story.waitingCount }}
                      {{
                        story.waitingCount === 1 ? 'estudiante esperando' : 'estudiantes esperando'
                      }}
                    }
                  </span>
                  <a
                    class="btn btn-secondary btn-sm"
                    [routerLink]="
                      story.open
                        ? urls.teacher.sessionLive(story.id)
                        : urls.teacher.session(story.id)
                    "
                  >
                    {{ story.open ? 'Ver avance' : 'Iniciar' }}
                  </a>
                </span>
              </li>
            }
          </ul>
        </section>
      }

      <section class="mt-10" aria-labelledby="create-title">
        <h2 id="create-title" class="mb-4 text-[1.375rem] font-bold text-ink">Crea una historia</h2>
        <app-mode-options />
      </section>
    </app-page>
  `,
})
export class Dashboard implements OnInit {
  protected readonly urls = URLS;
  protected readonly status = STORY_STATUS;
  protected readonly account = inject(TeacherAccount);
  private readonly store = inject(StoriesStore);

  /** Historias con sala de espera abierta o en curso. */
  protected readonly active = computed(() =>
    this.store.stories().filter((s) => s.status === 'waiting' || s.status === 'open'),
  );

  ngOnInit(): void {
    this.store.load();
  }
}
