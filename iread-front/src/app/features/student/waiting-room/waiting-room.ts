import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { IreadLoader } from '../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../shared/components/page/page';
import { StudentSession } from '../student-session';

/** Cada cuánto se consulta si el docente ya inició la historia. */
export const WAITING_POLL_MS = 5000;

/**
 * Sala de espera (antes body-espera): consulta hasta que el docente inicia la historia,
 * entonces registra al estudiante y pasa a las preguntas.
 */
@Component({
  selector: 'app-waiting-room',
  imports: [Page, IreadLoader, RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page [backLink]="urls.student.access" centered>
      <h1 class="page-title mb-10">Has ingresado a la historia</h1>
      @if (closedMessage(); as message) {
        <p class="mb-8 text-2xl font-bold text-red-600" role="alert">{{ message }}</p>
        <a [routerLink]="urls.student.access" class="btn btn-orange">Ingresar otro código</a>
      } @else {
        <app-iread-loader label="Esperando, cargando la historia" />
        <p class="mt-10 text-2xl font-bold md:text-3xl" role="status">
          {{
            starting()
              ? 'Preparando tu historia...'
              : 'Esperando a que el docente inicie la historia...'
          }}
        </p>
        @if (notice(); as message) {
          <p class="mt-4 text-base text-gray-500">{{ message }}</p>
        }
      }
    </app-page>
  `,
})
export class WaitingRoom implements OnInit {
  protected readonly urls = URLS;

  private readonly session = inject(StudentSession);
  private readonly router = inject(Router);
  private timer?: ReturnType<typeof setTimeout>;
  private destroyed = false;

  protected readonly starting = signal(false);
  /** La historia ya no está disponible: se deja de esperar. */
  protected readonly closedMessage = signal<string | null>(null);
  /** Problema pasajero (ej. sin conexión): se sigue intentando. */
  protected readonly notice = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.timer);
    });
  }

  ngOnInit(): void {
    if (this.session.attempt()) {
      this.router.navigateByUrl(URLS.student.quiz);
    } else if (this.session.access()?.open) {
      this.enter();
    } else {
      this.schedule();
    }
  }

  private schedule(): void {
    if (!this.destroyed) this.timer = setTimeout(() => this.check(), WAITING_POLL_MS);
  }

  private async check(): Promise<void> {
    try {
      const access = await this.session.refreshAccess();
      this.notice.set(null);
      if (access.open) {
        await this.enter();
        return;
      }
    } catch (error) {
      if (this.stopIfClosed(error)) return;
      this.notice.set(errorMessage(error));
    }
    this.schedule();
  }

  private async enter(): Promise<void> {
    this.starting.set(true);
    try {
      await this.session.startAttempt();
      if (!this.destroyed) await this.router.navigateByUrl(URLS.student.quiz);
    } catch (error) {
      this.starting.set(false);
      if (this.stopIfClosed(error)) return;
      this.notice.set(errorMessage(error));
      this.schedule();
    }
  }

  /** 404/410: el código dejó de servir (la eliminaron o ya cerró). */
  private stopIfClosed(error: unknown): boolean {
    if (!hasStatus(error, 404, 410)) return false;
    this.closedMessage.set(error.message);
    return true;
  }
}
