import { Component, inject } from '@angular/core';
import { Dialog } from '../dialog/dialog';
import { ConfirmService } from './confirm.service';

/** Diálogo global de confirmación; se monta una vez en la raíz de la app. */
@Component({
  selector: 'app-confirm-dialog',
  imports: [Dialog],
  template: `
    <app-dialog
      [open]="!!confirm.request()"
      [title]="confirm.request()?.title ?? ''"
      (closed)="confirm.respond(false)"
    >
      <p class="text-gray-600">{{ confirm.request()?.message }}</p>
      <button
        dialog-actions
        type="button"
        class="btn btn-outline btn-sm"
        (click)="confirm.respond(false)"
      >
        {{ confirm.request()?.cancelLabel ?? 'Cancelar' }}
      </button>
      <button
        dialog-actions
        type="button"
        class="btn btn-sm text-white"
        [class]="
          confirm.request()?.danger
            ? 'bg-red-600 hover:bg-red-700'
            : 'bg-black hover:bg-neutral-800'
        "
        (click)="confirm.respond(true)"
      >
        {{ confirm.request()?.confirmLabel ?? 'Aceptar' }}
      </button>
    </app-dialog>
  `,
})
export class ConfirmDialog {
  protected readonly confirm = inject(ConfirmService);
}
