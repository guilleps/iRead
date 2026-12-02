import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { URLS } from '../../../../core/routing/app-paths';
import { Router } from '@angular/router';
import { StoriesStore } from '../../../../shared/data/stories.store';
import { formatRemaining, remainingMs } from '../../../../shared/utils/availability';
import { IreadLoader } from '../../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../../shared/components/page/page';
import { Story } from '../../../../shared/models/story.model';

/** Historia en curso (antes body-progreso). */
@Component({
  selector: 'app-session-progress',
  imports: [DatePipe, Page, IreadLoader],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page tone="light">
      <h1 class="page-title mt-12 mb-8">La historia ha comenzado</h1>
      <h3 class="mb-12 text-2xl font-bold">TÍTULO: {{ story().title }}</h3>

      <app-iread-loader label="Historia en curso" />

      @if (closesAt(); as closes) {
        <p class="mt-8 rounded-full bg-white px-5 py-2 text-lg shadow-sm ring-1 ring-black/5">
          @if (remaining() > 0) {
            Disponible hasta el <strong>{{ closes | date: 'dd/MM HH:mm' }}</strong> · quedan
            <strong>{{ remainingText() }}</strong>
          } @else {
            <strong class="text-red-600">El plazo de la historia terminó</strong>
          }
        </p>
      }

      <button type="button" class="btn btn-orange mt-10 w-72 px-4 text-xl" (click)="finish()">
        Terminar y ver resultados
      </button>
    </app-page>
  `,
})
export class SessionProgress {
  protected readonly urls = URLS;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();

  private readonly stories = inject(StoriesStore);
  private readonly router = inject(Router);
  private readonly now = signal(Date.now());

  /** Se lee del almacén (el resolver pudo resolverse antes de iniciar la historia). */
  private readonly live = computed(() => this.stories.find(this.story().id) ?? this.story());
  protected readonly closesAt = computed(() => this.live().closesAt ?? null);
  protected readonly remaining = computed(() => remainingMs(this.live(), this.now()) ?? 0);
  protected readonly remainingText = computed(() => formatRemaining(this.remaining()));

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected finish(): void {
    // TODO: desactivar la historia en el backend (StoriesService.deactivateStory).
    this.stories.close(this.story().id);
    this.router.navigateByUrl(URLS.teacher.sessionLoading(this.story().id));
  }
}
