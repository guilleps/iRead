import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionButton } from './action-button';

@Component({
  imports: [ActionButton],
  template: `
    <button
      appActionButton="add"
      class="size-8"
      [disabled]="disabled()"
      (click)="clicks = clicks + 1"
    >
      Pregunta
    </button>
    <button appActionButton="remove" class="h-8 px-3" aria-label="Quitar palabra"></button>
  `,
})
class Host {
  readonly disabled = signal(false);
  clicks = 0;
}

describe('ActionButton', () => {
  const render = async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const [add, remove] = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    return { fixture, add, remove };
  };

  it('combina sus estilos con las clases de tamaño del uso', async () => {
    const { add, remove } = await render();
    expect(add.classList).toContain('size-8');
    expect(add.classList).toContain('rounded-full');
    expect(add.classList).toContain('bg-brand-orange/10');
    expect(remove.classList).toContain('px-3');
    expect(remove.classList).toContain('bg-gray-100');
  });

  it('es un <button type="button"> nativo: hace clic, se desactiva y conserva aria-label', async () => {
    const { fixture, add, remove } = await render();
    expect(add.type).toBe('button');
    add.click();
    expect(fixture.componentInstance.clicks).toBe(1);

    fixture.componentInstance.disabled.set(true);
    await fixture.whenStable();
    expect(add.disabled).toBe(true);
    expect(remove.getAttribute('aria-label')).toBe('Quitar palabra');
  });
});
