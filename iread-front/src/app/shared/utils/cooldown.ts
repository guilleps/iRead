import { computed, DestroyRef, inject, signal, Signal } from '@angular/core';

export interface Cooldown {
  /** Segundos que faltan (0 = ya se puede reintentar). */
  readonly remaining: Signal<number>;
  readonly active: Signal<boolean>;
  /** Empieza (o reinicia) la cuenta regresiva. */
  start(seconds: number): void;
  stop(): void;
}

/**
 * Cuenta regresiva tras un 429 (Retry-After): mientras dura, el formulario no deja reenviar
 * y muestra cuánto falta. Se detiene sola al destruirse el componente
 * (debe llamarse en un contexto de inyección).
 */
export function createCooldown(onFinish?: () => void): Cooldown {
  const remaining = signal(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  const stop = () => {
    clearInterval(timer);
    timer = undefined;
    remaining.set(0);
  };

  inject(DestroyRef).onDestroy(stop);

  return {
    remaining: remaining.asReadonly(),
    active: computed(() => remaining() > 0),
    start(seconds: number) {
      clearInterval(timer);
      remaining.set(Math.max(1, Math.ceil(seconds)));
      timer = setInterval(() => {
        remaining.update((s) => s - 1);
        if (remaining() <= 0) {
          stop();
          onFinish?.();
        }
      }, 1000);
    },
    stop,
  };
}
