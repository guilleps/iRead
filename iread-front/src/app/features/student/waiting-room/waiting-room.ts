import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage, hasStatus } from '../../../core/api/api-error';
import { URLS } from '../../../core/routing/app-paths';
import { IreadLoader } from '../../../shared/components/iread-loader/iread-loader';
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
  imports: [IreadLoader, RouterLink],
  host: { class: 'flex flex-1 flex-col' },
  template: `
    <section
      class="flex flex-1 flex-col items-center justify-center bg-brand-yellow px-4 pt-28 pb-16 text-center sm:pt-32"
    >
      @if (closedMessage(); as message) {
        <div class="kid-card w-full max-w-lg px-6 py-10 sm:px-10">
          <h1 class="text-[2rem] leading-tight font-extrabold text-brand-blue">
            Esta historia ya no está abierta
          </h1>
          <p class="mt-4 text-xl text-bad" role="alert">{{ message }}</p>
          <a [routerLink]="urls.student.access" class="btn-play mt-8 w-full sm:w-auto">
            Escribir otro código
          </a>
        </div>
      } @else {
        <!-- Gafete: el nombre con el que el docente lo ve en la sala -->
        <div class="kid-card relative w-full max-w-lg px-6 pt-12 pb-9 sm:px-10">
          <span
            class="absolute top-4 left-1/2 h-2.5 w-14 -translate-x-1/2 rounded-full bg-desk shadow-[inset_0_1px_2px_rgb(20_40_80/0.25)]"
            aria-hidden="true"
          ></span>
          <p class="font-display text-xl text-ink-soft">Hola,</p>
          <h1 class="mt-1 text-[2.5rem] leading-[1.05] font-extrabold break-words text-brand-blue">
            {{ session.name() }}
          </h1>
          @if (session.access(); as access) {
            <p class="mt-3 text-lg text-ink-soft">«{{ access.title }}»</p>
          }

          <app-iread-loader class="mx-auto mt-6 w-64" label="Esperando que empiece la historia" />

          <p class="font-display text-[1.625rem] leading-tight font-bold text-ink" role="status">
            {{
              starting() ? 'Preparando tu historia…' : 'Espera a que tu docente empiece la historia'
            }}
          </p>
          <p class="mt-2 text-lg text-ink-soft">Ya estás en la sala: el docente ya puede verte.</p>
          @if (notice(); as message) {
            <p class="mt-4 rounded-xl bg-desk px-4 py-2 text-base text-ink-soft">{{ message }}</p>
          }
        </div>

        <a
          [routerLink]="urls.student.access"
          class="mt-8 rounded-lg px-3 py-2 font-display text-lg font-semibold text-ink underline-offset-4 hover:underline"
        >
          Salir de la sala
        </a>
      }
    </section>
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
