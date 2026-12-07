import { Availability } from '../models/story.model';

/**
 * Cuánto puede quedar abierta una sesión (el backend acepta entre 5 minutos y 30 días).
 * En la UI: minutos (5–180), horas (1–24) o hasta una fecha y hora (máx. 30 días).
 */
export const MIN_AVAILABILITY_MINUTES = 5;
export const MAX_AVAILABILITY_DAYS = 30;
export const MAX_DURATION_MINUTES = 180;
export const MAX_DURATION_HOURS = 24;
export const MINUTE_PRESETS = [10, 15, 20, 30, 45, 60];
export const HOUR_PRESETS = [1, 2, 3, 6, 12, 24];
export const DEFAULT_DURATION_MINUTES = 30;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Hora en que cerrará la sesión si se inicia `now`. */
export function closingTime(availability: Availability, now = Date.now()): Date {
  return availability.kind === 'duration'
    ? new Date(now + availability.minutes * MINUTE_MS)
    : availability.closesAt;
}

/** Problema con la disponibilidad elegida (null si es válida). */
export function availabilityError(availability: Availability, now = Date.now()): string | null {
  const ms = closingTime(availability, now).getTime() - now;
  if (ms < MIN_AVAILABILITY_MINUTES * MINUTE_MS) {
    return `Debe quedar abierta al menos ${MIN_AVAILABILITY_MINUTES} minutos desde ahora.`;
  }
  if (ms > MAX_AVAILABILITY_DAYS * DAY_MS) {
    return `Puede quedar abierta como máximo ${MAX_AVAILABILITY_DAYS} días.`;
  }
  return null;
}

const TIME = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const DAY = new Intl.DateTimeFormat('es', { weekday: 'short', day: '2-digit', month: '2-digit' });

/** "hoy a las 15:30", "mañana a las 09:00", "el sáb, 06/12 a las 10:00". */
export function formatClosing(date: Date, now = Date.now()): string {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const days = Math.floor((date.getTime() - startOfToday.getTime()) / DAY_MS);
  const day = days === 0 ? 'hoy' : days === 1 ? 'mañana' : `el ${DAY.format(date)}`;
  return `${day} a las ${TIME.format(date)}`;
}

/** "45 min", "2 h", "1 h 30 min". */
export function formatMinutes(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

/** Tiempo restante legible: "1 día 3 h", "2 h 15 min", "8 min", "menos de 1 min". */
export function formatRemaining(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days) return hours ? `${days} d ${hours} h` : `${days} d`;
  if (hours) return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
  return minutes ? `${minutes} min` : 'menos de 1 min';
}

/** Milisegundos hasta `closesAt` (null si la historia no tiene cierre programado). */
export function remainingMs(closesAt: string | null | undefined, now = Date.now()): number | null {
  return closesAt ? Date.parse(closesAt) - now : null;
}

/** El plazo de la historia ya venció. */
export const hasExpired = (closesAt: string | null | undefined, now = Date.now()) =>
  !!closesAt && Date.parse(closesAt) <= now;
