import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { IreadLoader } from '../../../shared/components/iread-loader/iread-loader';
import { Page } from '../../../shared/components/page/page';
import { createPolling } from '../../../shared/utils/polling';
import { StudentSession } from '../student-session';

/**
 * Cada cuánto la sala de espera da señales de vida (y pregunta si ya empezó).
 * El backend deja de mostrar al estudiante tras 15 s sin señales.
 */
export const HEARTBEAT_MS = 5000;

/**
 * Sala de espera (antes body-espera): el estudiante ya está registrado y el docente lo ve.
 * Envía una señal de vida periódica hasta que el docente inicia la historia; entonces
 * pide las preguntas y pasa a responder.
 */
@Component({
  selector: 'app-waiting-room',
  imports: [Page, IreadLoader, RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <app-page [backLink]="urls.student.access" centered>
      <h1 class="page-title mb-4">Has ingresado a la historia</h1>
      <p class="mb-10 text-xl">
        <strong>{{ session.name() }}</strong>, el docente ya puede verte en la sala de espera.
      </p>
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
  protected readonly session = inject(StudentSession);

  private readonly router = inject(Router);
  private destroyed = false;
  /** No se pausa con la pestaña oculta: el docente debe seguir viendo al estudiante. */
  private readonly heartbeats = createPolling(() => this.check(), {
    intervalMs: HEARTBEAT_MS,
    pauseWhenHidden: false,
  });

  protected readonly starting = signal(false);
  /** La historia ya no está disponible: se deja de esperar. */
  protected readonly closedMessage = signal<string | null>(null);
  /** Problema pasajero (ej. sin conexión): se sigue intentando. */
  protected readonly notice = signal<string | null>(null);

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));
  }

  ngOnInit(): void {
    if (this.session.attempt()) {
      this.router.navigateByUrl(URLS.student.quiz);
      return;
    }
    // La primera señal sale de inmediato (también al recargar la página).
    this.heartbeats.start();
  }

  private async check(): Promise<void> {
    try {
      const status = await this.session.heartbeat();
      this.notice.set(null);
      if (status.open) await this.enter();
    } catch (error) {
      if (!this.stopIfClosed(error)) this.notice.set(errorMessage(error));
    }
  }

  private async enter(): Promise<void> {
    this.heartbeats.stop();
    this.starting.set(true);
    try {
      await this.session.startAttempt();
      if (!this.destroyed) await this.router.navigateByUrl(URLS.student.quiz);
    } catch (error) {
      this.starting.set(false);
      if (this.stopIfClosed(error)) return;
      this.notice.set(errorMessage(error));
      this.heartbeats.start();
    }
  }

  /** 404/410: el código dejó de servir (la eliminaron o ya cerró). */
  private stopIfClosed(error: unknown): boolean {
    if (!hasStatus(error, 404, 410)) return false;
    this.heartbeats.stop();
    this.closedMessage.set(error.message);
    return true;
  }
}
