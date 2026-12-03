import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  TitleStrategy,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { routes } from './app.routes';
import { provideApi } from './core/api/api.config';
import { TeacherAccount } from './core/auth/teacher-account';
import { PageTitleStrategy } from './core/routing/page-title.strategy';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Permite recibir parámetros de ruta (ej. :id) como input() en los componentes
      withComponentInputBinding(),
      // 'top' al cambiar de página; los #fragmentos (ej. índice de Términos) hacen scroll a su sección
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
    // Backend iread-back (en desarrollo, /api se reenvía a localhost:8080 por proxy.conf.json)
    provideApi({ baseUrl: '/api' }),
    // Si hay sesión guardada, refresca el perfil sin bloquear el arranque
    // (si el token ya no sirve, el interceptor cierra la sesión).
    provideAppInitializer(() => {
      inject(TeacherAccount)
        .refresh()
        .catch(() => {});
    }),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
  ],
};
