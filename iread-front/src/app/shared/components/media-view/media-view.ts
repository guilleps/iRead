import { Component, input } from '@angular/core';
import { StoryMedia } from '../../models/story.model';
import { VideoPlayer } from '../video-player/video-player';

/** Muestra el medio de una pregunta: imagen o video (o un aviso si no tiene). */
@Component({
  selector: 'app-media-view',
  imports: [VideoPlayer],
  host: { class: 'block' },
  template: `
    @if (media(); as media) {
      @if (media.kind === 'video') {
        <app-video-player [src]="media.url" />
      } @else {
        <img
          [src]="media.url"
          [alt]="alt()"
          class="aspect-video w-full rounded-xl bg-desk object-contain"
        />
      }
    } @else {
      <div
        class="grid aspect-video w-full place-items-center rounded-xl bg-desk text-[0.9375rem] text-ink-soft"
      >
        Sin imagen ni video
      </div>
    }
  `,
})
export class MediaView {
  readonly media = input<StoryMedia | null>(null);
  readonly alt = input('Escena de la historia');
}
