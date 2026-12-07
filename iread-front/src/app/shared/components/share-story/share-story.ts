import { DOCUMENT } from '@angular/common';
import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { formatAccessCode } from '../../utils/access-code';

/** Lo único que hace falta para compartir una historia (con su sesión preparada). */
export interface ShareableStory {
  title: string;
  accessCode: string;
}

/**
 * Panel para compartir una historia con los estudiantes:
 * enlace directo (solo ingresan su nombre), botón copiar, código QR descargable
 * y el código de acceso por si prefieren escribirlo.
 */
@Component({
  selector: 'app-share-story',
  host: { class: 'block' },
  template: `
    <div class="space-y-5 text-left">
      <!-- Enlace directo -->
      <div>
        <label class="form-label mb-1.5" [for]="linkId">Enlace directo</label>
        <div class="flex gap-2">
          <input
            #linkInput
            [id]="linkId"
            type="text"
            readonly
            class="input-pill mt-0 min-w-0 flex-1 truncate text-sm"
            [value]="link()"
            (focus)="linkInput.select()"
          />
          <button
            type="button"
            class="btn btn-sm shrink-0 gap-1.5 text-white"
            [class]="copied() ? 'bg-green-600 hover:bg-green-600' : 'bg-black hover:bg-neutral-800'"
            (click)="copy(linkInput)"
          >
            {{ copied() ? '¡Copiado!' : 'Copiar' }}
          </button>
        </div>
        <p class="mt-1.5 pl-4 text-sm text-gray-500" role="status">
          @if (copyFailed()) {
            Selecciona el enlace y cópialo manualmente (Ctrl + C).
          } @else {
            Tus estudiantes solo tendrán que ingresar su nombre.
          }
        </p>
      </div>

      <!-- Código QR -->
      <div class="flex flex-col items-center gap-3 rounded-2xl bg-gray-50 p-4">
        @if (qr(); as src) {
          <img
            [src]="src"
            [alt]="'Código QR para unirse a ' + story().title"
            width="200"
            height="200"
            class="size-50 rounded-lg bg-white p-2 ring-1 ring-black/5"
          />
          <a [href]="src" [download]="fileName()" class="btn btn-outline btn-sm">Descargar QR</a>
        } @else if (qrFailed()) {
          <p class="py-8 text-sm text-gray-500">No se pudo generar el código QR.</p>
        } @else {
          <div class="size-50 animate-pulse rounded-lg bg-gray-200" aria-label="Generando QR"></div>
        }
      </div>

      <!-- Código de acceso -->
      <p class="text-center text-sm text-gray-600">
        O comparte el código:
        <span
          class="ml-1 rounded-full bg-brand-blue/10 px-3 py-1 font-bold tracking-widest text-brand-blue tabular-nums"
          >{{ code() }}</span
        >
      </p>
    </div>
  `,
})
export class ShareStory {
  readonly story = input.required<ShareableStory>();

  private readonly origin = inject(DOCUMENT).location.origin;
  private resetTimer?: ReturnType<typeof setTimeout>;

  protected readonly linkId = `share-link-${Math.random().toString(36).slice(2, 8)}`;
  protected readonly link = computed(
    () => `${this.origin}${URLS.student.join(this.story().accessCode)}`,
  );
  protected readonly code = computed(() => formatAccessCode(this.story().accessCode));
  protected readonly fileName = computed(
    () =>
      `qr-${this.story()
        .title.toLowerCase()
        .replace(/[^a-z0-9]+/gi, '-')}.png`,
  );

  protected readonly qr = signal<string | null>(null);
  protected readonly qrFailed = signal(false);
  protected readonly copied = signal(false);
  protected readonly copyFailed = signal(false);

  constructor() {
    // Genera el QR cada vez que cambia el enlace. La librería se carga bajo demanda.
    effect((onCleanup) => {
      const link = this.link();
      let cancelled = false;
      onCleanup(() => (cancelled = true));
      this.qr.set(null);
      this.qrFailed.set(false);
      import('qrcode')
        .then((QRCode) =>
          QRCode.toDataURL(link, {
            width: 400,
            margin: 1,
            errorCorrectionLevel: 'M',
            color: { dark: '#111827', light: '#ffffff' },
          }),
        )
        .then((dataUrl) => !cancelled && this.qr.set(dataUrl))
        .catch(() => !cancelled && this.qrFailed.set(true));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.resetTimer));
  }

  protected async copy(input: HTMLInputElement): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.link());
      this.copyFailed.set(false);
      this.copied.set(true);
      clearTimeout(this.resetTimer);
      this.resetTimer = setTimeout(() => this.copied.set(false), 2000);
    } catch {
      // Sin permiso de portapapeles (o contexto no seguro): se selecciona para copiar a mano.
      input.select();
      this.copyFailed.set(true);
    }
  }
}
