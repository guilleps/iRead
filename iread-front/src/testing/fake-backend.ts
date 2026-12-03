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
  StoryResponse,
  StoryResultsResponse,
  StorySummaryResponse,
} from '../app/core/api/dto/story.dto';
import { AttemptFinishRequest } from '../app/core/api/dto/student.dto';
import { TeacherProfileRequest, TeacherResponse } from '../app/core/api/dto/teacher.dto';
import { AuthSession } from '../app/core/auth/auth-session';
import { toTeacherProfile } from '../app/core/api/mappers/teacher.mapper';

const HOUR_MS = 3_600_000;
const MAX_SCORE = 20;
const SUBMISSION_GRACE_MS = 2 * 60_000;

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
  startedAt: string;
  finishedAt: string | null;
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
  accessWord: string;
  mode?: ApiStoryMode;
  durationHours?: number;
  questions?: SeedQuestion[];
  /** Iniciada (abierta) al sembrarla. */
  started?: boolean;
  /** Con portada (subida por el docente). */
  withCover?: boolean;
}

class ApiFailure {
  constructor(
    readonly status: number,
    readonly detail: string,
    readonly errors?: Record<string, string>,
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
      accessWord: seed.accessWord,
      mode: seed.mode ?? 'IMAGES',
      coverMediaId: cover?.id ?? null,
      durationHours: seed.durationHours ?? 24,
      questions: questions.map((q) => ({
        questionText: q.questionText,
        mediaId: null,
        options: q.options.map((text, i) => ({ text, correct: i === (q.correct ?? 0) })),
        vocabulary: q.vocabulary ?? [],
      })),
    });
    this.stories.push({ teacherId: teacher.id, story });
    if (seed.started) this.start(story);
    return story;
  }

  findStory(id: number): StoryResponse | undefined {
    return this.stories.find((s) => s.story.id === id)?.story;
  }

  findStoryByAccessWord(accessWord: string): StoryResponse | undefined {
    const key = accessWord.trim().toLowerCase();
    return this.stories.find((s) => s.story.accessWord.toLowerCase() === key)?.story;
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
            headers: new HttpHeaders({ 'Content-Type': 'application/problem+json' }),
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
      case !!(match = m(/^\/api\/stories\/(\d+)(\/\w+)?$/)):
        return this.storyAction(req, Number(match![1]), match![2] ?? '');

      // Estudiantes
      case req.method === 'POST' && path === '/api/student/access':
        return [200, this.access((body as { accessWord: string }).accessWord)];
      case req.method === 'POST' && !!(match = m(/^\/api\/student\/stories\/([^/]+)\/attempts$/)):
        return [201, this.startAttempt(decodeURIComponent(match![1]), body)];
      case req.method === 'POST' &&
        !!(match = m(/^\/api\/student\/stories\/([^/]+)\/attempts\/(\d+)\/finish$/)):
        return [200, this.finishAttempt(decodeURIComponent(match![1]), Number(match![2]), body)];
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
        if (this.attempts.some((a) => a.storyId === id)) {
          fail(409, 'La historia ya tiene respuestas de estudiantes');
        }
        const request = req.body as StoryRequest;
        this.ensureAccessWordFree(request.accessWord, id);
        entry.story = { ...this.buildStory(teacher.id, request), id, createdAt: story.createdAt };
        return [200, entry.story];
      }
      case 'DELETE ':
        this.stories.splice(this.stories.indexOf(entry), 1);
        return [204, null];
      case 'POST /start':
        if (!story.open) this.start(story);
        return [200, story];
      case 'POST /close':
        story.active = false;
        story.open = false;
        story.closesAt = new Date().toISOString();
        return [200, this.results(story)];
      case 'GET /results':
        return [200, this.results(story)];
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
        accessWord: story.accessWord,
        mode: story.mode,
        coverUrl: story.cover?.url ?? null,
        durationHours: story.durationHours,
        active: story.active,
        open: story.open,
        closesAt: story.closesAt,
        questionCount: story.questions.length,
        studentCount: this.attempts.filter((a) => a.storyId === story.id).length,
        createdAt: story.createdAt,
      }))
      .reverse();
  }

  private create(teacher: FakeTeacher, request: StoryRequest): StoryResponse {
    this.validate(request);
    this.ensureAccessWordFree(request.accessWord);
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

  private ensureAccessWordFree(accessWord: string, exceptId?: number): void {
    const taken = this.findStoryByAccessWord(accessWord);
    if (taken && taken.id !== exceptId) fail(409, 'La palabra de acceso ya está en uso');
  }

  private buildStory(teacherId: number, request: StoryRequest): StoryResponse {
    const now = new Date().toISOString();
    return {
      id: this.id(),
      title: request.title,
      accessWord: request.accessWord,
      mode: request.mode,
      cover: this.mediaById(request.coverMediaId),
      durationHours: request.durationHours,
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

  private start(story: StoryResponse): void {
    const now = Date.now();
    story.active = true;
    story.open = true;
    story.startedAt = new Date(now).toISOString();
    story.closesAt = new Date(now + story.durationHours * HOUR_MS).toISOString();
  }

  private results(story: StoryResponse): StoryResultsResponse {
    const attempts = this.attempts.filter((a) => a.storyId === story.id);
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
        startedAt: a.startedAt,
        finishedAt: a.finishedAt,
        consultedWords: a.consultedWords,
      })),
      mostConsultedWords: [...words]
        .map(([word, count]) => ({ word, count }))
        .sort((a, b) => b.count - a.count),
    };
  }

  // --- Estudiantes ------------------------------------------------------------------

  private access(accessWord: string) {
    const story = this.openOrWaiting(accessWord);
    return {
      title: story.title,
      mode: story.mode,
      coverUrl: story.cover?.url ?? null,
      questionCount: story.questions.length,
      open: story.open,
      closesAt: story.closesAt,
    };
  }

  private openOrWaiting(accessWord: string): StoryResponse {
    const story =
      this.findStoryByAccessWord(accessWord) ??
      fail(404, 'El código no corresponde a ninguna historia');
    if (!story.open && story.startedAt !== null) {
      fail(410, 'Esta historia no está disponible. Pídele a tu docente un nuevo código.');
    }
    return story;
  }

  private startAttempt(accessWord: string, { studentName }: { studentName: string }) {
    const story = this.openOrWaiting(accessWord);
    if (!story.open)
      fail(410, 'Esta historia no está disponible. Pídele a tu docente un nuevo código.');
    const attempt: FakeAttempt = {
      id: this.id(),
      storyId: story.id,
      studentName,
      finished: false,
      correctCount: 0,
      score: 0,
      timeUp: false,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      consultedWords: [],
    };
    this.attempts.push(attempt);
    return {
      attemptId: attempt.id,
      studentName,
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
    };
  }

  private finishAttempt(accessWord: string, attemptId: number, request: AttemptFinishRequest) {
    const story =
      this.findStoryByAccessWord(accessWord) ??
      fail(404, 'El código no corresponde a ninguna historia');
    const attempt =
      this.attempts.find((a) => a.id === attemptId && a.storyId === story.id) ??
      fail(404, `No existe la participación ${attemptId}`);
    if (attempt.finished) fail(409, 'Ya enviaste tus respuestas');
    if (!story.closesAt || Date.now() > Date.parse(story.closesAt) + SUBMISSION_GRACE_MS) {
      fail(410, 'Esta historia no está disponible. Pídele a tu docente un nuevo código.');
    }

    const total = story.questions.length;
    const correct = request.answers.filter((answer) =>
      story.questions
        .find((q) => q.id === answer.questionId)
        ?.options.some((o) => o.id === answer.optionId && o.correct),
    ).length;
    Object.assign(attempt, {
      finished: true,
      correctCount: correct,
      score: round1((correct * MAX_SCORE) / total),
      timeUp: request.timeUp,
      finishedAt: new Date().toISOString(),
      consultedWords: request.consultedWords,
    });
    return {
      attemptId,
      studentName: attempt.studentName,
      correctCount: correct,
      incorrectCount: total - correct,
      totalQuestions: total,
      score: attempt.score,
      maxScore: MAX_SCORE,
      timeUp: request.timeUp,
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
