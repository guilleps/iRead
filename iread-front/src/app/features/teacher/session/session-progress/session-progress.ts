import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../../../../core/api/api-error';
import { URLS } from '../../../../core/routing/app-paths';
import { IreadLoader } from '../../../../shared/components/iread-loader/iread-loader';
import { CodeTiles } from '../../../../shared/components/code-tiles/code-tiles';
import { Page } from '../../../../shared/components/page/page';
import { Story, StoryResults } from '../../../../shared/models/story.model';
import { formatAccessCode } from '../../../../shared/utils/access-code';
import { formatRemaining, remainingMs } from '../../../../shared/utils/availability';
import { createPolling } from '../../../../shared/utils/polling';
import { StoriesStore } from '../../data/stories.store';

/** Cada cuánto se actualiza cuántos estudiantes entraron y terminaron. */
const PROGRESS_REFRESH_MS = 5000;

/** Historia en curso (antes body-progreso). */
@Component({
  selector: 'app-session-progress',
  imports: [DatePipe, Page, IreadLoader, CodeTiles],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page>
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div class="min-w-0">
          <span class="chip bg-brand-green text-ink">
            <span class="size-2 rounded-full bg-ok" aria-hidden="true"></span>
            En curso
          </span>
          <h1
            class="mt-2 text-[2.25rem] leading-tight font-extrabold text-brand-blue sm:text-[2.75rem]"
          >
            {{ story().title }}
          </h1>
        </div>
        <button
          type="button"
          class="btn btn-primary btn-lg"
          [disabled]="closing()"
          (click)="finish()"
        >
          {{ closing() ? 'Cerrando…' : 'Terminar y ver resultados' }}
        </button>
      </div>
      @if (error(); as message) {
        <p class="notice-bad mt-4" role="alert">{{ message }}</p>
      }

      <div class="mt-7 grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
        <!-- Avance de la clase -->
        <section class="sheet p-6 sm:p-8" aria-labelledby="progress-title">
          <h2 id="progress-title" class="sr-only">Avance de la clase</h2>
          @if (progress(); as p) {
            <p class="flex flex-wrap items-baseline gap-x-3 font-display" role="status">
              <span class="text-[4rem] leading-none font-extrabold text-ink tabular-nums">{{
                p.finishedStudents
              }}</span>
              <span class="text-2xl font-semibold text-ink-soft">
                de {{ p.totalStudents }}
                {{ p.finishedStudents === 1 ? 'terminó' : 'terminaron' }}
              </span>
            </p>
            <p class="mt-1 text-lg text-ink-soft">
              {{ p.totalStudents }}
              {{ p.totalStudents === 1 ? 'estudiante ingresó' : 'estudiantes ingresaron' }}
              a la historia.
            </p>

            @if (p.students.length) {
              <ul class="mt-6 grid gap-2 sm:grid-cols-2">
                @for (student of p.students; track student.attemptId) {
                  <li
                    class="flex items-center justify-between gap-3 rounded-lg py-2 pr-2 pl-3"
                    [class]="student.finished ? 'bg-ok-soft' : 'bg-desk'"
                  >
                    <span class="truncate font-display font-semibold text-ink">
                      {{ student.studentName }}
                    </span>
                    <span
                      class="chip shrink-0"
                      [class]="
                        student.finished ? 'bg-brand-green text-ink' : 'bg-paper text-ink-soft'
                      "
                    >
                      {{ student.finished ? 'Terminó' : 'Respondiendo' }}
                    </span>
                  </li>
                }
              </ul>
            }
          } @else {
            <app-iread-loader class="mx-auto w-56" label="Historia en curso" />
          }
        </section>

        <div class="space-y-5">
          @if (code(); as value) {
            <section class="sheet p-5 sm:p-6" aria-labelledby="late-code-title">
              <h2 id="late-code-title" class="mb-3 text-lg font-bold text-ink">
                Código para quien llegue tarde
              </h2>
              <app-code-tiles align="start" [code]="value" />
            </section>
          }

          @if (story().closesAt; as closes) {
            <section class="sheet p-5 sm:p-6">
              @if (remaining() > 0) {
                <p class="text-lg text-ink">
                  Disponible hasta el
                  <strong class="font-bold">{{ closes | date: "dd/MM 'a las' HH:mm" }}</strong>
                </p>
                <p class="mt-1 font-display text-2xl font-bold text-brand-blue">
                  Quedan {{ remainingText() }}
                </p>
              } @else {
                <p class="text-lg font-bold text-bad">El plazo de la historia terminó</p>
              }
            </section>
          }
        </div>
      </div>
    </app-page>
  `,
})
export class SessionProgress implements OnInit {
  /** Resuelta por storyResolver (se vuelve a pedir al llegar aquí, ya iniciada). */
  readonly story = input.required<Story>();

  private readonly stories = inject(StoriesStore);
  private readonly router = inject(Router);
  private readonly now = signal(Date.now());
  private readonly destroyRef = inject(DestroyRef);

  protected readonly progress = signal<StoryResults | null>(null);
  protected readonly closing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly remaining = computed(
    () => remainingMs(this.story().closesAt, this.now()) ?? 0,
  );
  protected readonly remainingText = computed(() => formatRemaining(this.remaining()));
  /** Por si alguien llega tarde: puede entrar mientras siga abierta. */
  protected readonly code = computed(() => {
    const code = this.story().accessCode;
    return code ? formatAccessCode(code) : null;
  });

  private readonly live = createPolling(() => this.refreshProgress(), {
    intervalMs: PROGRESS_REFRESH_MS,
  });

  ngOnInit(): void {
    this.live.start();
    const clock = setInterval(() => this.now.set(Date.now()), 30_000);
    this.destroyRef.onDestroy(() => clearInterval(clock));
  }

  protected async finish(): Promise<void> {
    this.closing.set(true);
    this.error.set(null);
    try {
      this.live.stop();
      await this.stories.close(this.story().id);
      await this.router.navigateByUrl(URLS.teacher.sessionLoading(this.story().id));
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo cerrar la historia.'));
      this.live.start();
    } finally {
      this.closing.set(false);
    }
  }

  /** El contador es informativo: si falla, se reintenta en el siguiente ciclo. */
  private async refreshProgress(): Promise<void> {
    try {
      this.progress.set(await this.stories.results(this.story().id));
    } catch {
      // sin conexión momentánea: se mantiene el último valor
    }
  }
}
