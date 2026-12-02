import { Injectable, signal } from '@angular/core';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Pinta el botón de confirmar en rojo (acciones destructivas). */
  danger?: boolean;
}

interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

/**
 * Confirmaciones con el diálogo de la app (en lugar de `window.confirm`).
 * `await confirm.ask({...})` → `true` si el usuario confirma.
 * El diálogo se pinta una sola vez en la raíz (`<app-confirm-dialog />` en app.html).
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly request = signal<ConfirmRequest | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    this.request()?.resolve(false); // cancela una pregunta anterior sin responder
    return new Promise((resolve) => this.request.set({ ...options, resolve }));
  }

  respond(confirmed: boolean): void {
    const current = this.request();
    this.request.set(null);
    current?.resolve(confirmed);
  }
}
