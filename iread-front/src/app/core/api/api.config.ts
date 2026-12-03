import {
  HttpContext,
  HttpContextToken,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import { apiErrorInterceptor } from './interceptors/api-error.interceptor';
import { authInterceptor } from './interceptors/auth.interceptor';

export interface ApiConfig {
  /**
   * Prefijo de todas las rutas del backend. En desarrollo es relativo (`/api`) y el
   * dev-server lo reenvía a iread-back (ver `proxy.conf.json`), así no hace falta CORS.
   */
  baseUrl: string;
}

export const API_CONFIG = new InjectionToken<ApiConfig>('API_CONFIG', {
  factory: () => ({ baseUrl: '/api' }),
});

/** Marca una petición como pública: no lleva token ni cierra la sesión si responde 401. */
export const PUBLIC_REQUEST = new HttpContextToken<boolean>(() => false);
export const publicRequest = () => new HttpContext().set(PUBLIC_REQUEST, true);

/** Orden importa: primero se agrega el token, luego se traducen los errores. */
export const API_INTERCEPTORS = [authInterceptor, apiErrorInterceptor];

/** HttpClient + interceptores + configuración del backend. */
export function provideApi(config: Partial<ApiConfig> = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideHttpClient(withInterceptors(API_INTERCEPTORS)),
    { provide: API_CONFIG, useValue: { baseUrl: '/api', ...config } satisfies ApiConfig },
  ]);
}
