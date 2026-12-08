import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { URLS } from '../../core/routing/app-paths';
import { CodeInput, tileColor } from '../../shared/components/code-tiles/code-tiles';
import { isAccessCode } from '../../shared/utils/access-code';
import { TestimonialCarousel } from './testimonial-carousel/testimonial-carousel';

@Component({
  selector: 'app-landing',
  imports: [FormsModule, RouterLink, CodeInput, TestimonialCarousel],
  templateUrl: './landing.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class Landing {
  protected readonly urls = URLS;
  protected readonly tileColor = tileColor;

  private readonly router = inject(Router);

  /** Código escrito en la puerta del estudiante. */
  protected readonly code = signal('');
  protected readonly codeComplete = computed(() => isAccessCode(this.code()));

  protected readonly steps = [
    {
      title: 'Crea la historia',
      text: 'Sube una imagen o un video por cada parte y escribe su pregunta con las respuestas.',
    },
    {
      title: 'Comparte el código',
      text: 'Proyéctalo en la pizarra o envía el enlace o el QR. Tú decides cuánto tiempo estará abierta.',
    },
    {
      title: 'Tus estudiantes leen y responden',
      text: 'Entran con el código y su nombre desde la computadora, la tableta o el celular.',
    },
    {
      title: 'Revisa los resultados',
      text: 'El puntaje de cada estudiante sobre 20, quién terminó y qué palabras consultaron.',
    },
  ];

  protected readonly goals = [
    {
      role: 'Para docentes',
      description: 'Prepara una lectura en minutos y obtén los resultados sin corregir a mano.',
      points: [
        'Historias con imágenes o con videos',
        'Tiempo de respuesta a tu medida',
        'Resultados por estudiante',
      ],
      field: 'bg-brand-pink',
    },
    {
      role: 'Para estudiantes',
      description: 'Leen, responden y saben al momento cómo les fue.',
      points: [
        'Entran solo con un código y su nombre',
        'Letra grande y clara, pensada para leer',
        'Su puntaje apenas terminan',
      ],
      field: 'bg-brand-green',
    },
  ];

  /** El enlace directo valida el código y pide el nombre. */
  protected join(): void {
    if (this.codeComplete()) this.router.navigateByUrl(URLS.student.join(this.code()));
  }
}
