import { Component, input, output } from '@angular/core';

let nextId = 0;

/**
 * Modal simple (reemplaza a MatDialog).
 * Contenido por proyección; los botones van en un elemento con atributo `dialog-actions`.
 */
@Component({
  selector: 'app-dialog',
  host: { '(document:keydown.escape)': 'open() && closed.emit()' },
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
        (click)="closed.emit()"
      >
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          class="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-paper p-6 shadow-[0_24px_60px_rgb(20_40_80/0.28)] sm:p-7"
          (click)="$event.stopPropagation()"
        >
          <h2 [id]="titleId" class="mb-3 text-2xl leading-tight font-bold text-ink">
            {{ title() }}
          </h2>
          <ng-content />
          <div class="mt-7 flex flex-wrap justify-end gap-2">
            <ng-content select="[dialog-actions]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class Dialog {
  readonly open = input(false);
  readonly title = input('');
  readonly closed = output<void>();

  protected readonly titleId = `app-dialog-title-${nextId++}`;
}
