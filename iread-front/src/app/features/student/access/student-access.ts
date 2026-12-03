import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { CardPage } from '../../../shared/components/card-page/card-page';
import { StudentSession } from '../student-session';

/** Mismo límite que `AttemptStartRequest` del backend. */
const MIN_NAME = 2;
const MAX_NAME = 60;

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

  protected readonly maxName = MAX_NAME;
  protected readonly step = signal<1 | 2>(1);
  protected readonly code = signal(this.session.accessWord());
  protected readonly name = signal(this.session.name());
  protected readonly checking = signal(false);
  protected readonly codeError = signal<string | null>(null);
  protected readonly nameError = signal<string | null>(null);
  /** Título de la historia validada (se muestra en el paso 2). */
  protected readonly storyTitle = signal<string | null>(null);

  ngOnInit(): void {
    const code = this.linkCode()?.trim();
    if (code) {
      this.code.set(code);
      this.submitCode();
    }
  }

  protected async submitCode(): Promise<void> {
    if (!this.code().trim() || this.checking()) return;
    this.checking.set(true);
    this.codeError.set(null);
    try {
      // 404: el código no existe · 410: la historia ya cerró.
      const access = await this.session.checkCode(this.code());
      this.storyTitle.set(access.title);
      this.step.set(2);
    } catch (error) {
      this.codeError.set(errorMessage(error));
    } finally {
      this.checking.set(false);
    }
  }

  protected submitName(): void {
    const name = this.name().trim();
    if (name.length < MIN_NAME) {
      this.nameError.set(`Tu nombre debe tener al menos ${MIN_NAME} letras.`);
      return;
    }
    this.nameError.set(null);
    this.session.setName(name);
    this.router.navigateByUrl(URLS.student.waitingRoom);
  }
}
