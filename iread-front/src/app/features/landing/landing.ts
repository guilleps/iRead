import { Component } from '@angular/core';
import { URLS } from '../../core/routing/app-paths';
import { RouterLink } from '@angular/router';
import { TestimonialCarousel } from './testimonial-carousel/testimonial-carousel';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, TestimonialCarousel],
  templateUrl: './landing.html',
})
export class Landing {
  protected readonly urls = URLS;

  protected readonly features = [
    {
      text: 'Crea historias con imágenes, texto y audio. Añade preguntas y actividades interactivas de forma fácil e intuitiva.',
      // Lápiz
      iconPath:
        'm16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10',
    },
    {
      text: 'Comparte tus historias con tus estudiantes y evalúa su comprensión lectora a través de su interacción.',
      // Gráfico de barras
      iconPath:
        'M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z',
    },
  ];

  protected readonly goals = [
    {
      role: 'Docentes',
      description: 'Perfeccionar la calidad de educación efectiva con herramientas interactivas.',
    },
    {
      role: 'Estudiantes',
      description: 'Mejorar la comprensión lectora y habilidades del pensamiento crítico.',
    },
  ];
}
