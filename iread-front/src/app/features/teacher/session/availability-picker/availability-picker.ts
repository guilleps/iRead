import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DATE_LOCALE, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatTimepickerModule } from '@angular/material/timepicker';
import { Availability } from '../../../../shared/models/story.model';
import {
  availabilityError,
  closingTime,
  DEFAULT_DURATION_MINUTES,
  formatClosing,
  HOUR_PRESETS,
  MAX_AVAILABILITY_DAYS,
  MAX_DURATION_HOURS,
  MAX_DURATION_MINUTES,
  MIN_AVAILABILITY_MINUTES,
  MINUTE_PRESETS,
} from '../../../../shared/utils/availability';

type Unit = 'minutes' | 'hours' | 'date';

const MINUTE_MS = 60_000;

/** Próxima media hora, al menos una hora después de `now` (valor inicial de "hasta una fecha"). */
function suggestedClosing(now: number): Date {
  const date = new Date(now + 60 * MINUTE_MS);
  date.setMinutes(date.getMinutes() < 30 ? 30 : 60, 0, 0);
  return date;
}

const startOfDay = (time: number) => {
  const day = new Date(time);
  day.setHours(0, 0, 0, 0);
  return day;
};

/**
 * Elige cuánto tiempo queda abierta la sesión: unos minutos, unas horas o hasta una fecha y hora
 * (calendario y selector de hora de Angular Material, con los colores de iRead).
 * El padre lee `availability()` (null si lo elegido no es válido).
 */
@Component({
  selector: 'app-availability-picker',
  imports: [FormsModule, MatDatepickerModule, MatTimepickerModule],
  providers: [provideNativeDateAdapter(), { provide: MAT_DATE_LOCALE, useValue: 'es' }],
  templateUrl: './availability-picker.html',
  host: { class: 'block w-full' },
})
export class AvailabilityPicker {
  readonly disabled = input(false);

  protected readonly units: { value: Unit; label: string }[] = [
    { value: 'minutes', label: 'Minutos' },
    { value: 'hours', label: 'Horas' },
    { value: 'date', label: 'Hasta una fecha' },
  ];
  protected readonly minutePresets = MINUTE_PRESETS;
  protected readonly hourPresets = HOUR_PRESETS;
  protected readonly minMinutes = MIN_AVAILABILITY_MINUTES;
  protected readonly maxMinutes = MAX_DURATION_MINUTES;
  protected readonly maxHours = MAX_DURATION_HOURS;

  /** Hora actual (se refresca para que el resumen y los límites sigan al día). */
  private readonly now = signal(Date.now());

  protected readonly unit = signal<Unit>('minutes');
  protected readonly minutes = signal<number | null>(DEFAULT_DURATION_MINUTES);
  protected readonly hours = signal<number | null>(1);
  protected readonly date = signal<Date | null>(startOfDay(suggestedClosing(Date.now()).getTime()));
  protected readonly time = signal<Date | null>(suggestedClosing(Date.now()));

  protected readonly minDate = computed(() => startOfDay(this.now()));
  protected readonly maxDate = computed(
    () => new Date(this.now() + MAX_AVAILABILITY_DAYS * 24 * 60 * MINUTE_MS),
  );
  /** Si el día elegido es hoy, la hora no puede ser antes de dentro de 5 minutos. */
  protected readonly minTime = computed(() => {
    const date = this.date();
    const now = this.now();
    return date && date.getTime() === startOfDay(now).getTime()
      ? new Date(now + MIN_AVAILABILITY_MINUTES * MINUTE_MS)
      : null;
  });

  /** Lo elegido, o null si está incompleto o fuera de rango. */
  readonly availability = computed<Availability | null>(() => {
    const choice = this.choice();
    return choice && !availabilityError(choice, this.now()) ? choice : null;
  });

  protected readonly error = computed(() => {
    const choice = this.choice();
    if (!choice) return this.incompleteMessage();
    return availabilityError(choice, this.now());
  });

  protected readonly summary = computed(() => {
    const choice = this.availability();
    return choice ? formatClosing(closingTime(choice, this.now()), this.now()) : null;
  });

  constructor() {
    const clock = setInterval(() => this.now.set(Date.now()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(clock));
  }

  protected isPreset(unit: Unit, value: number): boolean {
    return this.unit() === unit && (unit === 'minutes' ? this.minutes() : this.hours()) === value;
  }

  private choice(): Availability | null {
    switch (this.unit()) {
      case 'minutes': {
        const minutes = this.minutes();
        return this.inRange(minutes, MIN_AVAILABILITY_MINUTES, MAX_DURATION_MINUTES)
          ? { kind: 'duration', minutes: minutes! }
          : null;
      }
      case 'hours': {
        const hours = this.hours();
        return this.inRange(hours, 1, MAX_DURATION_HOURS)
          ? { kind: 'duration', minutes: hours! * 60 }
          : null;
      }
      case 'date': {
        const date = this.date();
        const time = this.time();
        if (!date || !time) return null;
        const closesAt = new Date(date);
        closesAt.setHours(time.getHours(), time.getMinutes(), 0, 0);
        return { kind: 'until', closesAt };
      }
    }
  }

  private incompleteMessage(): string {
    switch (this.unit()) {
      case 'minutes':
        return `Elige entre ${MIN_AVAILABILITY_MINUTES} y ${MAX_DURATION_MINUTES} minutos.`;
      case 'hours':
        return `Elige entre 1 y ${MAX_DURATION_HOURS} horas.`;
      case 'date':
        return 'Elige el día y la hora de cierre.';
    }
  }

  private inRange(value: number | null, min: number, max: number): boolean {
    return value !== null && Number.isInteger(value) && value >= min && value <= max;
  }
}
