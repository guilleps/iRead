import { Component, computed, input } from '@angular/core';

/** Foto redonda del usuario; si no tiene, muestra sus iniciales. */
@Component({
  selector: 'app-avatar',
  host: { class: 'inline-block shrink-0' },
  template: `
    <span
      class="grid place-items-center overflow-hidden rounded-full bg-brand-blue pt-[0.1em] font-display font-bold text-white ring-2 ring-paper"
      [class]="size() === 'lg' ? 'size-28 text-4xl' : 'size-10 text-sm'"
    >
      @if (photo(); as src) {
        <img [src]="src" [alt]="'Foto de ' + name()" class="size-full object-cover" />
      } @else {
        <span aria-hidden="true">{{ initials() }}</span>
        <span class="sr-only">{{ name() }}</span>
      }
    </span>
  `,
})
export class Avatar {
  readonly name = input('');
  readonly photo = input<string | null>(null);
  readonly size = input<'sm' | 'lg'>('sm');

  protected readonly initials = computed(
    () =>
      this.name()
        .split(' ')
        .filter(Boolean)
        .map((word) => word[0])
        .slice(0, 2)
        .join('')
        .toUpperCase() || '?',
  );
}
