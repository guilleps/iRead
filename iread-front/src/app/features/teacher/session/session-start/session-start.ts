import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../../core/api/api-error';
import { URLS } from '../../../../core/routing/app-paths';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';
import { formatDuration } from '../../../../shared/utils/availability';
import { StoriesStore } from '../../data/stories.store';

/** Antes de iniciar: muestra la palabra clave para compartir (antes body-iniciando). */
@Component({
  selector: 'app-session-start',
  imports: [Page, RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light" [backLink]="urls.teacher.stories">
      <h1 class="page-title mt-4 mb-10">
        {{ story().open ? 'La historia está en curso' : 'Inicia tu historia' }}
      </h1>
      <h3 class="mb-5 text-xl">
        Título: <span class="text-2xl font-bold">{{ story().title }}</span>
      </h3>

      <h2 class="page-title mt-8 mb-6">Palabra clave</h2>
      <p class="rounded-full bg-white px-10 py-3 text-3xl font-bold tracking-wide shadow-sm">
        {{ story().accessWord }}
      </p>

      <p class="mt-10 mb-4 text-2xl">
        Comparte esta palabra clave con tus <br class="hidden sm:block" />
        estudiantes para que se unan a la historia...
      </p>

      @if (story().open) {
        <a [routerLink]="urls.teacher.sessionLive(story().id)" class="btn btn-orange"
          >Ver progreso</a
        >
      } @else {
        <p class="mb-6 rounded-full bg-brand-blue/10 px-4 py-1.5 font-semibold text-brand-blue">
          Al comenzar, estará disponible durante {{ duration() }}
        </p>
        @if (error(); as message) {
          <p class="mb-4 text-sm font-medium text-red-600" role="alert">{{ message }}</p>
        }
        <button type="button" class="btn btn-orange" [disabled]="starting()" (click)="begin()">
          {{ starting() ? 'Iniciando…' : 'Comenzar' }}
        </button>
      }
    </app-page>
  `,
})
export class SessionStart {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();

  private readonly stories = inject(StoriesStore);
  private readonly router = inject(Router);
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);

  protected duration(): string {
    return formatDuration(this.story().durationHours);
  }

  protected async begin(): Promise<void> {
    this.starting.set(true);
    this.error.set(null);
    try {
      await this.stories.start(this.story().id);
      await this.router.navigateByUrl(URLS.teacher.sessionLive(this.story().id));
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo iniciar la historia.'));
    } finally {
      this.starting.set(false);
    }
  }
}
