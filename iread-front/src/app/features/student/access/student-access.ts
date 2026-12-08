import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { BackButton } from '../../../shared/components/back-button/back-button';
import { CodeInput } from '../../../shared/components/code-tiles/code-tiles';
import { ACCESS_CODE_LENGTH } from '../../../shared/models/story.model';
import { formatAccessCode, isAccessCode } from '../../../shared/utils/access-code';
import { createCooldown } from '../../../shared/utils/cooldown';
import { StudentSession } from '../student-session';

/** Mismo límite que `AttemptJoinRequest` del backend. */
const MIN_NAME = 2;
const MAX_NAME = 60;

/**
 * Ingreso del estudiante: código de acceso y nombre (antes body2-interactua).
 * Con el enlace directo (`/student/join/:code`) el código ya viene incluido
 * y el estudiante solo ingresa su nombre.
 */
@Component({
  selector: 'app-student-access',
  imports: [FormsModule, BackButton, CodeInput],
  templateUrl: './student-access.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class StudentAccess implements OnInit {
  /** Código del enlace directo (parámetro de ruta). */
  readonly linkCode = input<string>(undefined, { alias: 'code' });

  private readonly router = inject(Router);
  private readonly session = inject(StudentSession);

  protected readonly maxName = MAX_NAME;
  protected readonly codeLength = ACCESS_CODE_LENGTH;
  protected readonly step = signal<1 | 2>(1);
  protected readonly code = signal(this.session.accessCode());
  protected readonly codeComplete = computed(() => isAccessCode(this.code()));
  protected readonly name = signal(this.session.name());
  protected readonly checking = signal(false);
  protected readonly joining = signal(false);
  protected readonly codeError = signal<string | null>(null);
  protected readonly nameError = signal<string | null>(null);
  /** Título y portada de la historia validada (se muestran en el paso 2). */
  protected readonly storyTitle = signal<string | null>(null);
  protected readonly storyCover = signal<string | null>(null);
  protected readonly formattedCode = computed(() => formatAccessCode(this.code()));
  /**
   * Tras muchos códigos incorrectos el backend responde 429: se espera lo que indique
   * Retry-After antes de dejar reintentar (y al terminar se quita el aviso).
   */
  protected readonly cooldown = createCooldown(() => {
    this.codeError.set(null);
    this.nameError.set(null);
  });

  ngOnInit(): void {
    const code = this.linkCode()?.trim();
    if (code) {
      this.code.set(code);
      this.submitCode();
    }
  }

  protected async submitCode(): Promise<void> {
    if (!this.codeComplete() || this.checking() || this.cooldown.active()) return;
    this.checking.set(true);
    this.codeError.set(null);
    try {
      // 404: el código no existe · 410: la historia ya cerró.
      const access = await this.session.checkCode(this.code());
      this.storyTitle.set(access.title);
      this.storyCover.set(access.coverUrl);
      this.step.set(2);
    } catch (error) {
      this.codeError.set(
        this.describe(error, 'Demasiados códigos incorrectos. Revisa el código con tu docente.'),
      );
    } finally {
      this.checking.set(false);
    }
  }

  /** Registra al estudiante en la sala de espera: desde aquí el docente ya lo ve. */
  protected async submitName(): Promise<void> {
    const name = this.name().trim();
    if (name.length < MIN_NAME) {
      this.nameError.set(`Tu nombre debe tener al menos ${MIN_NAME} letras.`);
      return;
    }
    if (this.joining() || this.cooldown.active()) return;
    this.joining.set(true);
    this.nameError.set(null);
    try {
      await this.session.join(name);
      await this.router.navigateByUrl(URLS.student.waitingRoom);
    } catch (error) {
      // 404/410: la historia se eliminó o cerró mientras escribía su nombre.
      this.nameError.set(
        this.describe(error, 'Demasiados ingresos desde esta conexión. Espera un momento.'),
      );
    } finally {
      this.joining.set(false);
    }
  }

  /** Mensaje del error; si es un 429, además bloquea el formulario durante la espera. */
  private describe(error: unknown, tooManyMessage: string): string {
    if (hasStatus(error, 429)) {
      this.cooldown.start(error.retryAfter ?? 30);
      return tooManyMessage;
    }
    return errorMessage(error);
  }
}
