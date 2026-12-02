import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  ElementRef,
  input,
  signal,
  viewChild,
} from '@angular/core';

let elementsLoaded: Promise<void> | undefined;

/** Registra los custom elements de Video.js 10 una sola vez y bajo demanda. */
function loadPlayerElements(): Promise<void> {
  elementsLoaded ??= Promise.all([
    import('@videojs/html/video/player'),
    import('@videojs/html/video/neutral-skin'),
  ])
    .then(() => undefined)
    .catch(() => undefined); // sin custom elements el <video> nativo sigue funcionando
  return elementsLoaded;
}

/**
 * Reproductor de video (Video.js 10, skin Neutral con los colores de iRead).
 * Expone `duration`/`currentTime` y `seek`/`play`/`pause` para el recortador.
 */
@Component({
  selector: 'app-video-player',
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  host: { class: 'block' },
  template: `
    <video-player>
      <video-neutral-skin
        class="block aspect-video w-full overflow-hidden rounded-xl bg-black"
        style="
          --media-accent-color: #fd7900;
          --media-accent-text-color: #fff;
          --media-border-radius: 0.75rem;
          --media-font-family: 'League Spartan', sans-serif;
          --media-object-fit: contain;
        "
      >
        <video
          #video
          class="size-full"
          playsinline
          preload="metadata"
          [src]="src()"
          (loadedmetadata)="duration.set(video.duration || 0)"
          (timeupdate)="currentTime.set(video.currentTime)"
        ></video>
      </video-neutral-skin>
    </video-player>
  `,
})
export class VideoPlayer {
  readonly src = input.required<string>();

  readonly duration = signal(0);
  readonly currentTime = signal(0);

  private readonly videoRef = viewChild.required<ElementRef<HTMLVideoElement>>('video');

  constructor() {
    loadPlayerElements();
  }

  seek(seconds: number): void {
    this.videoRef().nativeElement.currentTime = seconds;
  }

  play(): void {
    this.videoRef()
      .nativeElement.play()
      .catch(() => {});
  }

  pause(): void {
    this.videoRef().nativeElement.pause();
  }
}
