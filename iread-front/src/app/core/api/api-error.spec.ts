import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ApiError, errorMessage, hasStatus } from './api-error';

describe('ApiError', () => {
  it('toma el mensaje y los errores por campo del ProblemDetail', () => {
    const error = ApiError.from(
      new HttpErrorResponse({
        status: 400,
        error: {
          title: 'Datos inválidos',
          detail: 'Revisa los campos marcados.',
          errors: { email: 'Ingresa un correo válido', name: 'Ingresa tus nombres' },
        },
      }),
    );
    expect(error.status).toBe(400);
    expect(error.message).toBe('Revisa los campos marcados.');
    expect(error.fieldErrors['email']).toBe('Ingresa un correo válido');
    expect(error.fieldMessages).toEqual(['Ingresa un correo válido', 'Ingresa tus nombres']);
    expect(hasStatus(error, 400, 409)).toBe(true);
  });

  it('lee Retry-After en 429', () => {
    const error = ApiError.from(
      new HttpErrorResponse({
        status: 429,
        error: { detail: 'Demasiados intentos' },
        headers: new HttpHeaders({ 'Retry-After': '900' }),
      }),
    );
    expect(error.retryAfter).toBe(900);
  });

  it('sin conexión o sin ProblemDetail usa mensajes propios', () => {
    expect(ApiError.from(new HttpErrorResponse({ status: 0 })).isNetworkError).toBe(true);
    expect(ApiError.from(new HttpErrorResponse({ status: 0 })).message).toContain(
      'No se pudo conectar',
    );
    expect(ApiError.from(new HttpErrorResponse({ status: 413, error: 'x' })).message).toBe(
      'El archivo es demasiado grande.',
    );
    expect(errorMessage('raro', 'Por defecto')).toBe('Por defecto');
  });
});
