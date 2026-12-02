import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { StudentSession } from '../../features/student/student-session';
import { TeacherAccount } from '../auth/teacher-account';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm.service';
import { URLS } from './app-paths';
import { PageTitleStrategy } from './page-title.strategy';

describe('Rutas de la app', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    localStorage.clear();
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
  const signIn = () =>
    TestBed.inject(TeacherAccount).register({
      name: 'Elena',
      surname: 'Pérez',
      email: 'elena@colegio.edu',
    });

  it('login muestra links públicos + CTA de registro y título con sufijo', async () => {
    await harness.navigateByUrl(URLS.auth.login);
    expect(header().textContent).toContain('Soy estudiante');
    expect(header().textContent).toContain('Regístrate');
    expect(TestBed.inject(Title).getTitle()).toBe('Iniciar sesión | iRead');
  });

  it('las raíces de cada feature redirigen a su página por defecto', async () => {
    await harness.navigateByUrl('/auth');
    expect(url()).toBe(URLS.auth.join);
    signIn();
    await harness.navigateByUrl('/teacher');
    expect(url()).toBe(URLS.teacher.dashboard);
    await harness.navigateByUrl('/student');
    expect(url()).toBe(URLS.student.access);
  });

  it('el header del docente es el mismo en todas sus pantallas', async () => {
    signIn();
    const activeLink = () => header().querySelector('a[aria-current="page"]')?.textContent?.trim();

    await harness.navigateByUrl(URLS.teacher.dashboard);
    expect(header().textContent).toContain('Mis Historias');
    expect(header().querySelector('app-account-menu')).not.toBeNull();
    expect(activeLink()).toBe('Crea');

    // Crear historia: misma navegación + avatar, y "Crea" sigue activo
    await harness.navigateByUrl(URLS.teacher.newStory);
    expect(header().textContent).toContain('Mis Historias');
    expect(header().querySelector('app-account-menu')).not.toBeNull();
    expect(activeLink()).toBe('Crea');
  });

  it('la sesión recibe la historia resuelta y enlaza a la siguiente pantalla', async () => {
    signIn();
    await harness.navigateByUrl(URLS.teacher.session(1));
    expect(root().textContent).toContain('Arbolrojo');
    const start = root().querySelector('a.btn') as HTMLAnchorElement;
    expect(start.getAttribute('href')).toBe(URLS.teacher.sessionLive(1));

    await harness.navigateByUrl(URLS.teacher.sessionLive(1));
    const finish = root().querySelector('a.btn') as HTMLAnchorElement;
    expect(finish.getAttribute('href')).toBe(URLS.teacher.sessionLoading(1));
  });

  it('una historia inexistente redirige al listado', async () => {
    signIn();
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

  describe('cuenta del docente', () => {
    it('sin sesión, el panel docente redirige al inicio de sesión', async () => {
      await harness.navigateByUrl(URLS.teacher.dashboard);
      expect(url()).toBe(URLS.auth.login);
    });

    it('al registrarse, el header muestra su nombre y el dashboard lo saluda', async () => {
      await harness.navigateByUrl(URLS.auth.register);
      const form = root();
      const fill = (autocomplete: string, value: string) => {
        const input = form.querySelector(
          `input[autocomplete="${autocomplete}"]`,
        ) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      fill('given-name', 'Elena');
      fill('family-name', 'Pérez');
      fill('email', 'elena@colegio.edu');
      fill('new-password', '12345678');
      (form.querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      expect(TestBed.inject(TeacherAccount).fullName()).toBe('Elena Pérez');

      await harness.navigateByUrl(URLS.teacher.dashboard);
      expect(header().textContent).toContain('Elena Pérez');
      expect(root().textContent).toContain('Hola, Elena');
      expect(root().textContent).toContain('Completa tu perfil');
    });

    it('marcar "Docente independiente" en el perfil completa el perfil', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.profile);
      const independent = root().querySelector('input[value="independent"]') as HTMLInputElement;
      independent.click();
      await harness.fixture.whenStable();
      expect(root().textContent).not.toContain('Nombre de la institución');

      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const account = TestBed.inject(TeacherAccount);
      expect(account.profile()?.independent).toBe(true);
      expect(account.isProfileComplete()).toBe(true);

      await harness.navigateByUrl(URLS.teacher.dashboard);
      expect(root().textContent).not.toContain('Completa tu perfil');
    });

    it('cerrar sesión vuelve al inicio y conserva el perfil para el próximo ingreso', async () => {
      signIn();
      const account = TestBed.inject(TeacherAccount);
      account.update({ institution: 'Colegio San Martín' });
      await harness.navigateByUrl(URLS.teacher.dashboard);

      (header().querySelector('app-account-menu button') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const signOut = [...header().querySelectorAll('[role="menuitem"]')].find((el) =>
        el.textContent?.includes('Cerrar sesión'),
      ) as HTMLButtonElement;
      signOut.click();
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.home);
      expect(account.isSignedIn()).toBe(false);

      account.signIn('ELENA@colegio.edu');
      expect(account.fullName()).toBe('Elena Pérez');
      expect(account.profile()?.institution).toBe('Colegio San Martín');
    });
  });

  describe('aviso de avance sin guardar al crear una historia', () => {
    /** Espera a que el guard abra el diálogo de confirmación. */
    const waitForConfirm = async () => {
      const confirm = TestBed.inject(ConfirmService);
      for (let i = 0; i < 50 && !confirm.request(); i++) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      return confirm;
    };

    const typeTitle = (value: string) => {
      const input = root().querySelector(
        'input[placeholder="Ingresa un título creativo"]',
      ) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };

    it('sin cambios, sale sin preguntar', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStory);
      await harness.navigateByUrl(URLS.teacher.stories);
      expect(url()).toBe(URLS.teacher.stories);
      expect(TestBed.inject(ConfirmService).request()).toBeNull();
    });

    it('con cambios, pregunta: "Seguir editando" se queda y "Salir" se va', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStory);
      typeTitle('Mi historia');

      const stay = harness.navigateByUrl(URLS.teacher.stories);
      const confirm = await waitForConfirm();
      expect(confirm.request()?.title).toBe('¿Salir sin guardar?');
      confirm.respond(false);
      await stay;
      expect(url()).toBe(URLS.teacher.newStory);

      const leave = harness.navigateByUrl(URLS.teacher.dashboard);
      (await waitForConfirm()).respond(true);
      await leave;
      expect(url()).toBe(URLS.teacher.dashboard);
    });

    it('datos y editor están en una sola pantalla; Guardar valida los datos', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStory);
      expect(root().textContent).toContain('Crea tu historia');
      expect(root().textContent).toContain('FORMULARIO 1');

      // Ir a la última página y guardar sin datos: no sale y marca los campos
      const clickButton = (label: string) =>
        (
          [...root().querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === label,
          ) as HTMLButtonElement
        ).click();
      for (let i = 0; i < 4; i++) clickButton('Siguiente');
      await harness.fixture.whenStable();
      clickButton('Guardar');
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.teacher.newStory);
      expect(root().textContent).toContain('Completa el título y la palabra de acceso');

      // Con datos válidos, guarda y muestra el enlace directo para compartir
      typeTitle('Mi historia');
      const accessWord = root().querySelector(
        'input[placeholder="Al menos 10 letras"]',
      ) as HTMLInputElement;
      accessWord.value = 'Arbolrojo123';
      accessWord.dispatchEvent(new Event('input'));
      clickButton('Guardar');
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('¡Historia guardada!');
      const link = root().querySelector('app-share-story input') as HTMLInputElement;
      expect(link.value).toContain(URLS.student.join('Arbolrojo123'));

      // Sale sin preguntar y la historia nueva aparece en "Mis historias"
      clickButton('Ir a Mis historias');
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.teacher.stories);
      expect(TestBed.inject(ConfirmService).request()).toBeNull();
      expect(root().textContent).toContain('Mi historia');
    });

    it('escribir una pregunta también cuenta como avance', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStory);
      const question = root().querySelector('#questionText') as HTMLTextAreaElement;
      question.value = '¿Dónde vivía la protagonista?';
      question.dispatchEvent(new Event('input'));

      const leave = harness.navigateByUrl(URLS.teacher.stories);
      (await waitForConfirm()).respond(true);
      await leave;
      expect(url()).toBe(URLS.teacher.stories);
    });
  });

  describe('compartir historias', () => {
    it('"Mis historias" permite abrir el enlace directo de cada historia', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.stories);
      (
        root().querySelector(
          'button[aria-label="Compartir Risitos de Oro en el Bosque"]',
        ) as HTMLButtonElement
      ).click();
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('Compartir historia');
      const link = root().querySelector('app-share-story input') as HTMLInputElement;
      expect(link.value).toBe(`${location.origin}${URLS.student.join('Arbolrojo')}`);
    });

    it('el enlace directo lleva al estudiante a ingresar solo su nombre', async () => {
      await harness.navigateByUrl(URLS.student.join('Arbolrojo'));
      expect(root().textContent).toContain('Ingresa tu nombre');
      expect(root().textContent).toContain('Arbolrojo');
      expect(TestBed.inject(StudentSession).accessWord()).toBe('Arbolrojo');

      const name = root().querySelector('input[name="studentName"]') as HTMLInputElement;
      name.value = 'Luis Sánchez';
      name.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.student.waitingRoom);
    });
  });
});
