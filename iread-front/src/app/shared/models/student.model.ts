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

/** Participación registrada en el backend. */
export interface Attempt {
  attemptId: number;
  studentName: string;
  story: StudentStory;
}

export interface AttemptAnswer {
  questionId: number;
  /** `null` = no respondió (se le acabó el tiempo de la pregunta). */
  optionId: number | null;
}

export interface AttemptSubmission {
  answers: AttemptAnswer[];
  consultedWords: ConsultedWord[];
  /** La historia cerró antes de que terminara. */
  timeUp: boolean;
}

/** Puntaje calculado por el backend. */
export interface AttemptResult {
  attemptId: number;
  studentName: string;
  correctCount: number;
  incorrectCount: number;
  totalQuestions: number;
  score: number;
  maxScore: number;
  timeUp: boolean;
}
