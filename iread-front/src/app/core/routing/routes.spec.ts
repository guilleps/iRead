import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import {
  FakeBackend,
  provideFakeBackend,
  SeedStory,
  TEST_PASSWORD,
} from '../../../testing/fake-backend';
import { routes } from '../../app.routes';
import { StoriesStore } from '../../features/teacher/data/stories.store';
import { StudentSession } from '../../features/student/student-session';
import { ConfirmService } from '../../shared/components/confirm-dialog/confirm.service';
import { TeacherAccount } from '../auth/teacher-account';
import { MediaUpload } from '../media/media-upload.service';
import { URLS } from './app-paths';
import { PageTitleStrategy } from './page-title.strategy';

describe('Rutas de la app', () => {
  let harness: RouterTestingHarness;
  let backend: FakeBackend;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
        provideFakeBackend(),
      ],
    });
    backend = TestBed.inject(FakeBackend);
    harness = await RouterTestingHarness.create();
  });

  const root = () => harness.routeNativeElement as HTMLElement;
  const header = () => root().querySelector('app-header') as HTMLElement;
  const url = () => TestBed.inject(Router).url;
  const signIn = (...args: Parameters<FakeBackend['signIn']>) => backend.signIn(...args);
  /** Espera a que terminen las peticiones al backend falso y se actualice la vista. */
  const settle = async () => {
    for (let i = 0; i < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve));
      await harness.fixture.whenStable();
    }
  };
  const buttonByText = (text: string) =>
    [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as
      HTMLButtonElement | undefined;
  const removeQuestionButton = (n: number) =>
    root().querySelector(`button[aria-label="Eliminar pregunta ${n}"]`) as HTMLButtonElement | null;
  const type = (selector: string, value: string) => {
    const input = root().querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };
  /** Espera a que un guard o acción abra el diálogo de confirmación. */
  const waitForConfirm = async () => {
    const confirm = TestBed.inject(ConfirmService);
    for (let i = 0; i < 50 && !confirm.request(); i++) {
      await new Promise((resolve) => setTimeout(resolve));
    }
    return confirm;
  };
  /** El estudiante valida el código e ingresa su nombre (sin pasar por la UI): queda en la sala de espera. */
  const joinAsStudent = async (accessCode: string, name = 'Ana') => {
    const session = TestBed.inject(StudentSession);
    await session.checkCode(accessCode);
    return session.join(name);
  };
  /** Al volver a la pestaña, cada polling consulta de inmediato (sin esperar su intervalo). */
  const pollNow = async () => {
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  };
  /** Completa las primeras `count` preguntas del editor (texto y todas sus respuestas). */
  const fillQuestions = async (count: number) => {
    for (let n = 1; n <= count; n++) {
      (
        root().querySelector(
          `nav[aria-label="Preguntas"] [aria-label^="Pregunta ${n}"]`,
        ) as HTMLButtonElement
      ).click();
      await harness.fixture.whenStable();
      type('#questionText', `Pregunta ${n}`);
      root()
        .querySelectorAll<HTMLInputElement>('input[id^="option-"]')
        .forEach((input, i) => {
          input.value = `Respuesta ${i + 1}`;
          input.dispatchEvent(new Event('input'));
        });
      await harness.fixture.whenStable();
    }
  };
  /** Entra a la historia abierta y llega a las preguntas. */
  const playAsStudent = async (seed: SeedStory, name = 'Ana') => {
    const story = backend.seedStory({ ...seed, started: true });
    await joinAsStudent(story.accessCode!, name);
    await harness.navigateByUrl(URLS.student.waitingRoom);
    await settle();
    expect(url()).toBe(URLS.student.quiz);
  };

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
    expect(header().textContent).toContain('Mis historias');
    expect(header().querySelector('app-account-menu')).not.toBeNull();
    expect(activeLink()).toBe('Crea');

    // Crear historia: misma navegación + avatar, y "Crea" sigue activo
    await harness.navigateByUrl(URLS.teacher.newStory);
    expect(header().textContent).toContain('Mis historias');
    expect(header().querySelector('app-account-menu')).not.toBeNull();
    expect(activeLink()).toBe('Crea');
  });

  it('al iniciar se genera un código de 7 dígitos y se elige cuánto dura', async () => {
    signIn();
    const story = backend.seedStory({ title: 'Risitos' });
    expect(story.accessCode).toBeNull();
    await harness.navigateByUrl(URLS.teacher.session(story.id));
    await settle();
    expect(backend.requests).toContain(`POST /api/stories/${story.id}/access-code`);
    const code = backend.findStory(story.id)!.accessCode!;
    expect(code).toMatch(/^\d{7}$/);
    expect(root().textContent).toContain(`${code.slice(0, 3)} ${code.slice(3)}`);
    // Por defecto: 30 minutos
    expect(root().textContent).toMatch(/Cerrará hoy a las|Cerrará mañana a las/);

    // Elige 2 horas
    buttonByText('Horas')!.click();
    await harness.fixture.whenStable();
    buttonByText('2 h')!.click();
    await harness.fixture.whenStable();

    const before = Date.now();
    buttonByText('Comenzar')!.click();
    await settle();
    expect(url()).toBe(URLS.teacher.sessionLive(story.id));
    const started = backend.findStory(story.id)!;
    expect(started.open).toBe(true);
    expect(started.accessCode).toBe(code); // conserva el código que ya tenían los estudiantes
    const minutes = (Date.parse(started.closesAt!) - before) / 60_000;
    expect(Math.round(minutes)).toBe(120);
    expect(root().textContent).toContain('Disponible hasta');
    expect(root().textContent).toContain('0 estudiantes ingresaron');

    buttonByText('Terminar y ver resultados')!.click();
    await settle();
    expect(url()).toBe(URLS.teacher.sessionLoading(story.id));
    expect(backend.findStory(story.id)!.open).toBe(false);
  });

  it('los resultados muestran el puntaje que calculó el backend', async () => {
    signIn();
    const story = backend.seedStory({ title: 'Con notas', accessCode: '5550101', started: true });

    // Luis responde por la API: acierta la primera y falla la segunda
    const session = TestBed.inject(StudentSession);
    await joinAsStudent('555 0101', 'Luis');
    const [q1, q2] = (await session.startAttempt()).story.questions;
    await session.saveAnswer({
      questionId: q1.id,
      optionId: q1.options[0].id,
      consultedWords: [{ word: 'bosque', count: 2 }],
    });
    await session.saveAnswer({ questionId: q2.id, optionId: q2.options[1].id, consultedWords: [] });
    await session.finishAttempt();

    await harness.navigateByUrl(URLS.teacher.sessionResults(story.id));
    await settle();
    const text = root().textContent ?? '';
    expect(text).toContain('1 estudiante');
    expect(text).toContain('Luis');
    expect(text).toContain('10/20');
    expect(text).toContain('1 de 2 correctas');
    expect(text).toContain('bosque, 2 veces');
  });

  it('una historia inexistente redirige al listado', async () => {
    signIn();
    await harness.navigateByUrl(URLS.teacher.session(999));
    await settle();
    expect(url()).toBe(URLS.teacher.stories);
  });

  it('el estudiante no entra a la sala de espera sin código y nombre', async () => {
    await harness.navigateByUrl(URLS.student.waitingRoom);
    expect(url()).toBe(URLS.student.access);
    await harness.navigateByUrl(URLS.student.quiz);
    expect(url()).toBe(URLS.student.access);

    backend.seedStory({ title: 'Aún no inicia', accessCode: '4829173' });
    await joinAsStudent('4829173', 'Luis');
    await harness.navigateByUrl(URLS.student.waitingRoom);
    await settle();
    expect(url()).toBe(URLS.student.waitingRoom);
    expect(root().textContent).toContain('Espera a que tu docente empiece la historia');
    // Sin participación todavía, la historia no se puede abrir directamente
    await harness.navigateByUrl(URLS.student.quiz);
    expect(url()).toBe(URLS.student.waitingRoom);
  });

  describe('sala de espera en tiempo real (polling)', () => {
    it('"Mis historias" muestra cuántos estudiantes esperan y se actualiza sola', async () => {
      signIn();
      backend.seedStory({ title: 'Risitos', accessCode: '4829173' });
      await harness.navigateByUrl(URLS.teacher.stories);
      await settle();
      expect(root().textContent).not.toContain('en sala de espera');

      const ana = await joinAsStudent('4829173', 'Ana');
      await joinAsStudent('4829173', 'Luis');
      await pollNow();
      expect(root().textContent).toContain('2 en sala de espera');
      expect(root().textContent).toContain('0 estudiantes');

      // Ana cerró la pestaña: deja de enviar señales de vida
      backend.expirePresence(ana.attemptId);
      await pollNow();
      expect(root().textContent).toContain('1 en sala de espera');
    });

    it('antes de comenzar, el docente ve los nombres de quienes esperan', async () => {
      signIn();
      const story = backend.seedStory({ title: 'Risitos', accessCode: '4829173' });
      await harness.navigateByUrl(URLS.teacher.session(story.id));
      await settle();
      expect(root().textContent).toContain('Aún no ingresa nadie');
      // Ya tenía una sesión preparada: conserva el código
      expect(backend.requests).not.toContain(`POST /api/stories/${story.id}/access-code`);
      expect(root().textContent).toContain('482 9173');

      await joinAsStudent('4829173', 'Luis Sánchez');
      await pollNow();
      expect(root().textContent).toContain('En la sala de espera: 1 estudiante');
      expect(root().textContent).toContain('Luis Sánchez');
      expect(backend.requests).toContain(`GET /api/stories/${story.id}/waiting-room`);
    });

    it('el estudiante envía señales de vida y entra cuando el docente inicia', async () => {
      signIn();
      const story = backend.seedStory({ title: 'Risitos', accessCode: '4829173' });
      const { attemptId } = await joinAsStudent('4829173', 'Ana');
      await harness.navigateByUrl(URLS.student.waitingRoom);
      await settle();
      const heartbeat = `POST /api/student/stories/4829173/attempts/${attemptId}/heartbeat`;
      expect(backend.requests).toContain(heartbeat);
      expect(root().textContent).toContain('el docente ya puede verte');
      expect(url()).toBe(URLS.student.waitingRoom);

      await TestBed.inject(StoriesStore).start(story.id, { kind: 'duration', minutes: 30 });
      await pollNow();
      expect(backend.requests).toContain(
        `POST /api/student/stories/4829173/attempts/${attemptId}/start`,
      );
      expect(url()).toBe(URLS.student.quiz);
    });

    it('si el backend ya no tiene su participación, vuelve a registrarlo', async () => {
      backend.seedStory({ title: 'Risitos', accessCode: '4829173' });
      const { attemptId } = await joinAsStudent('4829173', 'Ana');
      backend.attempts.splice(0, backend.attempts.length);

      await harness.navigateByUrl(URLS.student.waitingRoom);
      await settle();
      const session = TestBed.inject(StudentSession);
      expect(session.attemptId()).not.toBe(attemptId);
      expect(backend.attempts.map((a) => a.studentName)).toEqual(['Ana']);
      expect(root().textContent).not.toContain('no corresponde');
    });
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
    const fillRegister = (password = TEST_PASSWORD) => {
      type('input[autocomplete="given-name"]', 'Elena');
      type('input[autocomplete="family-name"]', 'Pérez');
      type('input[autocomplete="email"]', 'elena@colegio.edu');
      type('input[autocomplete="new-password"]', password);
    };
    const login = async (email: string, password: string) => {
      type('input[autocomplete="email"]', email);
      type('input[autocomplete="current-password"]', password);
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
    };

    it('sin sesión, el panel docente redirige al login y luego vuelve a donde iba', async () => {
      await harness.navigateByUrl(URLS.teacher.profile);
      expect(url()).toBe(
        `${URLS.auth.login}?returnUrl=${encodeURIComponent(URLS.teacher.profile)}`,
      );

      backend.createTeacher();
      await login('elena@colegio.edu', TEST_PASSWORD);
      expect(url()).toBe(URLS.teacher.profile);
    });

    it('registrarse pide confirmar el correo; el enlace activa la cuenta e inicia sesión', async () => {
      await harness.navigateByUrl(URLS.auth.register);
      fillRegister();
      (root().querySelector('input[formControlName="acceptTerms"]') as HTMLInputElement).click();
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();

      const account = TestBed.inject(TeacherAccount);
      expect(root().textContent).toContain('¡Revisa tu correo!');
      expect(root().textContent).toContain('elena@colegio.edu');
      expect(account.isSignedIn()).toBe(false);

      // Antes de confirmar no puede iniciar sesión
      await harness.navigateByUrl(URLS.auth.login);
      await login('elena@colegio.edu', TEST_PASSWORD);
      expect(root().textContent).toContain('Confirma tu correo para iniciar sesión');

      // Enlace del correo
      await harness.navigateByUrl(`${URLS.auth.confirm}?token=${backend.lastConfirmationToken}`);
      await settle();
      expect(root().textContent).toContain('¡Cuenta confirmada!');
      expect(account.fullName()).toBe('Elena Pérez');

      await harness.navigateByUrl(URLS.teacher.dashboard);
      expect(header().textContent).toContain('Elena Pérez');
      expect(root().textContent).toContain('Hola, Elena');
      expect(root().textContent).toContain('Completa tu perfil');
    });

    it('un enlace de confirmación no válido permite pedir otro', async () => {
      await harness.navigateByUrl(`${URLS.auth.confirm}?token=no-existe`);
      await settle();
      expect(root().textContent).toContain('El enlace de confirmación no es válido');
      type('input[autocomplete="email"]', 'elena@colegio.edu');
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(root().textContent).toContain('te enviamos un enlace');
    });

    it('el registro valida la contraseña como el backend y muestra el correo ya usado', async () => {
      backend.createTeacher();
      await harness.navigateByUrl(URLS.auth.register);
      fillRegister('solamenteletras');
      (root().querySelector('input[formControlName="acceptTerms"]') as HTMLInputElement).click();
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(root().textContent).toContain('Debe incluir al menos una letra y un número');

      type('input[autocomplete="new-password"]', TEST_PASSWORD);
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(root().textContent).toContain('Ya existe una cuenta con el correo');
    });

    it('credenciales incorrectas muestran el mensaje del backend', async () => {
      backend.createTeacher();
      await harness.navigateByUrl(URLS.auth.login);
      await login('elena@colegio.edu', 'otra-clave1');
      expect(url()).toBe(URLS.auth.login);
      expect(root().textContent).toContain('Correo o contraseña incorrectos.');
    });

    it('si el token deja de servir, se cierra la sesión y pide iniciar sesión', async () => {
      signIn();
      backend.revokeAccessTokens();
      await harness.navigateByUrl(URLS.teacher.stories);
      await settle();
      expect(TestBed.inject(TeacherAccount).isSignedIn()).toBe(false);
      expect(url()).toBe(
        `${URLS.auth.login}?returnUrl=${encodeURIComponent(URLS.teacher.stories)}`,
      );
    });

    it('marcar "Docente independiente" en el perfil lo guarda en el backend', async () => {
      const teacher = signIn();
      await harness.navigateByUrl(URLS.teacher.profile);
      const independent = root().querySelector('input[value="independent"]') as HTMLInputElement;
      independent.click();
      await harness.fixture.whenStable();
      expect(root().textContent).not.toContain('Nombre de la institución');

      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(backend.requests).toContain('PUT /api/teachers/me');
      expect(teacher.independent).toBe(true);
      expect(teacher.institution).toBeNull();
      const account = TestBed.inject(TeacherAccount);
      expect(account.isProfileComplete()).toBe(true);
      expect(root().textContent).toContain('Perfil actualizado');

      await harness.navigateByUrl(URLS.teacher.dashboard);
      expect(root().textContent).not.toContain('Completa tu perfil');
    });

    it('quitar la foto de perfil la borra en el backend', async () => {
      const teacher = signIn({ independent: true });
      const photo = backend.givePhoto(teacher);
      await TestBed.inject(TeacherAccount).refresh();
      await harness.navigateByUrl(URLS.teacher.profile);
      expect(root().querySelector('app-avatar img')?.getAttribute('src')).toBe(photo.url);

      buttonByText('Quitar')!.click();
      await harness.fixture.whenStable();
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(teacher.photoMediaId).toBeNull();
      expect(backend.deletedByBackend).toEqual([photo.id]);
      expect(TestBed.inject(TeacherAccount).profile()?.photoUrl).toBeNull();
    });

    it('cerrar sesión vuelve al inicio y al ingresar de nuevo recupera el perfil', async () => {
      signIn({ institution: 'Colegio San Martín' });
      const account = TestBed.inject(TeacherAccount);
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

      await harness.navigateByUrl(URLS.auth.login);
      await login('ELENA@colegio.edu', TEST_PASSWORD);
      expect(url()).toBe(URLS.teacher.dashboard);
      expect(account.fullName()).toBe('Elena Pérez');
      expect(account.profile()?.institution).toBe('Colegio San Martín');
    });
  });

  describe('aviso de avance sin guardar al crear una historia', () => {
    const typeTitle = (value: string) => {
      const input = root().querySelector(
        'input[placeholder="Ej.: Risitos de Oro en el bosque"]',
      ) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };

    it('sin cambios, sale sin preguntar', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      await harness.navigateByUrl(URLS.teacher.stories);
      expect(url()).toBe(URLS.teacher.stories);
      expect(TestBed.inject(ConfirmService).request()).toBeNull();
    });

    it('con cambios, pregunta: "Seguir editando" se queda y "Salir" se va', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      typeTitle('Mi historia');

      const stay = harness.navigateByUrl(URLS.teacher.stories);
      const confirm = await waitForConfirm();
      expect(confirm.request()?.title).toBe('¿Salir sin guardar?');
      confirm.respond(false);
      await stay;
      expect(url()).toBe(URLS.teacher.newStoryWith('images'));

      const leave = harness.navigateByUrl(URLS.teacher.dashboard);
      (await waitForConfirm()).respond(true);
      await leave;
      expect(url()).toBe(URLS.teacher.dashboard);
    });

    it('datos y editor están en una sola pantalla; Guardar valida datos y preguntas', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(root().textContent).toContain('Crea tu historia');
      expect(root().textContent).toMatch(/Pregunta 1 de \d/);

      // Guardar sin datos: no sale y marca los campos
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.teacher.newStoryWith('images'));
      expect(root().textContent).toContain('Completa el título');
      // Ya no se pide código ni disponibilidad: se eligen al iniciar
      expect(root().textContent).not.toContain('Palabra de acceso');

      // Con datos válidos pero preguntas vacías: lleva a la primera incompleta
      typeTitle('Mi historia');
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('Completa la pregunta 1');
      expect(root().textContent).not.toContain('Imagen de portada');

      await fillQuestions(2);
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      // Paso final: portada opcional (se omite → imagen por defecto)
      expect(root().textContent).toContain('Imagen de portada');
      buttonByText('Guardar sin portada')!.click();
      await settle();
      expect(root().textContent).toContain('¡Historia guardada!');
      const saved = backend.stories.at(-1)!.story;
      expect(saved.title).toBe('Mi historia');
      expect(saved.accessCode).toBeNull();
      expect(saved.mode).toBe('IMAGES');
      expect(saved.cover).toBeNull();
      expect(saved.questions.map((q) => q.questionText)).toEqual(['Pregunta 1', 'Pregunta 2']);
      expect(saved.questions[0].options.map((o) => o.correct)).toEqual([true, false, false, false]);
      expect(root().textContent).toContain('Al iniciarla se genera un código de 7 números');

      // Sale sin preguntar y la historia nueva aparece en "Mis historias"
      buttonByText('Ir a Mis historias')!.click();
      await settle();
      expect(url()).toBe(URLS.teacher.stories);
      expect(TestBed.inject(ConfirmService).request()).toBeNull();
      expect(root().textContent).toContain('Mi historia');
    });

    it('escribir una pregunta también cuenta como avance', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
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
    it('"Mis historias" permite compartir solo las historias con su código activo', async () => {
      signIn();
      backend.seedStory({ title: 'Sin iniciar' });
      backend.seedStory({ title: 'Risitos de Oro en el Bosque', accessCode: '4829173' });
      await harness.navigateByUrl(URLS.teacher.stories);
      await settle();
      const shareIdle = root().querySelector(
        'button[aria-label="Compartir Sin iniciar"]',
      ) as HTMLButtonElement;
      expect(shareIdle.disabled).toBe(true);
      expect(root().textContent).toContain('482 9173');
      (
        root().querySelector(
          'button[aria-label="Compartir Risitos de Oro en el Bosque"]',
        ) as HTMLButtonElement
      ).click();
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('Compartir historia');
      const link = root().querySelector('app-share-story input') as HTMLInputElement;
      expect(link.value).toBe(`${location.origin}${URLS.student.join('4829173')}`);
    });

    it('el enlace directo valida el código y el estudiante solo ingresa su nombre', async () => {
      backend.seedStory({ title: 'Risitos de Oro en el Bosque', accessCode: '4829173' });
      await harness.navigateByUrl(URLS.student.join('4829173'));
      await settle();
      expect(backend.requests).toContain('POST /api/student/access');
      expect(root().textContent).toContain('Ingresa tu nombre');
      expect(root().textContent).toContain('«Risitos de Oro en el Bosque»');
      expect(TestBed.inject(StudentSession).accessCode()).toBe('4829173');

      type('input[name="studentName"]', 'Luis Sánchez');
      await harness.fixture.whenStable();
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await settle();
      expect(url()).toBe(URLS.student.waitingRoom);
    });

    it('tras muchos códigos incorrectos (429) espera lo que indica el backend', async () => {
      backend.seedStory({ title: 'Risitos de Oro en el Bosque', accessCode: '4829173' });
      backend.accessFailureLimit = 2;
      backend.accessRetryAfterSeconds = 3;
      await harness.navigateByUrl(URLS.student.access);
      const submit = () => root().querySelector('button[type="submit"]') as HTMLButtonElement;
      const tryCode = async (code: string) => {
        type('#accessCode', code);
        await harness.fixture.whenStable();
        submit().click();
        await settle();
      };

      await tryCode('1000000');
      await tryCode('1000001');
      expect(root().textContent).toContain('El código no corresponde a ninguna historia');

      // Solo la cuenta regresiva (setInterval); `settle` sigue usando setTimeout real.
      vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
      try {
        await tryCode('4829173'); // bloqueada: ni el código correcto pasa
        expect(root().textContent).toContain('Demasiados códigos incorrectos');
        expect(submit().disabled).toBe(true);
        expect(submit().textContent).toContain('Espera 3 s');

        vi.advanceTimersByTime(1000);
        await harness.fixture.whenStable();
        expect(submit().textContent).toContain('Espera 2 s');

        vi.advanceTimersByTime(2000);
        await harness.fixture.whenStable();
        expect(submit().disabled).toBe(false);
        expect(root().textContent).not.toContain('Demasiados códigos incorrectos');
      } finally {
        vi.useRealTimers();
      }

      backend.accessFailureLimit = Infinity; // pasó la espera
      submit().click();
      await settle();
      expect(root().textContent).toContain('Ingresa tu nombre');
    });

    it('un código que no existe muestra el mensaje del backend', async () => {
      await harness.navigateByUrl(URLS.student.join('1000000'));
      await settle();
      expect(root().textContent).toContain('El código no corresponde a ninguna historia');
      expect(root().textContent).not.toContain('Ingresa tu nombre');
    });
  });

  describe('tipos de historia', () => {
    it('al crear, se elige entre imágenes, videos y una tercera opción próximamente', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStory);
      expect(root().textContent).toContain('¿Cómo quieres crear tu historia?');
      const links = [...root().querySelectorAll('a')].map((a) => a.getAttribute('href'));
      expect(links).toContain(URLS.teacher.newStoryWith('images'));
      expect(links).toContain(URLS.teacher.newStoryWith('videos'));
      expect(root().querySelector('[aria-disabled="true"]')?.textContent).toContain('Próximamente');
    });

    it('el editor con imágenes muestra la zona para subir la imagen de cada pregunta', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(root().textContent).toContain('Con imágenes');
      expect(root().querySelector('h2')?.textContent?.trim()).toBe('Imagen');
      expect(root().querySelector('app-image-slot app-file-drop')).not.toBeNull();
    });

    it('el editor con videos permite subir un clip o recortar de un video completo', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('videos'));
      expect(root().textContent).toContain('Con videos');
      expect(root().querySelector('h2')?.textContent?.trim()).toBe('Video');
      const tabs = [...root().querySelectorAll('[role="tab"]')].map((t) => t.textContent?.trim());
      expect(tabs).toEqual(['Subir clip', 'Recortar de un video']);

      (root().querySelectorAll('[role="tab"]')[1] as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('Elige el video completo de la historia');
    });

    it('cuando el docente inicia la historia, el estudiante recibe sus preguntas', async () => {
      await playAsStudent({
        title: 'Historia en video',
        mode: 'VIDEOS',
        questions: [
          { questionText: '¿Qué color tenía la casa?', options: ['Roja', 'Azul'] },
          { questionText: '¿Quién vivía ahí?', options: ['Un oso', 'Un gato'] },
        ],
      });
      expect(root().textContent).toContain('¿Qué color tenía la casa?');
      expect(root().textContent).toContain('Pregunta 1 de 2');
      expect(root().textContent).toContain('Historia en video');
    });
  });

  describe('cantidad de preguntas flexible', () => {
    const questionTabs = () =>
      root().querySelectorAll('nav[aria-label="Preguntas"] [aria-label^="Pregunta "]');

    it('empieza con 2 preguntas, se pueden agregar y nunca bajar de 2', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(questionTabs().length).toBe(2);
      expect(removeQuestionButton(1)?.disabled).toBe(true);

      (root().querySelector('button[aria-label="Agregar pregunta"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(3);
      expect(root().textContent).toContain('3 de 3');

      // Una pregunta vacía se elimina sin preguntar
      removeQuestionButton(3)!.click();
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(2);
      expect(removeQuestionButton(2)?.disabled).toBe(true);
    });

    it('eliminar una pregunta con contenido pide confirmación', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      (root().querySelector('button[aria-label="Agregar pregunta"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      type('#questionText', 'Pregunta con texto');

      removeQuestionButton(3)!.click();
      const confirm = await waitForConfirm();
      expect(confirm.request()?.title).toBe('¿Eliminar la pregunta 3?');
      confirm.respond(true);
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(2);
    });

    it('el puntaje del estudiante lo calcula el backend sobre 20', async () => {
      const question = (text: string) => ({ questionText: text, options: ['Sí', 'No'] });
      await playAsStudent({
        title: 'Tres preguntas',
        questions: [question('P1'), question('P2'), question('P3')],
      });
      expect(root().textContent).not.toContain('pts'); // sin puntaje "en vivo": no se conoce la correcta

      for (let i = 0; i < 3; i++) {
        (root().querySelector('[role="radio"]') as HTMLButtonElement).click(); // "A: Sí"
        await harness.fixture.whenStable();
        buttonByText(i < 2 ? 'Siguiente' : 'Finalizar')!.click();
        await harness.fixture.whenStable();
      }
      await settle();
      expect(backend.requests.at(-1)).toMatch(
        /^POST \/api\/student\/stories\/\d{7}\/attempts\/\d+\/finish$/,
      );
      // Cada respuesta se guardó en el backend al pasar a la siguiente pregunta.
      expect(backend.requests.filter((r) => /\/attempts\/\d+\/answers$/.test(r)).length).toBe(3);
      expect(root().querySelector('[aria-label="Tu puntaje: 20 de 20"]')).not.toBeNull();
      expect(root().querySelector('dd:last-of-type')?.textContent).toContain('3');
    });
  });

  describe('cantidad de respuestas flexible', () => {
    const optionInputs = () => root().querySelectorAll('input[id^="option-"]');
    const addAnswer = () => buttonByText('Respuesta');
    const removeAnswer = (n: number) =>
      root().querySelector(
        `button[aria-label="Quitar respuesta ${'ABCDEFGHIJ'[n - 1]}"]`,
      ) as HTMLButtonElement;

    it('permite entre 2 y 10 respuestas por pregunta', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(optionInputs().length).toBe(4);

      while (addAnswer()) {
        addAnswer()!.click();
        await harness.fixture.whenStable();
      }
      expect(optionInputs().length).toBe(10);
      expect(root().textContent).toContain('Máximo 10 respuestas');

      while (!removeAnswer(1).disabled) {
        removeAnswer(1).click();
        await harness.fixture.whenStable();
      }
      expect(optionInputs().length).toBe(2);
      expect(removeAnswer(2).disabled).toBe(true);
    });

    it('al quitar la respuesta correcta, la primera pasa a ser la correcta', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      const radios = () =>
        [...root().querySelectorAll('input[type="radio"][name^="correct-"]')] as HTMLInputElement[];

      radios()[2].click(); // C correcta
      await harness.fixture.whenStable();
      removeAnswer(3).click();
      await harness.fixture.whenStable();

      expect(optionInputs().length).toBe(3);
      expect(radios().map((r) => r.checked)).toEqual([true, false, false]);
    });
  });

  describe('editar y eliminar historias', () => {
    it('"Mis historias" tiene editar y eliminar en cada tarjeta', async () => {
      signIn();
      const story = backend.seedStory({ title: 'Risitos de Oro en el Bosque' });
      await harness.navigateByUrl(URLS.teacher.stories);
      await settle();
      const edit = root().querySelector(
        'a[aria-label="Editar Risitos de Oro en el Bosque"]',
      ) as HTMLAnchorElement;
      expect(edit.getAttribute('href')).toBe(URLS.teacher.editStory(story.id));

      (
        root().querySelector(
          'button[aria-label="Eliminar Risitos de Oro en el Bosque"]',
        ) as HTMLButtonElement
      ).click();
      const confirm = await waitForConfirm();
      expect(confirm.request()?.title).toBe('¿Eliminar esta historia?');
      confirm.respond(true);
      await settle();
      expect(backend.requests).toContain(`DELETE /api/stories/${story.id}`);
      expect(backend.findStory(story.id)).toBeUndefined();
      expect(root().textContent).not.toContain('Risitos de Oro en el Bosque');
    });

    it('una historia en curso no se puede editar y se puede ver su progreso', async () => {
      signIn();
      const story = backend.seedStory({ title: 'Abierta', started: true });
      await harness.navigateByUrl(URLS.teacher.stories);
      await settle();
      expect(root().textContent).toContain('En curso');
      const edit = root().querySelector('a[aria-label="Editar Abierta"]') as HTMLAnchorElement;
      expect(edit.getAttribute('aria-disabled')).toBe('true');
      expect(edit.getAttribute('href')).toBeNull();
      const live = [...root().querySelectorAll('a')].find((a) =>
        a.textContent?.includes('Ver en curso'),
      );
      expect(live?.getAttribute('href')).toBe(URLS.teacher.sessionLive(story.id));
    });

    it('editar precarga la historia, guarda los cambios y conserva su portada', async () => {
      signIn();
      const story = backend.seedStory({
        title: 'Historia original',
        withCover: true,
        questions: [
          { questionText: '¿Pregunta original?', options: ['A', 'B'] },
          { questionText: 'Segunda', options: ['C', 'D'] },
        ],
      });

      await harness.navigateByUrl(URLS.teacher.editStory(story.id));
      await settle();
      expect(root().textContent).toContain('Editar historia');
      expect(root().textContent).not.toContain('Cambiar tipo');
      expect((root().querySelector('#questionText') as HTMLTextAreaElement).value).toBe(
        '¿Pregunta original?',
      );

      // Sin cambios, se puede salir sin aviso
      await harness.navigateByUrl(URLS.teacher.stories);
      expect(url()).toBe(URLS.teacher.stories);

      await harness.navigateByUrl(URLS.teacher.editStory(story.id));
      await settle();
      type('input[placeholder="Ej.: Risitos de Oro en el bosque"]', 'Historia editada');
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      buttonByText('Guardar historia')!.click(); // ya tiene portada
      await settle();

      expect(root().textContent).toContain('¡Historia actualizada!');
      expect(backend.requests).toContain(`PUT /api/stories/${story.id}`);
      const updated = backend.findStory(story.id)!;
      expect(updated.title).toBe('Historia editada');
      expect(updated.cover?.id).toBe(story.cover!.id);
      expect(updated.questions.length).toBe(2);
      expect(backend.stories.length).toBe(1); // no se duplicó
    });
  });

  describe('archivos', () => {
    const pickImage = async () => {
      const input = root().querySelector(
        'app-image-slot app-file-drop input[type="file"]',
      ) as HTMLInputElement;
      const file = new File(['png'], 'escena.png', { type: 'image/png' });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle();
    };

    it('la imagen se sube a /api/media y se guarda en la historia por su id', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      await pickImage();
      expect(backend.requests).toContain('POST /api/media');
      const uploaded = backend.media.at(-1)!;
      expect(root().querySelector('app-image-slot img')?.getAttribute('src')).toBe(uploaded.url);

      type('input[placeholder="Ej.: Risitos de Oro en el bosque"]', 'Con imagen');
      await fillQuestions(2);
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      buttonByText('Guardar sin portada')!.click();
      await settle();
      expect(backend.stories.at(-1)!.story.questions[0].media?.id).toBe(uploaded.id);
    });

    it('lo subido y descartado sin guardar se borra; lo que ya tenía la historia no', async () => {
      signIn();
      const story = backend.seedStory({ title: 'Con portada', withCover: true });
      const remove = vi.spyOn(TestBed.inject(MediaUpload), 'remove');
      await harness.navigateByUrl(URLS.teacher.editStory(story.id));
      await settle();
      await pickImage();
      const uploaded = backend.media.at(-1)!;

      const leave = harness.navigateByUrl(URLS.teacher.stories);
      (await waitForConfirm()).respond(true); // salir sin guardar
      await leave;
      await settle();
      expect(remove).toHaveBeenCalledWith(uploaded.id);
      expect(backend.discardedMedia).toEqual([uploaded.id]);
      expect(remove).not.toHaveBeenCalledWith(story.cover!.id);
    });
  });

  describe('disponibilidad de la historia', () => {
    it('una historia ya cerrada no deja entrar al estudiante', async () => {
      const story = backend.seedStory({ title: 'Vencida', started: true });
      backend.expire(story);

      await harness.navigateByUrl(URLS.student.join(story.accessCode!));
      await settle();
      expect(root().textContent).toContain('Esta historia no está disponible');
      expect(root().textContent).not.toContain('Ingresa tu nombre');
    });

    it('el cuestionario muestra cuánto falta para que cierre', async () => {
      await playAsStudent({ title: 'Abierta', durationMinutes: 180 });
      expect(root().textContent).toContain('Abierta');
      expect(root().textContent).toMatch(/Cierra en (2 h 59 min|3 h)/);
    });
  });

  describe('fin de la evaluación', () => {
    it('si la historia cierra a mitad, el estudiante no sigue y solo cuenta lo respondido', async () => {
      const question = (text: string) => ({ questionText: text, options: ['Sí', 'No'] });
      await playAsStudent({
        title: 'Se cierra',
        questions: [question('P1'), question('P2'), question('P3')],
      });
      const story = backend.stories.at(-1)!.story;
      const answerFirstOption = async (button: string) => {
        (root().querySelector('[role="radio"]') as HTMLButtonElement).click();
        await harness.fixture.whenStable();
        buttonByText(button)!.click();
        await harness.fixture.whenStable();
        await settle();
      };

      await answerFirstOption('Siguiente'); // P1 correcta, guardada
      expect(root().textContent).toContain('Pregunta 2 de 3');

      backend.expire(story); // el docente la cerró (o venció el plazo)
      await answerFirstOption('Siguiente'); // P2 ya no se acepta

      expect(root().textContent).toContain('La historia cerró antes de que terminaras');
      expect(root().textContent).not.toContain('Pregunta 3 de 3');
      expect(root().querySelector('[aria-label="Tu puntaje: 6.7 de 20"]')).not.toBeNull();
      const counts = [...root().querySelectorAll('dl dd')].map((dd) => dd.textContent?.trim());
      expect(counts).toEqual(['1', '0', '2']); // correctas, incorrectas, sin responder
    });
  });

  describe('mensaje del resultado', () => {
    /** Responde una historia de `total` preguntas acertando las primeras `hits`. */
    const play = async (total: number, hits: number) => {
      await playAsStudent({
        title: 'Mensajes',
        questions: Array.from({ length: total }, (_, i) => ({
          questionText: `P${i}`,
          options: ['Bien', 'Mal'],
        })),
      });

      for (let i = 0; i < total; i++) {
        const options = root().querySelectorAll('[role="radio"]');
        (options[i < hits ? 0 : 1] as HTMLButtonElement).click();
        await harness.fixture.whenStable();
        const next = [...root().querySelectorAll('button')].find((b) =>
          ['Siguiente', 'Finalizar'].includes(b.textContent?.trim() ?? ''),
        ) as HTMLButtonElement;
        next.click();
        await harness.fixture.whenStable();
      }
      await settle();
      return root().querySelector('h2')?.textContent?.trim();
    };

    it('todas correctas: ¡Eres asombroso!', async () => {
      expect(await play(3, 3)).toBe('¡Eres asombroso, Ana!');
    });

    it('más correctas que incorrectas: ¡Sigue así!', async () => {
      expect(await play(3, 2)).toBe('¡Sigue así, Ana!');
    });

    it('más incorrectas que correctas: ¡No te rindas!', async () => {
      expect(await play(3, 1)).toBe('¡No te rindas, Ana!');
    });

    it('todas incorrectas: ¡Para la próxima!', async () => {
      expect(await play(3, 0)).toBe('¡Para la próxima, Ana!');
    });
  });

  describe('resultados de la sesión anterior', () => {
    /** Historia ya usada con una clase: Luis la respondió y la sesión terminó. */
    const usedStory = async () => {
      signIn();
      const story = backend.seedStory({ title: 'El zorro', accessCode: '5550101', started: true });
      const session = TestBed.inject(StudentSession);
      await joinAsStudent('555 0101', 'Luis');
      const [q1] = (await session.startAttempt()).story.questions;
      await session.saveAnswer({
        questionId: q1.id,
        optionId: q1.options[0].id,
        consultedWords: [],
      });
      await session.finishAttempt();
      backend.expire(story);
      return story;
    };
    /** Las descargas del navegador: el nombre de cada archivo que se guardó. */
    const captureDownloads = () => {
      const names: string[] = [];
      URL.createObjectURL = vi.fn(() => 'blob:resultados');
      URL.revokeObjectURL = vi.fn();
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
        this: HTMLAnchorElement,
      ) {
        names.push(this.download);
      });
      return names;
    };
    const dialog = () => root().querySelector('[role="dialog"]');

    afterEach(() => vi.restoreAllMocks());

    it('los resultados se descargan en Excel con el nombre de la historia', async () => {
      const story = await usedStory();
      const downloads = captureDownloads();
      await harness.navigateByUrl(URLS.teacher.sessionResults(story.id));
      await settle();
      expect(root().textContent).toContain('Si vuelves a iniciar esta historia');

      buttonByText('Descargar Excel')!.click();
      await settle();
      expect(backend.requests).toContain(`GET /api/stories/${story.id}/results/export`);
      expect(downloads).toEqual([
        expect.stringMatching(/^Resultados - El zorro - \d{4}-\d{2}-\d{2}\.xlsx$/),
      ]);
    });

    it('al volver a iniciarla avisa antes de generar el código; Cancelar no borra nada', async () => {
      const story = await usedStory();
      await harness.navigateByUrl(URLS.teacher.session(story.id));
      await settle();

      expect(dialog()?.textContent).toContain('Esta historia ya tiene resultados');
      expect(dialog()?.textContent).toContain('1 estudiante la respondió');
      expect(backend.requests).not.toContain(`POST /api/stories/${story.id}/access-code`);

      buttonByText('Cancelar')!.click();
      await settle();
      expect(url()).toBe(URLS.teacher.stories);
      expect(backend.requests).not.toContain(`DELETE /api/stories/${story.id}/results`);
    });

    it('se pueden descargar desde el aviso y luego borrar para empezar con otra clase', async () => {
      const story = await usedStory();
      const downloads = captureDownloads();
      await harness.navigateByUrl(URLS.teacher.session(story.id));
      await settle();

      buttonByText('Descargar Excel')!.click();
      await settle();
      expect(downloads.length).toBe(1);
      expect(dialog()?.textContent).toContain('Excel descargado');

      buttonByText('Borrar e iniciar')!.click();
      await settle();
      expect(dialog()).toBeNull();
      expect(backend.requests).toContain(`DELETE /api/stories/${story.id}/results`);
      expect(backend.requests).toContain(`POST /api/stories/${story.id}/access-code`);
      const code = backend.findStory(story.id)!.accessCode!;
      expect(code).not.toBe('5550101');
      expect(root().textContent).toContain(`${code.slice(0, 3)} ${code.slice(3)}`);
      expect((await TestBed.inject(StoriesStore).results(story.id)).totalStudents).toBe(0);
    });

    it('el backend no deja empezar otra sesión mientras queden resultados', async () => {
      const story = await usedStory();
      const stories = TestBed.inject(StoriesStore);
      await expect(stories.prepareSession(story.id)).rejects.toMatchObject({ status: 409 });
      await stories.clearResults(story.id);
      await expect(stories.prepareSession(story.id)).resolves.toMatchObject({ status: 'waiting' });
    });
  });

  describe('términos y condiciones', () => {
    it('la página muestra el índice y las secciones fundamentales', async () => {
      await harness.navigateByUrl(URLS.terms);
      expect(TestBed.inject(Title).getTitle()).toBe('Términos y Condiciones | iRead');
      const text = root().textContent ?? '';
      for (const title of [
        'Aceptación de los términos',
        'Usuarios y menores de edad',
        'Contenido creado por los docentes',
        'Datos personales y privacidad',
        'Limitación de responsabilidad',
      ]) {
        expect(text).toContain(title);
      }
      const index = root().querySelector('nav[aria-label="Contenido"] a') as HTMLAnchorElement;
      expect(index.getAttribute('href')).toBe(`${URLS.terms}#aceptacion`);
      expect(root().querySelector('#aceptacion')).not.toBeNull();
    });

    it('registrarse exige aceptar los términos', async () => {
      await harness.navigateByUrl(URLS.auth.register);
      const fill = (autocomplete: string, value: string) => {
        const input = root().querySelector(
          `input[autocomplete="${autocomplete}"]`,
        ) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      fill('given-name', 'Elena');
      fill('family-name', 'Pérez');
      fill('email', 'elena@colegio.edu');
      fill('new-password', TEST_PASSWORD);
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();

      expect(root().textContent).toContain('Debes aceptar los Términos y Condiciones');
      expect(backend.requests).not.toContain('POST /api/auth/register');
      const link = root().querySelector('form a') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe(URLS.terms);
    });
  });
});
