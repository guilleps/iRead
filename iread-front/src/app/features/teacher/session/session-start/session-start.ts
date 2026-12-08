import { DOCUMENT } from '@angular/common';
import {
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../../../core/api/api-error';
import { URLS } from '../../../../core/routing/app-paths';
import { CodeTiles, tileColor } from '../../../../shared/components/code-tiles/code-tiles';
import { ConfirmService } from '../../../../shared/components/confirm-dialog/confirm.service';
import { Dialog } from '../../../../shared/components/dialog/dialog';
import { Page } from '../../../../shared/components/page/page';
import { ShareStory } from '../../../../shared/components/share-story/share-story';
import { Story, StoryResults, WaitingStudent } from '../../../../shared/models/story.model';
import { formatAccessCode } from '../../../../shared/utils/access-code';
import { createPolling } from '../../../../shared/utils/polling';
import { StoriesStore } from '../../data/stories.store';
import { AvailabilityPicker } from '../availability-picker/availability-picker';

/** Cada cuánto se actualiza la sala de espera mientras el docente aún no inicia. */
export const WAITING_ROOM_REFRESH_MS = 3000;

/**
 * Antes de iniciar (antes body-iniciando): genera el código de acceso de esta sesión para
 * compartirlo, muestra en tiempo real quiénes esperan y deja elegir cuánto tiempo estará abierta.
 */
@Component({
  selector: 'app-session-start',
  imports: [Page, RouterLink, Dialog, ShareStory, AvailabilityPicker, CodeTiles],
  templateUrl: './session-start.html',
  host: { class: 'flex flex-1 flex-col' },
})
export class SessionStart implements OnInit {
  protected readonly urls = URLS;
  protected readonly tileColor = tileColor;
  /** Dirección que el docente dicta o proyecta (ej. iread.pe). */
  protected readonly host = inject(DOCUMENT).location.host;

  /** Resuelta por storyResolver. */
  readonly story = input.required<Story>();
  /** La historia con su sesión actual (cambia al generar el código). */
  protected readonly current = linkedSignal(() => this.story());

  private readonly stories = inject(StoriesStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);
  protected readonly picker = viewChild(AvailabilityPicker);

  protected readonly preparing = signal(false);
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly sharing = signal(false);
  protected readonly waiting = signal<WaitingStudent[]>([]);

  /**
   * Resultados de la sesión anterior: cada sesión es de una clase, así que antes de empezar
   * otra el docente los descarga si quiere y los borra.
   */
  protected readonly previous = signal<StoryResults | null>(null);
  protected readonly exporting = signal(false);
  protected readonly exported = signal(false);
  protected readonly clearing = signal(false);
  protected readonly previousError = signal<string | null>(null);

  protected readonly code = computed(() => {
    const code = this.current().accessCode;
    return code && this.current().status !== 'closed' ? formatAccessCode(code) : null;
  });
  protected readonly shareable = computed(() => {
    const { title, accessCode } = this.current();
    return accessCode ? { title, accessCode } : null;
  });

  private readonly waitingRoom = createPolling(() => this.refreshWaitingRoom(), {
    intervalMs: WAITING_ROOM_REFRESH_MS,
  });

  async ngOnInit(): Promise<void> {
    const { status } = this.current();
    if (status === 'open') return;
    if (status !== 'not-started' && (await this.hasPreviousResults())) return;
    this.setUp();
  }

  /** Descarga el Excel de la sesión anterior; el aviso sigue abierto para continuar. */
  protected async exportPrevious(): Promise<void> {
    this.exporting.set(true);
    this.previousError.set(null);
    try {
      await this.stories.exportResults(this.current());
      this.exported.set(true);
    } catch (error) {
      this.previousError.set(errorMessage(error, 'No se pudo descargar el Excel.'));
    } finally {
      this.exporting.set(false);
    }
  }

  /** Borra los resultados anteriores y prepara la sesión nueva. */
  protected async discardPrevious(): Promise<void> {
    this.clearing.set(true);
    this.previousError.set(null);
    try {
      await this.stories.clearResults(this.current().id);
      this.previous.set(null);
      this.setUp();
    } catch (error) {
      this.previousError.set(errorMessage(error, 'No se pudieron borrar los resultados.'));
    } finally {
      this.clearing.set(false);
    }
  }

  /** Sin decidir qué hacer con los resultados anteriores no se inicia: vuelve al listado. */
  protected leave(): void {
    if (this.clearing()) return;
    this.router.navigateByUrl(URLS.teacher.stories);
  }

  /** Genera otro código. Quienes esperaban con el anterior tienen que volver a entrar. */
  protected async regenerate(): Promise<void> {
    const count = this.waiting().length;
    if (
      count > 0 &&
      !(await this.confirm.ask({
        title: '¿Generar otro código?',
        message: `${count === 1 ? 'El estudiante que espera tendrá' : `Los ${count} estudiantes que esperan tendrán`} que ingresar el código nuevo.`,
        cancelLabel: 'Conservar el código',
        confirmLabel: 'Generar otro',
      }))
    ) {
      return;
    }
    await this.prepare();
  }

  protected async begin(): Promise<void> {
    const availability = this.picker()?.availability();
    if (!availability) return;
    this.waitingRoom.stop();
    this.starting.set(true);
    this.error.set(null);
    try {
      await this.stories.start(this.current().id, availability);
      await this.router.navigateByUrl(URLS.teacher.sessionLive(this.current().id));
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo iniciar la historia.'));
      this.waitingRoom.start();
    } finally {
      this.starting.set(false);
    }
  }

  private async prepare(): Promise<void> {
    this.waitingRoom.stop();
    this.preparing.set(true);
    this.error.set(null);
    try {
      this.current.set(await this.stories.prepareSession(this.current().id));
      this.waiting.set([]);
      this.waitingRoom.start();
    } catch (error) {
      this.error.set(errorMessage(error, 'No se pudo generar el código de acceso.'));
    } finally {
      this.preparing.set(false);
    }
  }

  /**
   * Cada sesión tiene su propio código; si ya hay una preparada se conserva
   * (los estudiantes que esperan ya lo tienen).
   */
  private setUp(): void {
    if (this.current().status === 'waiting') {
      this.waitingRoom.start();
    } else {
      this.prepare();
    }
  }

  /**
   * Si la historia ya se usó, revisa si quedaron resultados. Si no se puede saber, sigue:
   * el backend no deja empezar mientras queden resultados y se mostrará su mensaje.
   */
  private async hasPreviousResults(): Promise<boolean> {
    this.preparing.set(true);
    try {
      const results = await this.stories.results(this.current().id);
      if (results.totalStudents === 0) return false;
      this.previous.set(results);
      return true;
    } catch {
      return false;
    } finally {
      this.preparing.set(false);
    }
  }

  /** Es informativo: si falla, se mantiene la última lista y se reintenta en el siguiente ciclo. */
  private async refreshWaitingRoom(): Promise<void> {
    try {
      this.waiting.set((await this.stories.waitingRoom(this.current().id)).students);
    } catch {
      // sin conexión momentánea
    }
  }
}
