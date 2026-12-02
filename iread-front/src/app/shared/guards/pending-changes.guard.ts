import { DestroyRef, inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from '../components/confirm-dialog/confirm.service';

/** Componentes que pueden tener avance sin guardar. */
export interface HasPendingChanges {
  hasPendingChanges(): boolean;
}

/**
 * Antes de salir de una pantalla con avance sin guardar (links del header,
 * flecha volver, logo, "Cancelar"...), pide confirmación.
 */
export const pendingChangesGuard: CanDeactivateFn<HasPendingChanges> = (component) =>
  !component.hasPendingChanges() ||
  inject(ConfirmService).ask({
    title: '¿Salir sin guardar?',
    message:
      'Si sales ahora se perderá el avance de tu historia. Esta acción no se puede deshacer.',
    cancelLabel: 'Seguir editando',
    confirmLabel: 'Salir sin guardar',
    danger: true,
  });

/**
 * Avisa también al recargar o cerrar la pestaña (aviso nativo del navegador).
 * Llamar en el constructor del componente.
 */
export function warnBeforeUnload(hasPendingChanges: () => boolean): void {
  const handler = (event: BeforeUnloadEvent) => {
    if (hasPendingChanges()) event.preventDefault();
  };
  window.addEventListener('beforeunload', handler);
  inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', handler));
}
