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
      <p class="text-ink-soft">{{ confirm.request()?.message }}</p>
      <button
        dialog-actions
        type="button"
        class="btn btn-secondary"
        (click)="confirm.respond(false)"
      >
        {{ confirm.request()?.cancelLabel ?? 'Cancelar' }}
      </button>
      <button
        dialog-actions
        type="button"
        class="btn"
        [class]="confirm.request()?.danger ? 'btn-danger' : 'btn-primary'"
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
