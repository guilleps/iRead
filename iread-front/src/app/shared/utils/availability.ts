/** Cuánto puede quedar abierta una historia desde que el docente la inicia. */
export const MIN_DURATION_HOURS = 1;
export const MAX_DURATION_HOURS = 48;
export const DEFAULT_DURATION_HOURS = 24;
export const DURATION_PRESETS = [1, 3, 6, 12, 24, 48];

/** "3 h", "1 día", "1 día y 6 h", "2 días". */
export function formatDuration(hours: number): string {
  const days = Math.floor(hours / 24);
  const rest = hours % 24;
  const dayText = days === 1 ? '1 día' : `${days} días`;
  if (!days) return `${rest} h`;
  return rest ? `${dayText} y ${rest} h` : dayText;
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
