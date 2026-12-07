import { ConsultedWord, StoryMedia, StoryMode, VocabularyEntry } from './story.model';

/** Lo que el estudiante ve al validar el código. */
export interface StoryAccess {
  title: string;
  mode: StoryMode;
  coverUrl: string | null;
  questionCount: number;
  /** `false`: el docente aún no la inicia (el estudiante espera). */
  open: boolean;
  closesAt: string | null;
}

/** Opción sin revelar si es la correcta. */
export interface StudentOption {
  id: number;
  text: string;
}

export interface StudentQuestion {
  id: number;
  media: StoryMedia | null;
  questionText: string;
  options: StudentOption[];
  vocabulary: VocabularyEntry[];
}

/** Historia tal como la recibe el estudiante al empezar a responder. */
export interface StudentStory {
  title: string;
  mode: StoryMode;
  coverUrl: string | null;
  closesAt: string | null;
  questions: StudentQuestion[];
}

/** Participación en la sala de espera (aún sin preguntas). */
export interface AttemptStatus {
  attemptId: number;
  studentName: string;
  /** `true`: el docente ya inició la historia y puede pedir sus preguntas. */
  open: boolean;
  closesAt: string | null;
}

/** Participación con las preguntas de la historia (ya empezó a responder). */
export interface Attempt {
  attemptId: number;
  studentName: string;
  story: StudentStory;
  /** Preguntas ya respondidas, en orden: al recargar se retoma desde la siguiente. */
  answeredQuestionIds: number[];
}

/** Respuesta a una pregunta; se guarda en el backend en cuanto se da. */
export interface AttemptAnswer {
  questionId: number;
  /** `null` = no respondió (se le acabó el tiempo de la pregunta). */
  optionId: number | null;
  /** Palabras de ayuda que consultó en esta pregunta. */
  consultedWords: ConsultedWord[];
}

/**
 * Puntaje calculado por el backend. Las preguntas sin responder (por tiempo o porque la
 * historia cerró) quedan vacías y no suman.
 */
export interface AttemptResult {
  attemptId: number;
  studentName: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  totalQuestions: number;
  score: number;
  maxScore: number;
  timeUp: boolean;
}
