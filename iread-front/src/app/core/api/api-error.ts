import { HttpErrorResponse } from '@angular/common/http';
import { ProblemDetail } from './dto/problem-detail.dto';

const NETWORK_MESSAGE =
  'No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.';
const DEFAULT_MESSAGE = 'Ocurrió un error inesperado. Inténtalo de nuevo.';

/** Mensajes para respuestas que no traen un ProblemDetail (proxy, servidor caído...). */
const STATUS_MESSAGES: Partial<Record<number, string>> = {
  413: 'El archivo es demasiado grande.',
  502: NETWORK_MESSAGE,
  503: 'El servidor no está disponible en este momento. Inténtalo en unos minutos.',
  504: NETWORK_MESSAGE,
};

/**
 * Error del backend ya interpretado. Es lo único que reciben los componentes:
 * nunca un HttpErrorResponse.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Errores por campo devueltos por la validación del backend. */
    readonly fieldErrors: Readonly<Record<string, string>> = {},
    /** Segundos a esperar antes de reintentar (HTTP 429). */
    readonly retryAfter: number | null = null,
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get isNetworkError(): boolean {
    return this.status === 0;
  }

  /** Mensajes de validación, sin repetir. */
  get fieldMessages(): string[] {
    return [...new Set(Object.values(this.fieldErrors))];
  }

  static from(error: HttpErrorResponse): ApiError {
    if (error.status === 0) return new ApiError(0, NETWORK_MESSAGE);

    const problem = isProblemDetail(error.error) ? error.error : null;
    const retryAfter = Number(error.headers?.get('Retry-After'));
    return new ApiError(
      error.status,
      problem?.detail ?? STATUS_MESSAGES[error.status] ?? DEFAULT_MESSAGE,
      problem?.errors ?? {},
      Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    );
  }
}

/** Mensaje para mostrar al usuario a partir de cualquier error. */
export function errorMessage(error: unknown, fallback = DEFAULT_MESSAGE): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}

/** `true` si es un ApiError con alguno de esos estados. */
export const hasStatus = (error: unknown, ...statuses: number[]): error is ApiError =>
  error instanceof ApiError && statuses.includes(error.status);

function isProblemDetail(body: unknown): body is ProblemDetail {
  return typeof body === 'object' && body !== null && ('detail' in body || 'title' in body);
}
