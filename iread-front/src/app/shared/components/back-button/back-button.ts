import { Component, inject, input, output } from '@angular/core';
import { Router } from '@angular/router';

/**
 * Flecha "volver". Si recibe `link` navega a esa ruta;
 * si no, emite `pressed` para que el padre decida (ej. retroceder un paso).
 */
@Component({
  selector: 'app-back-button',
  host: { class: 'inline-block' },
  template: `
    <button
      type="button"
      aria-label="Volver"
      class="cursor-pointer rounded-full p-2 text-[#333] transition hover:bg-black/5"
      (click)="onClick()"
    >
      <svg class="size-10" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
        <path
          fill-rule="evenodd"
          d="M15 8a.5.5 0 0 0-.5-.5H2.707l3.147-3.146a.5.5 0 1 0-.708-.708l-4 4a.5.5 0 0 0 0 .708l4 4a.5.5 0 0 0 .708-.708L2.707 8.5H14.5A.5.5 0 0 0 15 8z"
        />
      </svg>
    </button>
  `,
})
export class BackButton {
  readonly link = input<string>();
  readonly pressed = output<void>();

  private readonly router = inject(Router);

  protected onClick(): void {
    const link = this.link();
    if (link) {
      this.router.navigateByUrl(link);
    } else {
      this.pressed.emit();
    }
  }
}
