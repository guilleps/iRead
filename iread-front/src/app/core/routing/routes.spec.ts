import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router, TitleStrategy, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { StudentSession } from '../../features/student/student-session';
import { TeacherAccount } from '../auth/teacher-account';
import { DEFAULT_COVER, StoriesStore } from '../../shared/data/stories.store';
import { MediaUpload } from '../media/media-upload.service';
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

  it('la sesión abre la historia durante su plazo y "Terminar" la cierra', async () => {
    signIn();
    const stories = TestBed.inject(StoriesStore);
    await harness.navigateByUrl(URLS.teacher.session(1));
    expect(root().textContent).toContain('Arbolrojo');
    expect(root().textContent).toContain('estará disponible durante');

    const before = Date.now();
    (root().querySelector('button.btn-orange') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(url()).toBe(URLS.teacher.sessionLive(1));
    const started = stories.find(1)!;
    expect(started.active).toBe(true);
    const hours = (Date.parse(started.closesAt!) - before) / 3_600_000;
    expect(Math.round(hours)).toBe(started.durationHours ?? 24);
    expect(root().textContent).toContain('Disponible hasta');

    (root().querySelector('button.btn-orange') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    expect(url()).toBe(URLS.teacher.sessionLoading(1));
    expect(stories.find(1)!.active).toBe(false);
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
      const terms = form.querySelector('input[formControlName="acceptTerms"]') as HTMLInputElement;
      terms.click();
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

    it('datos y editor están en una sola pantalla; Guardar valida los datos', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(root().textContent).toContain('Crea tu historia');
      expect(root().textContent).toContain('Pregunta 1:');

      // Guardar sin datos: no sale y marca los campos
      const clickButton = (label: string) =>
        (
          [...root().querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === label,
          ) as HTMLButtonElement
        ).click();
      clickButton('Guardar');
      await harness.fixture.whenStable();
      expect(url()).toBe(URLS.teacher.newStoryWith('images'));
      expect(root().textContent).toContain('Completa el título, la palabra de acceso');

      // Con datos válidos, guarda y muestra el enlace directo para compartir
      typeTitle('Mi historia');
      const accessWord = root().querySelector(
        'input[placeholder="Al menos 10 letras"]',
      ) as HTMLInputElement;
      accessWord.value = 'Arbolrojo123';
      accessWord.dispatchEvent(new Event('input'));
      clickButton('Guardar');
      await harness.fixture.whenStable();
      // Paso final: portada opcional (se omite → imagen por defecto)
      expect(root().textContent).toContain('Imagen de portada');
      clickButton('Guardar sin portada');
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('¡Historia guardada!');
      expect(TestBed.inject(StoriesStore).findByAccessWord('Arbolrojo123')?.imgPreview).toBe(
        DEFAULT_COVER,
      );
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

    it('la historia guardada conserva sus preguntas y el estudiante las ve', async () => {
      const stories = TestBed.inject(StoriesStore);
      stories.add({
        title: 'Historia en video',
        accessWord: 'VideoClase2024',
        mode: 'videos',
        questions: [
          {
            media: { kind: 'image', url: 'assets/second.png' },
            questionText: '¿Qué color tenía la casa?',
            options: [
              { text: 'Roja', correct: true },
              { text: 'Azul', correct: false },
            ],
            vocabulary: [{ word: '', meaning: '' }],
          },
        ],
      });
      expect(stories.findByAccessWord('videoclase2024')?.questions?.[0].vocabulary).toEqual([]);

      const session = TestBed.inject(StudentSession);
      session.accessWord.set('VideoClase2024');
      session.name.set('Luis');
      await harness.navigateByUrl(URLS.student.quiz);
      expect(root().textContent).toContain('¿Qué color tenía la casa?');
      expect(root().textContent).toContain('Pregunta 1 de 1');
    });
  });

  describe('cantidad de preguntas flexible', () => {
    const buttonByText = (text: string) =>
      [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as
        HTMLButtonElement | undefined;
    const questionTabs = () =>
      root().querySelectorAll('nav[aria-label="Preguntas"] [aria-label^="Pregunta "]');

    it('empieza con 2 preguntas, se pueden agregar y nunca bajar de 2', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(questionTabs().length).toBe(2);
      expect(buttonByText('Eliminar pregunta 1')?.disabled).toBe(true);

      (root().querySelector('button[aria-label="Agregar pregunta"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(3);
      expect(root().textContent).toContain('3 de 3');

      // Una pregunta vacía se elimina sin preguntar
      buttonByText('Eliminar pregunta 3')!.click();
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(2);
      expect(buttonByText('Eliminar pregunta 2')?.disabled).toBe(true);
    });

    it('eliminar una pregunta con contenido pide confirmación', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      (root().querySelector('button[aria-label="Agregar pregunta"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();
      const question = root().querySelector('#questionText') as HTMLTextAreaElement;
      question.value = 'Pregunta con texto';
      question.dispatchEvent(new Event('input'));

      buttonByText('Eliminar pregunta 3')!.click();
      const confirm = TestBed.inject(ConfirmService);
      for (let i = 0; i < 50 && !confirm.request(); i++) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      expect(confirm.request()?.title).toBe('¿Eliminar la pregunta 3?');
      confirm.respond(true);
      await harness.fixture.whenStable();
      expect(questionTabs().length).toBe(2);
    });

    it('el puntaje del estudiante es sobre 20 sin importar la cantidad de preguntas', async () => {
      const option = (text: string, correct: boolean) => ({ text, correct });
      const question = (text: string) => ({
        media: null,
        questionText: text,
        options: [option('Sí', true), option('No', false)],
        vocabulary: [],
      });
      TestBed.inject(StoriesStore).add({
        title: 'Tres preguntas',
        accessWord: 'TresPreguntas1',
        questions: [question('P1'), question('P2'), question('P3')],
      });
      const session = TestBed.inject(StudentSession);
      session.accessWord.set('TresPreguntas1');
      session.name.set('Ana');
      await harness.navigateByUrl(URLS.student.quiz);

      for (let i = 0; i < 3; i++) {
        (root().querySelector('[role="radio"]') as HTMLButtonElement).click(); // "A: Sí"
        await harness.fixture.whenStable();
        buttonByText(i < 2 ? 'Siguiente' : 'Finalizar')!.click();
        await harness.fixture.whenStable();
      }
      expect(root().querySelector('[aria-label="Tu puntaje: 20 de 20"]')).not.toBeNull();
      expect(root().querySelector('dd:last-of-type')?.textContent).toContain('3');
    });
  });

  describe('cantidad de respuestas flexible', () => {
    const optionInputs = () => root().querySelectorAll('input[id^="option-"]');
    const addAnswer = () =>
      [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Respuesta') as
        HTMLButtonElement | undefined;
    const removeAnswer = (n: number) =>
      root().querySelector(`button[aria-label="Quitar respuesta R${n}"]`) as HTMLButtonElement;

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

      radios()[2].click(); // R3 correcta
      await harness.fixture.whenStable();
      removeAnswer(3).click();
      await harness.fixture.whenStable();

      expect(optionInputs().length).toBe(3);
      expect(radios().map((r) => r.checked)).toEqual([true, false, false]);
    });
  });

  describe('editar y eliminar historias', () => {
    const waitForConfirm = async () => {
      const confirm = TestBed.inject(ConfirmService);
      for (let i = 0; i < 50 && !confirm.request(); i++) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      return confirm;
    };
    const buttonByText = (text: string) =>
      [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as
        HTMLButtonElement | undefined;

    it('"Mis historias" tiene editar y eliminar en cada tarjeta', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.stories);
      const edit = root().querySelector(
        'a[aria-label="Editar Risitos de Oro en el Bosque"]',
      ) as HTMLAnchorElement;
      expect(edit.getAttribute('href')).toBe(URLS.teacher.editStory(1));

      (
        root().querySelector(
          'button[aria-label="Eliminar Risitos de Oro en el Bosque"]',
        ) as HTMLButtonElement
      ).click();
      const confirm = await waitForConfirm();
      expect(confirm.request()?.title).toBe('¿Eliminar esta historia?');
      confirm.respond(true);
      await harness.fixture.whenStable();
      expect(TestBed.inject(StoriesStore).find(1)).toBeUndefined();
      expect(root().textContent).not.toContain('Risitos de Oro en el Bosque');
    });

    it('editar precarga la historia, guarda los cambios y conserva su portada', async () => {
      signIn();
      const stories = TestBed.inject(StoriesStore);
      const story = stories.add({
        title: 'Historia original',
        accessWord: 'Original1234',
        mode: 'images',
        cover: 'assets/fifth.png',
        questions: [
          {
            media: null,
            questionText: '¿Pregunta original?',
            options: [
              { text: 'A', correct: true },
              { text: 'B', correct: false },
            ],
            vocabulary: [],
          },
          {
            media: null,
            questionText: 'Segunda',
            options: [
              { text: 'C', correct: true },
              { text: 'D', correct: false },
            ],
            vocabulary: [],
          },
        ],
      });

      await harness.navigateByUrl(URLS.teacher.editStory(story.id));
      expect(root().textContent).toContain('Editar historia');
      expect(root().textContent).not.toContain('Cambiar tipo');
      expect((root().querySelector('#questionText') as HTMLTextAreaElement).value).toBe(
        '¿Pregunta original?',
      );

      // Sin cambios, se puede salir sin aviso
      await harness.navigateByUrl(URLS.teacher.stories);
      expect(url()).toBe(URLS.teacher.stories);

      await harness.navigateByUrl(URLS.teacher.editStory(story.id));
      const title = root().querySelector(
        'input[placeholder="Ingresa un título creativo"]',
      ) as HTMLInputElement;
      title.value = 'Historia editada';
      title.dispatchEvent(new Event('input'));
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      buttonByText('Guardar historia')!.click(); // ya tiene portada
      await harness.fixture.whenStable();

      expect(root().textContent).toContain('¡Historia actualizada!');
      const updated = stories.find(story.id)!;
      expect(updated.title).toBe('Historia editada');
      expect(updated.imgPreview).toBe('assets/fifth.png');
      expect(updated.questions?.length).toBe(2);
      expect(stories.stories().length).toBe(4); // no se duplicó
    });
  });

  describe('archivos al editar', () => {
    const editWithOriginalMedia = async () => {
      signIn();
      const stories = TestBed.inject(StoriesStore);
      const question = (text: string, media: string | null) => ({
        media: media ? { kind: 'image' as const, url: media } : null,
        questionText: text,
        options: [
          { text: 'A', correct: true },
          { text: 'B', correct: false },
        ],
        vocabulary: [],
      });
      const story = stories.add({
        title: 'Con archivos',
        accessWord: 'ConArchivos1',
        mode: 'images',
        questions: [
          question('P1', null),
          question('P2', null),
          question('P3', '/media/files/orig.jpg'),
        ],
      });
      const remove = vi.spyOn(TestBed.inject(MediaUpload), 'remove').mockImplementation(() => {});
      await harness.navigateByUrl(URLS.teacher.editStory(story.id));

      // Ir a la pregunta 3 y eliminarla (tiene imagen original)
      (
        root().querySelector(
          'nav[aria-label="Preguntas"] [aria-label^="Pregunta 3"]',
        ) as HTMLButtonElement
      ).click();
      await harness.fixture.whenStable();
      (
        [...root().querySelectorAll('button')].find(
          (b) => b.textContent?.trim() === 'Eliminar pregunta 3',
        ) as HTMLButtonElement
      ).click();
      const confirm = TestBed.inject(ConfirmService);
      for (let i = 0; i < 50 && !confirm.request(); i++) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      confirm.respond(true);
      await harness.fixture.whenStable();
      return { remove, confirm };
    };

    it('si se descarta la edición, el archivo original NO se borra', async () => {
      const { remove, confirm } = await editWithOriginalMedia();
      const leave = harness.navigateByUrl(URLS.teacher.stories);
      for (let i = 0; i < 50 && !confirm.request(); i++) {
        await new Promise((resolve) => setTimeout(resolve));
      }
      confirm.respond(true); // salir sin guardar
      await leave;
      expect(url()).toBe(URLS.teacher.stories);
      expect(remove).not.toHaveBeenCalledWith('/media/files/orig.jpg');
    });

    it('al guardar, el archivo original quitado sí se borra', async () => {
      const { remove } = await editWithOriginalMedia();
      const click = (text: string) =>
        (
          [...root().querySelectorAll('button')].find(
            (b) => b.textContent?.trim() === text,
          ) as HTMLButtonElement
        ).click();
      click('Guardar');
      await harness.fixture.whenStable();
      click('Guardar sin portada');
      await harness.fixture.whenStable();
      expect(remove).toHaveBeenCalledWith('/media/files/orig.jpg');
    });
  });

  describe('disponibilidad de la historia', () => {
    const buttonByText = (text: string) =>
      [...root().querySelectorAll('button')].find((b) => b.textContent?.trim() === text) as
        HTMLButtonElement | undefined;

    it('el docente elige cuánto dura (máx. 2 días) y se guarda con la historia', async () => {
      signIn();
      await harness.navigateByUrl(URLS.teacher.newStoryWith('images'));
      expect(buttonByText('1 día')?.getAttribute('aria-pressed')).toBe('true'); // por defecto 24 h

      const hours = root().querySelector(
        'input[aria-label="Horas de disponibilidad"]',
      ) as HTMLInputElement;
      hours.value = '72';
      hours.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
      expect(root().textContent).toContain('máximo 2 días');

      buttonByText('2 días')!.click();
      await harness.fixture.whenStable();
      const fill = (placeholder: string, value: string) => {
        const input = root().querySelector(
          `input[placeholder="${placeholder}"]`,
        ) as HTMLInputElement;
        input.value = value;
        input.dispatchEvent(new Event('input'));
      };
      fill('Ingresa un título creativo', 'Con plazo');
      fill('Al menos 10 letras', 'ConPlazo123');
      buttonByText('Guardar')!.click();
      await harness.fixture.whenStable();
      buttonByText('Guardar sin portada')!.click();
      await harness.fixture.whenStable();
      expect(TestBed.inject(StoriesStore).findByAccessWord('ConPlazo123')?.durationHours).toBe(48);
    });

    it('una historia vencida no deja entrar al estudiante', async () => {
      const stories = TestBed.inject(StoriesStore);
      const story = stories.add({ title: 'Vencida', accessWord: 'Vencida1234', durationHours: 1 });
      stories.stories.update((list) =>
        list.map((s) =>
          s.id === story.id
            ? { ...s, active: true, closesAt: new Date(Date.now() - 1000).toISOString() }
            : s,
        ),
      );

      await harness.navigateByUrl(URLS.student.join('Vencida1234'));
      expect(root().textContent).toContain('Esta historia ya cerró');
      expect(root().textContent).not.toContain('Ingresa tu nombre');
    });

    it('el cuestionario muestra cuánto falta para que cierre', async () => {
      const stories = TestBed.inject(StoriesStore);
      const story = stories.add({ title: 'Abierta', accessWord: 'Abierta1234', durationHours: 3 });
      stories.start(story.id);
      const session = TestBed.inject(StudentSession);
      session.accessWord.set('Abierta1234');
      session.name.set('Ana');

      await harness.navigateByUrl(URLS.student.quiz);
      expect(root().textContent).toContain('Abierta');
      expect(root().textContent).toMatch(/Cierra en (2 h 59 min|3 h)/);
    });
  });

  describe('mensaje del resultado', () => {
    /** Responde una historia de `total` preguntas acertando las primeras `hits`. */
    const play = async (total: number, hits: number) => {
      const question = (i: number) => ({
        media: null,
        questionText: `P${i}`,
        options: [
          { text: 'Bien', correct: true },
          { text: 'Mal', correct: false },
        ],
        vocabulary: [],
      });
      TestBed.inject(StoriesStore).add({
        title: 'Mensajes',
        accessWord: 'Mensajes1234',
        questions: Array.from({ length: total }, (_, i) => question(i)),
      });
      const session = TestBed.inject(StudentSession);
      session.accessWord.set('Mensajes1234');
      session.name.set('Ana');
      await harness.navigateByUrl(URLS.student.quiz);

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
      fill('new-password', '12345678');
      (root().querySelector('button[type="submit"]') as HTMLButtonElement).click();
      await harness.fixture.whenStable();

      expect(root().textContent).toContain('Debes aceptar los Términos y Condiciones');
      expect(TestBed.inject(TeacherAccount).isSignedIn()).toBe(false);
      const link = root().querySelector('form a') as HTMLAnchorElement;
      expect(link.getAttribute('href')).toBe(URLS.terms);
    });
  });
});
