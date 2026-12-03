import { ApiStoryMode } from '../api-enums';
import { ConsultedWordResponse, QuestionResponse } from './story.dto';

export interface StoryAccessRequest {
  accessWord: string;
}

export interface StoryAccessResponse {
  title: string;
  mode: ApiStoryMode;
  coverUrl: string | null;
  questionCount: number;
  open: boolean;
  closesAt: string | null;
}

export interface AttemptStartRequest {
  studentName: string;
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
}

export interface AnswerRequest {
  questionId: number;
  optionId: number | null;
}

export type ConsultedWordRequest = ConsultedWordResponse;

export interface AttemptFinishRequest {
  answers: AnswerRequest[];
  consultedWords: ConsultedWordRequest[];
  timeUp: boolean;
}

export interface AttemptResultResponse {
  attemptId: number;
  studentName: string;
  correctCount: number;
  incorrectCount: number;
  totalQuestions: number;
  score: number;
  maxScore: number;
  timeUp: boolean;
}
