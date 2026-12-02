import { Component, inject, input, OnInit, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { StoriesStore } from '../../../shared/data/stories.store';
import { hasExpired } from '../../../shared/utils/availability';
import { StudentSession } from '../student-session';

/**
 * Ingreso del estudiante: código de acceso y nombre (antes body2-interactua).
 * Con el enlace directo (`/student/join/:code`) el código ya viene incluido
 * y el estudiante solo ingresa su nombre.
 */
@Component({
  selector: 'app-student-access',
  imports: [FormsModule, CardPage],
  templateUrl: './student-access.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StudentAccess implements OnInit {
  /** Código del enlace directo (parámetro de ruta). */
  readonly linkCode = input<string>(undefined, { alias: 'code' });

  private readonly router = inject(Router);
  private readonly session = inject(StudentSession);
  private readonly stories = inject(StoriesStore);
  protected readonly codeError = signal<string | null>(null);

  protected readonly step = signal<1 | 2>(1);
  protected readonly code = signal(this.session.accessWord());
  protected readonly name = signal(this.session.name());

  ngOnInit(): void {
    const code = this.linkCode()?.trim();
    if (code) {
      this.code.set(code);
      this.submitCode();
    }
  }

  protected submitCode(): void {
    if (!this.code().trim()) return;
    // TODO: validar la palabra de acceso contra el backend (StudentService.accessStory).
    if (hasExpired(this.stories.findByAccessWord(this.code()))) {
      this.codeError.set('Esta historia ya cerró. Pídele a tu docente un nuevo código.');
      return;
    }
    this.codeError.set(null);
    this.session.accessWord.set(this.code().trim());
    this.step.set(2);
  }

  protected submitName(): void {
    if (!this.name().trim()) return;
    // TODO: registrar al estudiante en el backend (StudentService.enterName).
    this.session.name.set(this.name().trim());
    this.router.navigateByUrl(URLS.student.waitingRoom);
  }
}
