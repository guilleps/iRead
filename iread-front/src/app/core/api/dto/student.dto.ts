import { ApiStoryMode } from '../api-enums';
import { ConsultedWordResponse, QuestionResponse } from './story.dto';

export interface StoryAccessRequest {
  /** 7 dígitos. */
  accessCode: string;
}

export interface StoryAccessResponse {
  title: string;
  mode: ApiStoryMode;
  coverUrl: string | null;
  questionCount: number;
  open: boolean;
  closesAt: string | null;
}

export interface AttemptJoinRequest {
  studentName: string;
}

/** Respuesta al entrar a la sala de espera y a cada señal de vida. */
export interface AttemptStatusResponse {
  attemptId: number;
  studentName: string;
  open: boolean;
  closesAt: string | null;
}

export interface StudentStoryResponse {
  title: string;
  mode: ApiStoryMode;
  coverUrl: string | null;
  closesAt: string | null;
  questions: QuestionResponse[];
}

export interface AttemptStartResponse {
  attemptId: number;
  studentName: string;
  story: StudentStoryResponse;
  /** Preguntas ya respondidas (para retomar al recargar la página). */
  answeredQuestionIds: number[];
}

export type ConsultedWordRequest = ConsultedWordResponse;

/** Respuesta a una pregunta, enviada en cuanto el estudiante la da. */
export interface AnswerSubmitRequest {
  questionId: number;
  optionId: number | null;
  consultedWords: ConsultedWordRequest[];
}

export interface AttemptResultResponse {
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
