import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { errorMessage } from '../../../../core/api/api-error';
import { URLS } from '../../../../core/routing/app-paths';
import { IreadLoader } from '../../../../shared/components/iread-loader/iread-loader';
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
  imports: [DatePipe, Page, IreadLoader],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light">
      <h1 class="page-title mt-12 mb-8">La historia ha comenzado</h1>
      <h3 class="mb-4 text-2xl font-bold">TÍTULO: {{ story().title }}</h3>
      @if (code(); as value) {
        <p class="mb-10 text-lg">
          Código de acceso:
          <span
            class="ml-1 rounded-full bg-white px-4 py-1 text-2xl font-bold tracking-[0.2em] tabular-nums shadow-sm"
            >{{ value }}</span
          >
        </p>
      }

      <app-iread-loader label="Historia en curso" />

      @if (progress(); as p) {
        <p class="mt-8 text-xl" role="status">
          <strong>{{ p.totalStudents }}</strong>
          {{ p.totalStudents === 1 ? 'estudiante ingresó' : 'estudiantes ingresaron' }} ·
          <strong>{{ p.finishedStudents }}</strong>
          {{ p.finishedStudents === 1 ? 'terminó' : 'terminaron' }}
        </p>
      }

      @if (story().closesAt; as closes) {
        <p class="mt-6 rounded-full bg-white px-5 py-2 text-lg shadow-sm ring-1 ring-black/5">
          @if (remaining() > 0) {
            Disponible hasta el <strong>{{ closes | date: 'dd/MM HH:mm' }}</strong> · quedan
            <strong>{{ remainingText() }}</strong>
          } @else {
            <strong class="text-red-600">El plazo de la historia terminó</strong>
          }
        </p>
      }

      @if (error(); as message) {
        <p class="mt-6 text-sm font-medium text-red-600" role="alert">{{ message }}</p>
      }
      <button
        type="button"
        class="btn btn-orange mt-10 w-72 px-4 text-xl"
        [disabled]="closing()"
        (click)="finish()"
      >
        {{ closing() ? 'Cerrando…' : 'Terminar y ver resultados' }}
      </button>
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
