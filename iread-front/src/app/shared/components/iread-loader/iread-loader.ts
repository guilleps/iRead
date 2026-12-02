import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';

/** Duración de una ola completa (segundos). */
const PERIOD = 1.6;
/** Desfase entre letras (radianes): crea el efecto de ola. */
const LETTER_DELAY = 0.6;
/** Colores del logo iRead (tokens de marca + respaldo si no están definidos). */
const LOGO_COLORS = {
  sky: ['--color-brand-sky', '#91d2ee'],
  pink: ['--color-brand-pink', '#e870a6'],
  yellow: ['--color-brand-yellow', '#fdb95c'],
  green: ['--color-brand-green', '#c9e167'],
} as const;
type LogoColor = keyof typeof LOGO_COLORS;

/** Color de cada letra, igual que el logo: i R e a d. */
const LETTER_COLORS: Record<string, LogoColor> = {
  i: 'sky',
  R: 'pink',
  e: 'yellow',
  a: 'green',
  d: 'sky',
};

interface Glyph {
  char: string;
  width: number;
  x: number;
}

/**
 * Animación propia en <canvas>: las letras de "iRead" saltan en ola
 * y el punto de la "i" da un salto extra, como saludando. Colores del logo iRead.
 *
 * - Nítida en pantallas retina (escala por devicePixelRatio).
 * - Se adapta al ancho disponible (ResizeObserver).
 * - Respeta `prefers-reduced-motion` (dibuja un fotograma estático).
 * - Cancela el requestAnimationFrame al destruirse.
 */
@Component({
  selector: 'app-iread-loader',
  host: {
    class: 'block w-80 max-w-full',
    role: 'img',
    '[attr.aria-label]': 'label()',
  },
  template: `<canvas #canvas class="block aspect-2/1 w-full"></canvas>`,
})
export class IreadLoader {
  /** Texto accesible para lectores de pantalla. */
  readonly label = input('Cargando');

  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  private ctx: CanvasRenderingContext2D | null = null;
  private frameId = 0;
  private cssWidth = 0;
  private cssHeight = 0;
  private colors = Object.fromEntries(
    Object.entries(LOGO_COLORS).map(([name, [, fallback]]) => [name, fallback]),
  ) as Record<LogoColor, string>;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const canvas = this.canvasRef().nativeElement;
      this.ctx = canvas.getContext('2d');
      if (!this.ctx) return;

      this.colors = this.readBrandColors();
      const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

      const resize = new ResizeObserver(() => {
        this.resize(canvas);
        if (reducedMotion) this.draw(0);
      });
      resize.observe(canvas);
      destroyRef.onDestroy(() => resize.disconnect());

      // Esperar a League Spartan para no dibujar con la fuente de respaldo.
      document.fonts.load(this.font(48)).finally(() => {
        this.resize(canvas);
        if (reducedMotion) {
          this.draw(0);
          return;
        }
        const start = performance.now();
        const loop = (now: number) => {
          this.draw((now - start) / 1000);
          this.frameId = requestAnimationFrame(loop);
        };
        this.frameId = requestAnimationFrame(loop);
      });
    });

    destroyRef.onDestroy(() => cancelAnimationFrame(this.frameId));
  }

  private font(size: number): string {
    return `800 ${size}px "League Spartan", Roboto, Arial, sans-serif`;
  }

  private readBrandColors(): Record<LogoColor, string> {
    const styles = getComputedStyle(document.documentElement);
    return Object.fromEntries(
      Object.entries(LOGO_COLORS).map(([name, [token, fallback]]) => [
        name,
        styles.getPropertyValue(token).trim() || fallback,
      ]),
    ) as Record<LogoColor, string>;
  }

  private resize(canvas: HTMLCanvasElement): void {
    const dpr = window.devicePixelRatio || 1;
    this.cssWidth = canvas.clientWidth;
    this.cssHeight = canvas.clientHeight;
    canvas.width = Math.round(this.cssWidth * dpr);
    canvas.height = Math.round(this.cssHeight * dpr);
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** Dibuja un fotograma en el instante `t` (segundos). */
  private draw(t: number): void {
    const ctx = this.ctx;
    const w = this.cssWidth;
    const h = this.cssHeight;
    if (!ctx || !w || !h) return;

    ctx.clearRect(0, 0, w, h);

    const fontSize = h * 0.42;
    const baseline = h * 0.7;
    const gap = fontSize * 0.04;
    ctx.font = this.font(fontSize);
    ctx.textBaseline = 'alphabetic';

    // La "i" se dibuja a mano (palito + punto) para animar el punto aparte.
    const stemWidth = fontSize * 0.15;
    const xHeight = ctx.measureText('x').actualBoundingBoxAscent;
    const glyphs: Glyph[] = [
      { char: 'i', width: stemWidth, x: 0 },
      ...['R', 'e', 'a', 'd'].map((char) => ({ char, width: ctx.measureText(char).width, x: 0 })),
    ];
    const total = glyphs.reduce((sum, g) => sum + g.width, 0) + gap * (glyphs.length - 1) + gap * 2;
    let x = (w - total) / 2;
    glyphs.forEach((g, i) => {
      g.x = x;
      x += g.width + gap + (i === 0 ? gap * 2 : 0);
    });

    glyphs.forEach((glyph, i) => {
      const phase = (t / PERIOD) * Math.PI * 2 - i * LETTER_DELAY;
      // 0 en el suelo, 1 en lo más alto del salto
      const lift = Math.pow(Math.max(0, Math.sin(phase)), 1.4);
      const jump = lift * fontSize * 0.32;
      const centerX = glyph.x + glyph.width / 2;

      // Sombra: se achica y aclara cuando la letra sube
      ctx.save();
      ctx.fillStyle = `rgba(0, 0, 0, ${0.14 * (1 - 0.6 * lift)})`;
      ctx.beginPath();
      ctx.ellipse(
        centerX,
        baseline + fontSize * 0.09,
        Math.max(glyph.width * 0.55, stemWidth) * (1 - 0.35 * lift),
        fontSize * 0.045,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();

      // Letra con un leve estiramiento en el aire
      ctx.save();
      ctx.translate(centerX, baseline - jump);
      ctx.scale(1 - 0.05 * lift, 1 + 0.08 * lift);
      // Sombra suave para que los tonos claros se lean sobre fondo gris
      ctx.shadowColor = 'rgba(0, 0, 0, 0.12)';
      ctx.shadowBlur = fontSize * 0.04;
      ctx.shadowOffsetY = fontSize * 0.02;
      ctx.fillStyle = this.colors[LETTER_COLORS[glyph.char]];

      if (glyph.char === 'i') {
        this.roundRect(ctx, -stemWidth / 2, -xHeight, stemWidth, xHeight, stemWidth * 0.3);

        // El punto "saluda": salto extra con retraso respecto al palito
        const wave = Math.max(0, Math.sin(phase - 0.7));
        const dotRadius = stemWidth * 0.62;
        const dotY = -xHeight - dotRadius * 1.9 - wave * fontSize * 0.22;
        ctx.fillStyle = this.colors.yellow;
        ctx.beginPath();
        ctx.arc(0, dotY, dotRadius, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(glyph.char, 0, 0);
      }
      ctx.restore();
    });
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
  ): void {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }
}
