import { Component, inject, signal } from '@angular/core';
import { URLS } from '../../../core/routing/app-paths';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { StudentSession } from '../student-session';

/** Ingreso del estudiante: código de acceso y nombre (antes body2-interactua). */
@Component({
  selector: 'app-student-access',
  imports: [FormsModule, CardPage],
  templateUrl: './student-access.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StudentAccess {
  private readonly router = inject(Router);
  private readonly session = inject(StudentSession);

  protected readonly step = signal<1 | 2>(1);
  protected readonly code = signal(this.session.accessWord());
  protected readonly name = signal(this.session.name());

  protected submitCode(): void {
    if (!this.code().trim()) return;
    // TODO: validar la palabra de acceso contra el backend (StudentService.accessStory).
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
