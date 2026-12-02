import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { StudentSession } from '../../features/student/student-session';
import { URLS } from './app-paths';
import { PageTitleStrategy } from './page-title.strategy';

describe('Rutas de la app', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  const root = () => harness.routeNativeElement as HTMLElement;
  const header = () => root().querySelector('app-header') as HTMLElement;
  const url = () => TestBed.inject(Router).url;

  it('login muestra links públicos + CTA de registro y título con sufijo', async () => {
    await harness.navigateByUrl(URLS.auth.login);
    expect(header().textContent).toContain('Soy estudiante');
    expect(header().textContent).toContain('Regístrate');
    expect(TestBed.inject(Title).getTitle()).toBe('Iniciar sesión | iRead');
  });

  it('las raíces de cada feature redirigen a su página por defecto', async () => {
    await harness.navigateByUrl('/auth');
    expect(url()).toBe(URLS.auth.join);
    await harness.navigateByUrl('/teacher');
    expect(url()).toBe(URLS.teacher.dashboard);
    await harness.navigateByUrl('/student');
    expect(url()).toBe(URLS.student.access);
  });

  it('el panel docente muestra su navegación y la creación solo el logo', async () => {
    await harness.navigateByUrl(URLS.teacher.dashboard);
    expect(header().textContent).toContain('Mis Historias');

    await harness.navigateByUrl(URLS.teacher.newStory);
    expect(header().querySelectorAll('a').length).toBe(1);

    await harness.navigateByUrl(URLS.teacher.newStoryQuestions);
    expect(root().textContent).toContain('FORMULARIO 1');
  });

  it('la sesión recibe la historia resuelta y enlaza a la siguiente pantalla', async () => {
    await harness.navigateByUrl(URLS.teacher.session(1));
    expect(root().textContent).toContain('Arbolrojo');
    const start = root().querySelector('a.btn') as HTMLAnchorElement;
    expect(start.getAttribute('href')).toBe(URLS.teacher.sessionLive(1));

    await harness.navigateByUrl(URLS.teacher.sessionLive(1));
    const finish = root().querySelector('a.btn') as HTMLAnchorElement;
    expect(finish.getAttribute('href')).toBe(URLS.teacher.sessionLoading(1));
  });

  it('una historia inexistente redirige al listado', async () => {
    await harness.navigateByUrl(URLS.teacher.session(999));
    expect(url()).toBe(URLS.teacher.stories);
  });

  it('el estudiante no entra a la sala de espera sin código y nombre', async () => {
    await harness.navigateByUrl(URLS.student.waitingRoom);
    expect(url()).toBe(URLS.student.access);

    const session = TestBed.inject(StudentSession);
    session.accessWord.set('Arbolrojo');
    session.name.set('Luis');
    await harness.navigateByUrl(URLS.student.waitingRoom);
    expect(url()).toBe(URLS.student.waitingRoom);
  });

  it('una ruta desconocida muestra la página 404', async () => {
    await harness.navigateByUrl('/no-existe');
    expect(root().textContent).toContain('Página no encontrada');
  });

  it('registro muestra errores de validación y login permite ver la contraseña', async () => {
    await harness.navigateByUrl(URLS.auth.register);
    (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(root().textContent).toContain('Este campo es obligatorio');

    await harness.navigateByUrl(URLS.auth.login);
    const password = root().querySelector(
      'input[autocomplete="current-password"]',
    ) as HTMLInputElement;
    expect(password.type).toBe('password');
    (root().querySelector('button[aria-label="Mostrar contraseña"]') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(password.type).toBe('text');
  });
});
