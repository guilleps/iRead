import { DestroyRef, inject } from '@angular/core';

export interface PollingOptions {
  /** Espera entre el fin de una consulta y el inicio de la siguiente (ms). */
  intervalMs: number;
  /**
   * No consulta mientras la pestaña está oculta (ahorra peticiones). Por defecto `true`.
   * En ambos casos, al volver a la pestaña se consulta de inmediato.
   */
  pauseWhenHidden?: boolean;
}

export interface Polling {
  /** Consulta ahora (o tras el primer intervalo con `immediate = false`) y sigue cada `intervalMs`. */
  start(immediate?: boolean): void;
  stop(): void;
  /** Consulta ahora (si no hay una en curso) y reinicia la espera. */
  refresh(): void;
}

/**
 * Consulta periódica al backend para mantener una pantalla al día (tiempo real "por polling").
 *
 * - Nunca superpone consultas: la siguiente se programa cuando termina la anterior.
 * - Los errores de `task` no detienen el ciclo (se reintenta en la próxima vuelta);
 *   si la tarea quiere detenerse, llama a `stop()`.
 * - Se detiene sola al destruirse el componente o servicio que la crea
 *   (debe llamarse en un contexto de inyección).
 */
export function createPolling(task: () => unknown, options: PollingOptions): Polling {
  const { intervalMs, pauseWhenHidden = true } = options;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let active = false;
  let inFlight = false;

  const isHidden = () => typeof document !== 'undefined' && document.visibilityState === 'hidden';

  const schedule = () => {
    clearTimeout(timer);
    if (active) timer = setTimeout(run, intervalMs);
  };

  async function run(): Promise<void> {
    // Oculta: no se programa nada; `onVisible` retoma al volver.
    if (!active || inFlight || (pauseWhenHidden && isHidden())) return;
    inFlight = true;
    try {
      await task();
    } catch {
      // La tarea maneja sus errores; aquí solo se evita cortar el ciclo.
    } finally {
      inFlight = false;
      schedule();
    }
  }

  const onVisible = () => {
    if (!isHidden()) polling.refresh();
  };

  const polling: Polling = {
    start(immediate = true) {
      if (active) return;
      active = true;
      document.addEventListener('visibilitychange', onVisible);
      if (immediate) run();
      else schedule();
    },
    stop() {
      active = false;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    },
    refresh() {
      clearTimeout(timer);
      run();
    },
  };

  inject(DestroyRef).onDestroy(() => polling.stop());
  return polling;
}
