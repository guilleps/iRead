import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthSession } from '../../auth/auth-session';
import { URLS } from '../../routing/app-paths';
import { ApiError } from '../api-error';
import { API_INTERCEPTORS, publicRequest } from '../api.config';

describe('interceptores de la API', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: AuthSession;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors(API_INTERCEPTORS)),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    session = TestBed.inject(AuthSession);
    session.start({
      accessToken: 'jwt-123',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      teacher: {
        id: 1,
        name: 'Elena',
        surname: 'Pérez',
        email: 'elena@colegio.edu',
        institution: '',
        independent: false,
        photoUrl: null,
        photoMediaId: null,
        newsletter: false,
      },
    });
  });

  afterEach(() => backend.verify());

  it('agrega el token solo a las peticiones protegidas de la API', () => {
    http.get('/api/stories').subscribe();
    http.post('/api/auth/login', {}, { context: publicRequest() }).subscribe();
    http.get('/media/1.png').subscribe();

    expect(backend.expectOne('/api/stories').request.headers.get('Authorization')).toBe(
      'Bearer jwt-123',
    );
    expect(backend.expectOne('/api/auth/login').request.headers.has('Authorization')).toBe(false);
    expect(backend.expectOne('/media/1.png').request.headers.has('Authorization')).toBe(false);
  });

  it('un 401 con token cierra la sesión, lleva al login y entrega un ApiError', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const request = firstValueFrom(http.get('/api/stories'));
    backend
      .expectOne('/api/stories')
      .flush({ detail: 'Debes iniciar sesión.' }, { status: 401, statusText: 'Unauthorized' });

    const error = await request.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe('Debes iniciar sesión.');
    expect(session.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith([URLS.auth.login], expect.anything());
  });

  it('un 401 de una petición pública (login fallido) no cierra la sesión', async () => {
    const request = firstValueFrom(http.post('/api/auth/login', {}, { context: publicRequest() }));
    backend
      .expectOne('/api/auth/login')
      .flush({ detail: 'Correo o contraseña incorrectos.' }, { status: 401, statusText: '' });
    await request.catch(() => {});
    expect(session.isAuthenticated()).toBe(true);
  });
});
