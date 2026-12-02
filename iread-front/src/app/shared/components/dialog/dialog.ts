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
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        (click)="closed.emit()"
      >
        <div
          role="dialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          class="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          (click)="$event.stopPropagation()"
        >
          <h2 [id]="titleId" class="mb-3 text-2xl font-bold">{{ title() }}</h2>
          <ng-content />
          <div class="mt-6 flex justify-end gap-3">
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
