/** Cómo se cuenta la historia: con una imagen o un video por pregunta. */
export type StoryMode = 'images' | 'videos';
export type MediaKind = 'image' | 'video';

/**
 * Momento de la sesión de la historia:
 * - `not-started`: nunca se preparó una sesión (aún no tiene código).
 * - `waiting`: tiene código y los estudiantes esperan a que el docente la inicie.
 * - `open`: los estudiantes responden.
 * - `closed`: la sesión terminó (por tiempo o porque el docente la cerró).
 */
export type StoryStatus = 'not-started' | 'waiting' | 'open' | 'closed';

/** Dígitos del código de acceso que genera el backend en cada sesión. */
export const ACCESS_CODE_LENGTH = 7;

/** Hasta cuándo queda abierta una sesión: una duración desde ahora o una fecha y hora. */
export type Availability =
  { kind: 'duration'; minutes: number } | { kind: 'until'; closesAt: Date };

/** Portada que se muestra cuando la historia no tiene una. */
export const DEFAULT_COVER = 'assets/default_image.webp';

/** Archivo subido al backend (`media_file`). */
export interface StoryMedia {
  id: number;
  kind: MediaKind;
  /** URL pública desde donde se sirve el archivo. */
  url: string;
}

export interface QuizOption {
  /** Solo existe en las opciones ya guardadas. */
  id?: number;
  text: string;
  correct: boolean;
}

export interface VocabularyEntry {
  word: string;
  meaning: string;
}

/** Pregunta tal como la ve y edita el docente (incluye la respuesta correcta). */
export interface QuizQuestion {
  /** Solo existe en las preguntas ya guardadas. */
  id?: number;
  /** Imagen o clip de video que muestra esta parte de la historia. */
  media: StoryMedia | null;
  questionText: string;
  options: QuizOption[];
  vocabulary: VocabularyEntry[];
}

/** Fila de "Mis historias". */
export interface StorySummary {
  id: number;
  title: string;
  /** Código de la sesión actual o de la última (`null` si nunca se preparó una). */
  accessCode: string | null;
  status: StoryStatus;
  mode: StoryMode;
  /** `null` = sin portada (se usa {@link DEFAULT_COVER}). */
  coverUrl: string | null;
  active: boolean;
  /** Los estudiantes pueden responderla ahora mismo. */
  open: boolean;
  /** Cuándo cierra o cerró (ISO); `null` si nunca se inició. */
  closesAt: string | null;
  questionCount: number;
  /** Estudiantes que empezaron a responder. */
  studentCount: number;
  /** Estudiantes en la sala de espera ahora mismo. */
  waitingCount: number;
  createdAt: string;
}

/** Historia completa del docente. */
export interface Story {
  id: number;
  title: string;
  /** Código de la sesión actual o de la última (`null` si nunca se preparó una). */
  accessCode: string | null;
  status: StoryStatus;
  mode: StoryMode;
  cover: StoryMedia | null;
  active: boolean;
  open: boolean;
  startedAt: string | null;
  closesAt: string | null;
  createdAt: string;
  updatedAt: string;
  questions: QuizQuestion[];
}

/**
 * Lo que el docente guarda al crear o editar una historia.
 * El código de acceso y la disponibilidad se eligen al iniciar cada sesión.
 */
export interface StoryDraft {
  title: string;
  mode: StoryMode;
  cover: StoryMedia | null;
  questions: QuizQuestion[];
}

export interface WaitingStudent {
  attemptId: number;
  studentName: string;
  joinedAt: string;
}

/** Quiénes esperan a que el docente inicie la historia (por orden de llegada). */
export interface WaitingRoom {
  storyId: number;
  open: boolean;
  waitingCount: number;
  students: WaitingStudent[];
}

export interface ConsultedWord {
  word: string;
  count: number;
}

export interface StudentResult {
  attemptId: number;
  studentName: string;
  /** Envió sus respuestas (si no, sigue respondiendo o abandonó). */
  finished: boolean;
  correctCount: number;
  totalQuestions: number;
  /** Puntaje sobre {@link StoryResults.maxScore} (0 mientras no termine). */
  score: number;
  timeUp: boolean;
  startedAt: string;
  finishedAt: string | null;
  consultedWords: ConsultedWord[];
}

/** Resultados de una historia para el docente. */
export interface StoryResults {
  storyId: number;
  title: string;
  open: boolean;
  closesAt: string | null;
  totalQuestions: number;
  maxScore: number;
  totalStudents: number;
  finishedStudents: number;
  /** `null` si nadie terminó todavía. */
  averageScore: number | null;
  students: StudentResult[];
  mostConsultedWords: ConsultedWord[];
}
