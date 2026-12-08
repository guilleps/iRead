import { Component, computed, input, model, signal } from '@angular/core';
import { ACCESS_CODE_LENGTH } from '../../models/story.model';
import { normalizeAccessCode } from '../../utils/access-code';

/** Colores de las letras del logo, en orden: i (cielo) R (rosa) e (mostaza) a (lima). */
const TILE_COLORS = ['bg-brand-sky', 'bg-brand-pink', 'bg-brand-yellow', 'bg-brand-green'];

/** Color de ficha para la posición `index` (se repite la secuencia del logo). */
export const tileColor = (index: number): string => TILE_COLORS[index % TILE_COLORS.length];
/** El código se dicta en dos grupos ("482 9173"): separación después de este índice. */
const GROUP_BREAK = 3;

const TILE =
  'grid h-[1.7em] w-[1.38em] place-items-center rounded-[0.26em] pt-[0.12em] font-display leading-none font-extrabold tabular-nums text-ink';
/** Grosor de cartulina: el borde inferior un poco más oscuro. */
const THICKNESS = 'shadow-[inset_0_-0.09em_0_rgb(20_40_80/0.16)]';

/**
 * Las fichas se dimensionan con el ancho de su contenedor (unidades `cqi`): las 7 fichas
 * ocupan ~11em, así que 8.8cqi las hace caber en cualquier tarjeta, panel o diálogo.
 */
const SIZES = {
  /** Dentro de una tarjeta (ingreso del estudiante, diálogos). */
  lg: 'gap-[0.16em] text-[clamp(1.25rem,8.8cqi,2.75rem)]',
  /** Para proyectar en el aula. */
  xl: 'gap-[0.14em] text-[clamp(1.5rem,8.8cqi,5.5rem)]',
} as const;

/**
 * Código de acceso como fichas de colores (los del logo). Es el mismo objeto en las dos vistas:
 * el docente lo proyecta con `<app-code-tiles>` y el estudiante lo escribe en `<app-code-input>`.
 */
@Component({
  selector: 'app-code-tiles',
  host: {
    class: 'block w-full @container',
    role: 'img',
    '[attr.aria-label]': '"Código " + spoken()',
  },
  template: `
    <div
      class="flex items-center"
      [class]="sizes[size()] + (align() === 'center' ? ' justify-center' : '')"
    >
      @for (digit of digits(); track $index) {
        @if ($index === groupBreak) {
          <!-- Espacio real: el texto copiado o leído queda "482 9173" -->
          <span class="w-[0.3em] overflow-hidden">{{ ' ' }}</span>
        }
        <span [class]="tile + ' ' + thickness + ' ' + color($index)">{{ digit }}</span>
      }
    </div>
  `,
})
export class CodeTiles {
  readonly code = input.required<string>();
  readonly size = input<keyof typeof SIZES>('lg');
  readonly align = input<'start' | 'center'>('center');

  protected readonly sizes = SIZES;
  protected readonly tile = TILE;
  protected readonly thickness = THICKNESS;
  protected readonly groupBreak = GROUP_BREAK;
  protected readonly digits = computed(() => [...normalizeAccessCode(this.code())]);
  /** Para lectores de pantalla: "4 8 2, 9 1 7 3". */
  protected readonly spoken = computed(() => {
    const d = this.digits();
    return `${d.slice(0, GROUP_BREAK).join(' ')}, ${d.slice(GROUP_BREAK).join(' ')}`;
  });

  protected readonly color = tileColor;
}

/**
 * Campo del código de acceso: un `<input>` real (teclado numérico, pegar, autocompletar)
 * transparente sobre las fichas. Cada dígito escrito "cae" en su ficha y toma su color.
 */
@Component({
  selector: 'app-code-input',
  host: { class: 'relative block w-full @container' },
  template: `
    <input
      class="absolute inset-0 z-10 size-full cursor-text text-base opacity-0"
      type="text"
      inputmode="numeric"
      autocomplete="one-time-code"
      spellcheck="false"
      [id]="inputId()"
      [attr.name]="inputId()"
      [attr.aria-describedby]="describedBy() || null"
      [attr.aria-invalid]="invalid() || null"
      [attr.maxlength]="length + 2"
      [value]="value()"
      [disabled]="disabled()"
      (input)="onInput($event)"
      (focus)="focused.set(true)"
      (blur)="focused.set(false)"
    />
    <!-- Con el código completo no hay ficha activa: el foco se marca en todo el grupo -->
    <div
      class="mx-auto flex w-fit items-center rounded-[0.36em] outline-offset-[0.18em]"
      [class]="sizes.lg"
      [class.outline-3]="focused() && complete()"
      [class.outline-brand-blue]="focused() && complete()"
      aria-hidden="true"
    >
      @for (slot of slots(); track $index) {
        @if ($index === groupBreak) {
          <span class="w-[0.3em]"></span>
        }
        <span [class]="tile + ' ' + slotClass($index, slot)" [class.animate-tile-pop]="!!slot">
          @if (slot) {
            {{ slot }}
          } @else if (isActive($index)) {
            <span class="mb-[0.1em] block h-[0.9em] w-[0.08em] animate-caret bg-brand-blue"></span>
          }
        </span>
      }
    </div>
  `,
})
export class CodeInput {
  /** Dígitos escritos (sin espacios). */
  readonly value = model('');
  readonly inputId = input('accessCode');
  readonly invalid = input(false);
  readonly disabled = input(false);
  readonly describedBy = input('');

  protected readonly length = ACCESS_CODE_LENGTH;
  protected readonly sizes = SIZES;
  protected readonly tile = TILE;
  protected readonly groupBreak = GROUP_BREAK;
  protected readonly focused = signal(false);

  protected readonly slots = computed(() => {
    const digits = normalizeAccessCode(this.value());
    return Array.from({ length: ACCESS_CODE_LENGTH }, (_, i) => digits[i] ?? '');
  });

  protected readonly complete = computed(
    () => normalizeAccessCode(this.value()).length === ACCESS_CODE_LENGTH,
  );

  protected onInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    const digits = normalizeAccessCode(el.value).slice(0, ACCESS_CODE_LENGTH);
    el.value = digits;
    this.value.set(digits);
  }

  /** La ficha donde cae el próximo dígito (la última si ya está completo). */
  protected isActive(index: number): boolean {
    if (!this.focused() || this.complete()) return false;
    return index === normalizeAccessCode(this.value()).length;
  }

  protected slotClass(index: number, slot: string): string {
    if (slot) return `${THICKNESS} ${tileColor(index)}`;
    const ring = this.invalid()
      ? 'border-bad'
      : this.isActive(index)
        ? 'border-brand-blue'
        : 'border-ink/20';
    return `border-[0.06em] bg-paper ${ring}`;
  }
}
