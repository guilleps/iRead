import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { createPolling } from './polling';

describe('createPolling', () => {
  /** Hace de componente: al destruirlo se ejecutan sus `DestroyRef.onDestroy`. */
  let injector: EnvironmentInjector;
  const destroy = () => injector.destroy();

  beforeEach(() => {
    vi.useFakeTimers();
    injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  });

  afterEach(() => {
    if (!injector.destroyed) injector.destroy();
    vi.useRealTimers();
  });

  const poll = (task: () => unknown, intervalMs = 1000) =>
    runInInjectionContext(injector, () => createPolling(task, { intervalMs }));

  it('consulta al iniciar y luego cada intervalo', async () => {
    const task = vi.fn();
    poll(task).start();
    expect(task).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(3);
  });

  it('puede esperar el primer intervalo antes de consultar', async () => {
    const task = vi.fn();
    poll(task).start(false);
    expect(task).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('no superpone consultas lentas', async () => {
    let finish!: () => void;
    const task = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    const polling = poll(task);
    polling.start();

    await vi.advanceTimersByTimeAsync(5000);
    polling.refresh();
    expect(task).toHaveBeenCalledTimes(1);

    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('sigue consultando aunque una consulta falle', async () => {
    const task = vi.fn().mockRejectedValueOnce(new Error('sin conexión'));
    poll(task).start();

    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);
  });

  it('se detiene con stop() y al destruirse', async () => {
    const task = vi.fn();
    const polling = poll(task);
    polling.start();
    polling.stop();
    await vi.advanceTimersByTimeAsync(3000);
    expect(task).toHaveBeenCalledTimes(1);

    const other = vi.fn();
    poll(other).start();
    destroy();
    await vi.advanceTimersByTimeAsync(3000);
    expect(other).toHaveBeenCalledTimes(1);
  });
});
