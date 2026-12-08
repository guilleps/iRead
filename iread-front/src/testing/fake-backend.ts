/**
 * Backend en memoria para las pruebas: imita los endpoints de iread-back (mismos DTOs,
 * estados HTTP y mensajes principales) detrás de un interceptor, de modo que las pruebas
 * ejercitan la capa HTTP real (clientes, mappers, interceptores) sin red.
 */
import {
  HttpErrorResponse,
  HttpEvent,
  HttpHeaders,
  HttpInterceptorFn,
  HttpRequest,
  HttpResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { EnvironmentProviders, inject, Injectable, makeEnvironmentProviders } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { ApiMediaKind, ApiStoryMode } from '../app/core/api/api-enums';
import { API_INTERCEPTORS } from '../app/core/api/api.config';
import { AuthResponse, RegisterRequest } from '../app/core/api/dto/auth.dto';
import { MediaResponse } from '../app/core/api/dto/media.dto';
import { ProblemDetail } from '../app/core/api/dto/problem-detail.dto';
import {
  QuestionRequest,
  StoryRequest,
  StartStoryRequest,
  StoryResponse,
  StoryResultsResponse,
  StorySummaryResponse,
  WaitingRoomResponse,
} from '../app/core/api/dto/story.dto';
import {
  AnswerSubmitRequest,
  AttemptJoinRequest,
  AttemptStartResponse,
  AttemptStatusResponse,
} from '../app/core/api/dto/student.dto';
import { TeacherProfileRequest, TeacherResponse } from '../app/core/api/dto/teacher.dto';
import { AuthSession } from '../app/core/auth/auth-session';
import { toTeacherProfile } from '../app/core/api/mappers/teacher.mapper';

const HOUR_MS = 3_600_000;
const MAX_SCORE = 20;
const MINUTE_MS = 60_000;
/** Como `StudentAttempt.PRESENCE_TIMEOUT`: sin señales de vida, deja de figurar en la sala de espera. */
const PRESENCE_TIMEOUT_MS = 15_000;
const STORY_CLOSED = 'Esta historia no está disponible. Pídele a tu docente un nuevo código.';
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export const TEST_PASSWORD = 'secreta123';

interface FakeTeacher {
  id: number;
  name: string;
  surname: string;
  email: string;
  password: string;
  institution: string | null;
  independent: boolean;
  photoMediaId: number | null;
  newsletter: boolean;
  enabled: boolean;
}

interface FakeMedia extends MediaResponse {
  teacherId: number;
}

interface FakeStory {
  teacherId: number;
  story: StoryResponse;
}

interface FakeAttempt {
  id: number;
  storyId: number;
  studentName: string;
  finished: boolean;
  correctCount: number;
  score: number;
  timeUp: boolean;
  joinedAt: string;
  /** Última señal de vida (ms). */
  lastSeenAt: number;
  /** `null` = sigue en la sala de espera. */
  startedAt: string | null;
  finishedAt: string | null;
  /** Respuestas guardadas una por una (optionId null = sin responder). */
  answers: { questionId: number; optionId: number | null }[];
  consultedWords: { word: string; count: number }[];
}

/** Pregunta lista para sembrar una historia (`correct` = índice de la opción correcta). */
export interface SeedQuestion {
  questionText: string;
  options: string[];
  correct?: number;
  vocabulary?: { word: string; meaning: string }[];
}

export interface SeedStory {
  title: string;
  /** Con sesión preparada (sala de espera) y este código; si no, aún no tiene código. */
  accessCode?: string;
  mode?: ApiStoryMode;
  questions?: SeedQuestion[];
  /** Iniciada (abierta) al sembrarla, por `durationMinutes` (60 por defecto). */
  started?: boolean;
  durationMinutes?: number;
  /** Con portada (subida por el docente). */
  withCover?: boolean;
}

class ApiFailure {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly errors?: Record<string, string>,
    /** Segundos de la cabecera Retry-After (429). */
    readonly retryAfter?: number,
  ) {}
}

const fail = (status: number, detail: string, errors?: Record<string, string>): never => {
  throw new ApiFailure(status, detail, errors);
};

const round1 = (value: number) => Math.round(value * 10) / 10;

@Injectable({ providedIn: 'root' })
export class FakeBackend {
  readonly teachers: FakeTeacher[] = [];
  readonly media: FakeMedia[] = [];
  readonly stories: FakeStory[] = [];
  readonly attempts: FakeAttempt[] = [];
  /** Archivos que el frontend pidió descartar (DELETE /api/media/:id). */
  readonly discardedMedia: number[] = [];
  /** Archivos que el backend borró por quedar sin uso (ej. foto de perfil reemplazada). */
  readonly deletedByBackend: number[] = [];
  /** Peticiones recibidas ("METHOD /ruta"), para verificar el tráfico. */
  readonly requests: string[] = [];
  /**
   * Rate limiting del acceso con código (como el backend: solo cuentan los códigos incorrectos).
   * `Infinity` = sin límite.
   */
  accessFailureLimit = Infinity;
  accessRetryAfterSeconds = 10;
  private accessFailures = 0;

  private readonly accessTokens = new Map<string, number>();
  private readonly confirmationTokens = new Map<string, number>();
  private nextId = 1;
  private readonly session = inject(AuthSession);

  // --- Ayudas para las pruebas ------------------------------------------------

  /** Docente confirmado "Elena Pérez" con sesión iniciada en el frontend. */
  signIn(overrides: Partial<FakeTeacher> = {}): FakeTeacher {
    const teacher = this.createTeacher({ enabled: true, ...overrides });
    const auth = this.authResponseFor(teacher);
    this.session.start({
      accessToken: auth.accessToken,
      expiresAt: auth.expiresAt,
      teacher: toTeacherProfile(auth.teacher),
    });
    return teacher;
  }

  createTeacher(overrides: Partial<FakeTeacher> = {}): FakeTeacher {
    const teacher: FakeTeacher = {
      id: this.id(),
      name: 'Elena',
      surname: 'Pérez',
      email: 'elena@colegio.edu',
      password: TEST_PASSWORD,
      institution: null,
      independent: false,
      photoMediaId: null,
      newsletter: false,
      enabled: true,
      ...overrides,
    };
    this.teachers.push(teacher);
    return teacher;
  }

  /** Token del último correo de confirmación "enviado". */
  get lastConfirmationToken(): string | undefined {
    return [...this.confirmationTokens.keys()].at(-1);
  }

  /** Simula que los tokens vencieron o se invalidaron (el backend responderá 401). */
  revokeAccessTokens(): void {
    this.accessTokens.clear();
  }

  /** Historia del primer docente (lo crea si no existe). */
  seedStory(seed: SeedStory): StoryResponse {
    const teacher = this.teachers[0] ?? this.createTeacher();
    const questions = seed.questions ?? [
      { questionText: '¿Pregunta 1?', options: ['Sí', 'No'] },
      { questionText: '¿Pregunta 2?', options: ['Sí', 'No'] },
    ];
    const cover = seed.withCover ? this.saveMedia(teacher.id, 'image/png') : null;
    const story = this.buildStory(teacher.id, {
      title: seed.title,
      mode: seed.mode ?? 'IMAGES',
      coverMediaId: cover?.id ?? null,
      questions: questions.map((q) => ({
        questionText: q.questionText,
        mediaId: null,
        options: q.options.map((text, i) => ({ text, correct: i === (q.correct ?? 0) })),
        vocabulary: q.vocabulary ?? [],
      })),
    });
    this.stories.push({ teacherId: teacher.id, story });
    if (seed.accessCode) this.prepareSession(story, seed.accessCode);
    if (seed.started) this.start(story, { durationMinutes: seed.durationMinutes ?? 60 });
    return story;
  }

  /** Simula que el estudiante cerró la pestaña hace rato (sin señales de vida). */
  expirePresence(attemptId: number): void {
    const attempt = this.attempts.find((a) => a.id === attemptId);
    if (attempt) attempt.lastSeenAt = Date.now() - PRESENCE_TIMEOUT_MS - 1;
  }

  findStory(id: number): StoryResponse | undefined {
    return this.stories.find((s) => s.story.id === id)?.story;
  }

  findStoryByAccessCode(accessCode: string): StoryResponse | undefined {
    return this.stories.find((s) => s.story.accessCode === accessCode)?.story;
  }

  /** Simula que el plazo de la historia ya venció. */
  expire(story: StoryResponse): void {
    story.open = false;
    story.closesAt = new Date(Date.now() - 1000).toISOString();
    this.refreshStatus(story);
  }

  // --- Enrutado ----------------------------------------------------------------

  handle(req: HttpRequest<unknown>): Observable<HttpEvent<unknown>> {
    const path = req.url.split('?')[0];
    this.requests.push(`${req.method} ${path}`);
    try {
      const [status, body] = this.route(req, path);
      return of(new HttpResponse({ status, body, url: req.url }));
    } catch (error) {
      if (!(error instanceof ApiFailure)) throw error;
      const problem: ProblemDetail = {
        status: error.status,
        detail: error.detail,
        ...(error.errors ? { errors: error.errors } : {}),
      };
      return throwError(
        () =>
          new HttpErrorResponse({
            status: error.status,
            error: problem,
            url: req.url,
            headers: new HttpHeaders({
              'Content-Type': 'application/problem+json',
              ...(error.retryAfter ? { 'Retry-After': String(error.retryAfter) } : {}),
            }),
          }),
      );
    }
  }

  private route(req: HttpRequest<unknown>, path: string): [number, unknown] {
    const body = req.body as never;
    const m = (pattern: RegExp) => pattern.exec(path);
    let match: RegExpExecArray | null;

    switch (true) {
      // Auth
      case req.method === 'POST' && path === '/api/auth/register':
        return [201, this.register(body)];
      case req.method === 'POST' && path === '/api/auth/confirm':
        return [200, this.confirm((body as { token: string }).token)];
      case req.method === 'POST' && path === '/api/auth/resend-confirmation':
        return [
          202,
          { message: 'Si la cuenta existe y no está confirmada, te enviamos un enlace.' },
        ];
      case req.method === 'POST' && path === '/api/auth/login':
        return [200, this.login(body)];

      // Perfil
      case req.method === 'GET' && path === '/api/teachers/me':
        return [200, this.teacherResponse(this.auth(req))];
      case req.method === 'PUT' && path === '/api/teachers/me':
        return [200, this.updateProfile(this.auth(req), body)];

      // Archivos
      case req.method === 'POST' && path === '/api/media':
        return [201, this.upload(this.auth(req), body as FormData)];
      case req.method === 'DELETE' && !!(match = m(/^\/api\/media\/(\d+)$/)):
        return [204, this.discardMedia(this.auth(req), Number(match![1]))];

      // Historias
      case req.method === 'GET' && path === '/api/stories':
        return [200, this.list(this.auth(req))];
      case req.method === 'POST' && path === '/api/stories':
        return [201, this.create(this.auth(req), body)];
      case !!(match = m(/^\/api\/stories\/(\d+)((?:\/[\w-]+){0,2})$/)):
        return this.storyAction(req, Number(match![1]), match![2] ?? '');

      // Estudiantes
      case req.method === 'POST' && path === '/api/student/access':
        return [200, this.rateLimitedAccess((body as { accessCode: string }).accessCode)];
      case req.method === 'POST' && !!(match = m(/^\/api\/student\/stories\/([^/]+)\/attempts$/)):
        return [201, this.join(decodeURIComponent(match![1]), body)];
      case req.method === 'POST' &&
        !!(match = m(
          /^\/api\/student\/stories\/([^/]+)\/attempts\/(\d+)\/(heartbeat|start|answers|finish)$/,
        )): {
        const code = decodeURIComponent(match![1]);
        const attemptId = Number(match![2]);
        if (match![3] === 'heartbeat') return [200, this.heartbeat(code, attemptId)];
        if (match![3] === 'start') return [200, this.startAttempt(code, attemptId)];
        if (match![3] === 'answers') return [204, this.answer(code, attemptId, body)];
        return [200, this.finishAttempt(code, attemptId)];
      }
    }
    return fail(404, `Ruta no simulada: ${req.method} ${path}`);
  }

  private storyAction(req: HttpRequest<unknown>, id: number, action: string): [number, unknown] {
    const teacher = this.auth(req);
    const entry = this.stories.find((s) => s.story.id === id && s.teacherId === teacher.id);
    if (!entry) return fail(404, `No existe la historia ${id}`);
    const { story } = entry;

    switch (`${req.method} ${action}`) {
      case 'GET ':
        return [200, story];
      case 'PUT ': {
        if (story.open) fail(409, 'No se puede editar una historia en curso');
        if (this.started(id).length > 0) {
          fail(409, 'La historia ya tiene respuestas de estudiantes');
        }
        const request = req.body as StoryRequest;
        const { accessCode, status, active, open, startedAt, closesAt } = story;
        entry.story = {
          ...this.buildStory(teacher.id, request),
          ...{ accessCode, status, active, open, startedAt, closesAt },
          id,
          createdAt: story.createdAt,
        };
        return [200, entry.story];
      }
      case 'DELETE ':
        this.stories.splice(this.stories.indexOf(entry), 1);
        return [204, null];
      case 'POST /access-code':
        if (story.open)
          fail(409, 'La historia está en curso; termínala antes de cambiar su código');
        this.requireNoPreviousResults(id);
        this.prepareSession(story, this.nextAccessCode());
        return [200, story];
      case 'POST /start':
        if (!story.open) {
          this.requireNoPreviousResults(id);
          this.start(story, req.body as StartStoryRequest);
        }
        return [200, story];
      case 'POST /close':
        story.active = false;
        story.open = false;
        story.closesAt = new Date().toISOString();
        this.refreshStatus(story);
        return [200, this.results(story)];
      case 'GET /results':
        return [200, this.results(story)];
      case 'GET /results/export':
        this.results(story);
        return [200, new Blob(['xlsx'], { type: XLSX_TYPE })];
      case 'DELETE /results':
        if (story.open)
          fail(409, 'La historia está en curso; termínala antes de borrar sus resultados');
        this.started(id).forEach((a) => this.attempts.splice(this.attempts.indexOf(a), 1));
        return [204, null];
      case 'GET /waiting-room':
        return [200, this.waitingRoom(story)];
    }
    return fail(404, 'Acción no simulada');
  }

  // --- Auth ---------------------------------------------------------------------

  private register(request: RegisterRequest) {
    const email = request.email.trim().toLowerCase();
    if (this.teachers.some((t) => t.email === email)) {
      fail(409, 'Ya existe una cuenta con el correo ' + email);
    }
    const teacher = this.createTeacher({
      name: request.name,
      surname: request.surname,
      email,
      password: request.password,
      newsletter: request.newsletter,
      enabled: false,
    });
    this.confirmationTokens.set(`confirmar-${teacher.id}`, teacher.id);
    return { message: 'Te enviamos un correo para confirmar tu cuenta.', email };
  }

  private confirm(token: string): AuthResponse {
    const teacherId = this.confirmationTokens.get(token);
    const teacher = this.teachers.find((t) => t.id === teacherId);
    if (!teacher) return fail(400, 'El enlace de confirmación no es válido o ya se usó.');
    this.confirmationTokens.delete(token);
    teacher.enabled = true;
    return this.authResponseFor(teacher);
  }

  private login({ email, password }: { email: string; password: string }): AuthResponse {
    const teacher = this.teachers.find((t) => t.email === email.trim().toLowerCase());
    if (!teacher || teacher.password !== password) {
      return fail(401, 'Correo o contraseña incorrectos.');
    }
    if (!teacher.enabled) {
      fail(
        401,
        'Confirma tu correo para iniciar sesión. Si no te llegó, solicita un nuevo enlace.',
      );
    }
    return this.authResponseFor(teacher);
  }

  private authResponseFor(teacher: FakeTeacher): AuthResponse {
    const accessToken = `token-${teacher.id}-${this.id()}`;
    this.accessTokens.set(accessToken, teacher.id);
    return {
      accessToken,
      tokenType: 'Bearer',
      expiresAt: new Date(Date.now() + 8 * HOUR_MS).toISOString(),
      teacher: this.teacherResponse(teacher),
    };
  }

  private auth(req: HttpRequest<unknown>): FakeTeacher {
    const token = req.headers.get('Authorization')?.replace(/^Bearer /, '');
    const teacher = this.teachers.find((t) => t.id === this.accessTokens.get(token ?? ''));
    return teacher ?? fail(401, 'Debes iniciar sesión.');
  }

  private teacherResponse(t: FakeTeacher): TeacherResponse {
    return {
      id: t.id,
      name: t.name,
      surname: t.surname,
      fullName: `${t.name} ${t.surname}`,
      email: t.email,
      institution: t.institution,
      independent: t.independent,
      photoUrl: this.mediaById(t.photoMediaId)?.url ?? null,
      photoMediaId: t.photoMediaId,
      newsletter: t.newsletter,
      role: 'USER',
      enabled: t.enabled,
      termsAcceptedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
  }

  private updateProfile(teacher: FakeTeacher, request: TeacherProfileRequest) {
    const previous = teacher.photoMediaId;
    if (request.photoMediaId !== null) {
      const photo = this.media.find((x) => x.id === request.photoMediaId);
      if (!photo || photo.teacherId !== teacher.id)
        fail(404, `No existe el archivo ${request.photoMediaId}`);
    }
    Object.assign(teacher, request);
    // Como el backend: la foto reemplazada o quitada se borra.
    if (previous !== null && previous !== request.photoMediaId) {
      this.media.splice(
        this.media.findIndex((x) => x.id === previous),
        1,
      );
      this.deletedByBackend.push(previous);
    }
    return this.teacherResponse(teacher);
  }

  /** Foto de perfil ya subida (para sembrar el perfil). */
  givePhoto(teacher: FakeTeacher): MediaResponse {
    const media = this.saveMedia(teacher.id, 'image/jpeg');
    teacher.photoMediaId = media.id;
    return this.toMediaResponse(media);
  }

  // --- Archivos -----------------------------------------------------------------

  private upload(teacher: FakeTeacher, form: FormData): MediaResponse {
    const file = form.get('file') as Blob;
    return this.toMediaResponse(this.saveMedia(teacher.id, file.type, file.size));
  }

  private saveMedia(teacherId: number, mimeType: string, sizeBytes = 1024): FakeMedia {
    const kind: ApiMediaKind = mimeType.startsWith('video/') ? 'VIDEO' : 'IMAGE';
    const id = this.id();
    const media = { id, kind, url: `/media/${id}`, mimeType, sizeBytes, teacherId };
    this.media.push(media);
    return media;
  }

  private discardMedia(teacher: FakeTeacher, id: number): null {
    const index = this.media.findIndex((x) => x.id === id && x.teacherId === teacher.id);
    if (index < 0) fail(404, `No existe el archivo ${id}`);
    this.media.splice(index, 1);
    this.discardedMedia.push(id);
    return null;
  }

  private toMediaResponse({ teacherId: _, ...media }: FakeMedia): MediaResponse {
    return media;
  }

  private mediaById(id: number | null): MediaResponse | null {
    const media = id === null ? undefined : this.media.find((x) => x.id === id);
    return media ? this.toMediaResponse(media) : null;
  }

  // --- Historias ------------------------------------------------------------------

  private list(teacher: FakeTeacher): StorySummaryResponse[] {
    return this.stories
      .filter((s) => s.teacherId === teacher.id)
      .map(({ story }) => ({
        id: story.id,
        title: story.title,
        accessCode: story.accessCode,
        status: story.status,
        mode: story.mode,
        coverUrl: story.cover?.url ?? null,
        active: story.active,
        open: story.open,
        closesAt: story.closesAt,
        questionCount: story.questions.length,
        studentCount: this.started(story.id).length,
        waitingCount: this.waiting(story).length,
        createdAt: story.createdAt,
      }))
      .reverse();
  }

  private create(teacher: FakeTeacher, request: StoryRequest): StoryResponse {
    this.validate(request);
    const story = this.buildStory(teacher.id, request);
    this.stories.push({ teacherId: teacher.id, story });
    return story;
  }

  /** Las mismas reglas que valida el backend con Bean Validation. */
  private validate(request: StoryRequest): void {
    const errors: Record<string, string> = {};
    if (!request.title?.trim()) errors['title'] = 'Agrega un título';
    if (request.questions.length < 2) errors['questions'] = 'Debe tener entre 2 y 20 preguntas';
    request.questions.forEach((q: QuestionRequest, i) => {
      if (!q.questionText.trim()) errors[`questions[${i}].questionText`] = 'Escribe la pregunta';
      if (q.options.filter((o) => o.correct).length !== 1) {
        errors[`questions[${i}].singleCorrectOption`] = 'Exactamente una respuesta correcta';
      }
    });
    if (Object.keys(errors).length) fail(400, 'Revisa los campos marcados.', errors);
  }

  private buildStory(teacherId: number, request: StoryRequest): StoryResponse {
    const now = new Date().toISOString();
    return {
      id: this.id(),
      title: request.title,
      accessCode: null,
      status: 'NOT_STARTED',
      mode: request.mode,
      cover: this.mediaById(request.coverMediaId),
      active: false,
      open: false,
      startedAt: null,
      closesAt: null,
      createdAt: now,
      updatedAt: now,
      questions: request.questions.map((q, position) => ({
        id: this.id(),
        position,
        questionText: q.questionText,
        media: this.mediaById(q.mediaId),
        options: q.options.map((o) => ({ id: this.id(), text: o.text, correct: o.correct })),
        vocabulary: q.vocabulary,
      })),
    };
  }

  /** Como `AccessCodeGenerator`: 7 dígitos, sin cero inicial, únicos. */
  private nextAccessCode(): string {
    let code: string;
    do {
      code = String(1_000_000 + Math.floor(Math.random() * 9_000_000));
    } while (this.findStoryByAccessCode(code));
    return code;
  }

  /** Cada sesión es de una clase: no empieza otra mientras queden resultados de la anterior. */
  private requireNoPreviousResults(storyId: number): void {
    if (this.started(storyId).length > 0) {
      fail(
        409,
        'La historia tiene resultados de una sesión anterior: expórtalos si los necesitas y bórralos antes de iniciar otra sesión',
      );
    }
  }

  private prepareSession(story: StoryResponse, accessCode: string): void {
    // Quienes esperaban con el código anterior salen de la sala de espera.
    this.attempts
      .filter((a) => a.storyId === story.id && a.startedAt === null)
      .forEach((a) => this.attempts.splice(this.attempts.indexOf(a), 1));
    Object.assign(story, {
      accessCode,
      active: false,
      open: false,
      startedAt: null,
      closesAt: null,
    });
    this.refreshStatus(story);
  }

  private start(story: StoryResponse, request: StartStoryRequest): void {
    const now = Date.now();
    const closesAt = request.closesAt
      ? Date.parse(request.closesAt)
      : now + (request.durationMinutes ?? 0) * MINUTE_MS;
    if (closesAt - now < 5 * MINUTE_MS || closesAt - now > 30 * 24 * HOUR_MS) {
      fail(400, 'La historia debe quedar disponible entre 5 minutos y 30 días desde ahora');
    }
    if (!(story.accessCode && story.startedAt === null)) {
      this.prepareSession(story, this.nextAccessCode());
    }
    Object.assign(story, {
      active: true,
      open: true,
      startedAt: new Date(now).toISOString(),
      closesAt: new Date(closesAt).toISOString(),
    });
    this.refreshStatus(story);
  }

  private refreshStatus(story: StoryResponse): void {
    story.status = story.open
      ? 'OPEN'
      : story.accessCode && story.startedAt === null
        ? 'WAITING'
        : story.startedAt
          ? 'CLOSED'
          : 'NOT_STARTED';
  }

  private results(story: StoryResponse): StoryResultsResponse {
    // Cerrada: quienes seguían respondiendo quedan con lo que alcanzaron a responder.
    if (!story.open) {
      this.started(story.id)
        .filter((a) => !a.finished)
        .forEach((a) => this.finalize(a, story, true));
    }
    const attempts = this.started(story.id);
    const finished = attempts.filter((a) => a.finished);
    const words = new Map<string, number>();
    attempts
      .flatMap((a) => a.consultedWords)
      .forEach((w) => {
        words.set(w.word, (words.get(w.word) ?? 0) + w.count);
      });
    return {
      storyId: story.id,
      title: story.title,
      open: story.open,
      closesAt: story.closesAt,
      totalQuestions: story.questions.length,
      maxScore: MAX_SCORE,
      totalStudents: attempts.length,
      finishedStudents: finished.length,
      averageScore: finished.length
        ? round1(finished.reduce((sum, a) => sum + a.score, 0) / finished.length)
        : null,
      students: attempts.map((a) => ({
        attemptId: a.id,
        studentName: a.studentName,
        finished: a.finished,
        correctCount: a.correctCount,
        totalQuestions: story.questions.length,
        score: a.score,
        timeUp: a.timeUp,
        startedAt: a.startedAt!,
        finishedAt: a.finishedAt,
        consultedWords: a.consultedWords,
      })),
      mostConsultedWords: [...words]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count),
    };
  }

  // --- Estudiantes ------------------------------------------------------------------

  private rateLimitedAccess(accessCode: string) {
    if (this.accessFailures >= this.accessFailureLimit) {
      throw new ApiFailure(
        429,
        `Demasiados códigos incorrectos. Espera ${this.accessRetryAfterSeconds} segundos antes de volver a intentarlo.`,
        undefined,
        this.accessRetryAfterSeconds,
      );
    }
    try {
      return this.access(accessCode);
    } catch (error) {
      if (error instanceof ApiFailure && error.status >= 400 && error.status < 500) {
        this.accessFailures++;
      }
      throw error;
    }
  }

  private access(accessCode: string) {
    if (!/^\d{7}$/.test(accessCode ?? '')) {
      fail(400, 'Revisa los campos marcados.', { accessCode: 'El código tiene 7 dígitos' });
    }
    const story = this.openOrWaiting(accessCode);
    return {
      title: story.title,
      mode: story.mode,
      coverUrl: story.cover?.url ?? null,
      questionCount: story.questions.length,
      open: story.open,
      closesAt: story.closesAt,
    };
  }

  private byCode(accessCode: string): StoryResponse {
    return (
      this.findStoryByAccessCode(accessCode) ??
      fail(404, 'El código no corresponde a ninguna historia')
    );
  }

  private openOrWaiting(accessCode: string): StoryResponse {
    const story = this.byCode(accessCode);
    if (!this.acceptsStudents(story)) fail(410, STORY_CLOSED);
    return story;
  }

  private acceptsStudents(story: StoryResponse): boolean {
    return story.open || (story.accessCode !== null && story.startedAt === null);
  }

  private started(storyId: number): FakeAttempt[] {
    return this.attempts.filter((a) => a.storyId === storyId && a.startedAt !== null);
  }

  private waiting(story: StoryResponse): FakeAttempt[] {
    if (!this.acceptsStudents(story)) return [];
    const since = Date.now() - PRESENCE_TIMEOUT_MS;
    return this.attempts.filter(
      (a) => a.storyId === story.id && a.startedAt === null && a.lastSeenAt > since,
    );
  }

  private waitingRoom(story: StoryResponse): WaitingRoomResponse {
    const students = this.waiting(story).map((a) => ({
      attemptId: a.id,
      studentName: a.studentName,
      joinedAt: a.joinedAt,
    }));
    return { storyId: story.id, open: story.open, waitingCount: students.length, students };
  }

  private findAttempt(story: StoryResponse, attemptId: number): FakeAttempt {
    return (
      this.attempts.find((a) => a.id === attemptId && a.storyId === story.id) ??
      fail(404, `No existe la participación ${attemptId}`)
    );
  }

  private status(attempt: FakeAttempt, story: StoryResponse): AttemptStatusResponse {
    return {
      attemptId: attempt.id,
      studentName: attempt.studentName,
      open: story.open,
      closesAt: story.closesAt,
    };
  }

  private join(accessCode: string, { studentName }: AttemptJoinRequest): AttemptStatusResponse {
    const story = this.openOrWaiting(accessCode);
    const now = new Date();
    const attempt: FakeAttempt = {
      id: this.id(),
      storyId: story.id,
      studentName: studentName.trim(),
      finished: false,
      correctCount: 0,
      score: 0,
      timeUp: false,
      joinedAt: now.toISOString(),
      lastSeenAt: now.getTime(),
      startedAt: null,
      finishedAt: null,
      answers: [],
      consultedWords: [],
    };
    this.attempts.push(attempt);
    return this.status(attempt, story);
  }

  private heartbeat(accessCode: string, attemptId: number): AttemptStatusResponse {
    const story = this.openOrWaiting(accessCode);
    const attempt = this.findAttempt(story, attemptId);
    attempt.lastSeenAt = Date.now();
    return this.status(attempt, story);
  }

  private startAttempt(accessCode: string, attemptId: number): AttemptStartResponse {
    const story = this.openOrWaiting(accessCode);
    if (!story.open) fail(410, STORY_CLOSED);
    const attempt = this.findAttempt(story, attemptId);
    if (attempt.finished) fail(409, 'Ya enviaste tus respuestas');
    attempt.startedAt ??= new Date().toISOString();
    return {
      attemptId: attempt.id,
      studentName: attempt.studentName,
      story: {
        title: story.title,
        mode: story.mode,
        coverUrl: story.cover?.url ?? null,
        closesAt: story.closesAt,
        questions: story.questions.map((q) => ({
          ...q,
          options: q.options.map((o) => ({ ...o, correct: null })),
        })),
      },
      answeredQuestionIds: attempt.answers.map((a) => a.questionId),
    };
  }

  private answer(accessCode: string, attemptId: number, request: AnswerSubmitRequest): null {
    const story = this.byCode(accessCode);
    if (!story.open) fail(410, STORY_CLOSED);
    const attempt = this.findAttempt(story, attemptId);
    if (attempt.startedAt === null) fail(409, 'Aún no has empezado la historia');
    if (attempt.finished) fail(409, 'Ya enviaste tus respuestas');
    const question =
      story.questions.find((q) => q.id === request.questionId) ??
      fail(400, `La pregunta ${request.questionId} no es de esta historia`);
    if (request.optionId !== null && !question.options.some((o) => o.id === request.optionId)) {
      fail(400, `La respuesta ${request.optionId} no corresponde a la pregunta ${question.id}`);
    }
    if (attempt.answers.some((a) => a.questionId === question.id)) return null; // reintento
    attempt.answers.push({ questionId: question.id, optionId: request.optionId });
    request.consultedWords.forEach(({ word, count }) => {
      const found = attempt.consultedWords.find((w) => w.word === word);
      if (found) found.count += count;
      else attempt.consultedWords.push({ word, count });
    });
    return null;
  }

  /** Puntaje con lo respondido; lo que falta queda vacío y no suma. */
  private finalize(attempt: FakeAttempt, story: StoryResponse, timeUp: boolean): void {
    if (attempt.finished) return;
    const correct = attempt.answers.filter((answer) =>
      story.questions
        .find((q) => q.id === answer.questionId)
        ?.options.some((o) => o.id === answer.optionId && o.correct),
    ).length;
    Object.assign(attempt, {
      finished: true,
      correctCount: correct,
      score: round1((correct * MAX_SCORE) / story.questions.length),
      timeUp,
      finishedAt: new Date().toISOString(),
    });
  }

  private finishAttempt(accessCode: string, attemptId: number) {
    const story = this.byCode(accessCode);
    const attempt = this.findAttempt(story, attemptId);
    if (attempt.startedAt === null) fail(409, 'Aún no has empezado la historia');
    this.finalize(attempt, story, !story.open);
    const total = story.questions.length;
    const answered = attempt.answers.filter((a) => a.optionId !== null).length;
    return {
      attemptId,
      studentName: attempt.studentName,
      correctCount: attempt.correctCount,
      incorrectCount: answered - attempt.correctCount,
      unansweredCount: total - answered,
      totalQuestions: total,
      score: attempt.score,
      maxScore: MAX_SCORE,
      timeUp: attempt.timeUp,
    };
  }

  private id(): number {
    return this.nextId++;
  }
}

/** Responde todo `/api/**` desde {@link FakeBackend}; el resto sigue su curso. */
export const fakeBackendInterceptor: HttpInterceptorFn = (req, next) =>
  req.url.startsWith('/api/') ? inject(FakeBackend).handle(req) : next(req);

/** HttpClient con los interceptores reales + el backend falso al final de la cadena. */
export function provideFakeBackend(): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideHttpClient(withInterceptors([...API_INTERCEPTORS, fakeBackendInterceptor])),
  ]);
}
