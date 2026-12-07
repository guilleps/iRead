import {
  createEnvironmentInjector,
  EnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCooldown } from './cooldown';

describe('createCooldown', () => {
  let injector: EnvironmentInjector;

  beforeEach(() => {
    vi.useFakeTimers();
    injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  });

  afterEach(() => {
    injector.destroy();
    vi.useRealTimers();
  });

  it('cuenta hacia atrás y avisa al terminar', () => {
    const onFinish = vi.fn();
    const cooldown = runInInjectionContext(injector, () => createCooldown(onFinish));

    cooldown.start(3);
    expect(cooldown.active()).toBe(true);
    expect(cooldown.remaining()).toBe(3);

    vi.advanceTimersByTime(2000);
    expect(cooldown.remaining()).toBe(1);
    expect(onFinish).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1000);
    expect(cooldown.active()).toBe(false);
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it('se detiene al destruirse quien la creó', () => {
    const onFinish = vi.fn();
    const cooldown = runInInjectionContext(injector, () => createCooldown(onFinish));
    cooldown.start(5);

    injector.destroy();
    injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector)); // para afterEach
    vi.advanceTimersByTime(10_000);
    expect(cooldown.remaining()).toBe(0);
    expect(onFinish).not.toHaveBeenCalled();
  });
});
