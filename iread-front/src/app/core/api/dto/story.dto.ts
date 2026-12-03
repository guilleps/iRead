import { ApiStoryMode } from '../api-enums';
import { MediaResponse } from './media.dto';

// --- Peticiones ---------------------------------------------------------------

export interface OptionRequest {
  text: string;
  correct: boolean;
}

export interface VocabularyRequest {
  word: string;
  meaning: string;
}

export interface QuestionRequest {
  questionText: string;
  mediaId: number | null;
  options: OptionRequest[];
  vocabulary: VocabularyRequest[];
}

export interface StoryRequest {
  title: string;
  accessWord: string;
  mode: ApiStoryMode;
  coverMediaId: number | null;
  durationHours: number;
  questions: QuestionRequest[];
}

// --- Respuestas ---------------------------------------------------------------

export interface OptionResponse {
  id: number;
  text: string;
  /** `null` en la vista del estudiante. */
  correct: boolean | null;
}

export interface VocabularyResponse {
  word: string;
  meaning: string;
}

export interface QuestionResponse {
  id: number;
  position: number;
  questionText: string;
  media: MediaResponse | null;
  options: OptionResponse[];
  vocabulary: VocabularyResponse[];
}

export interface StoryResponse {
  id: number;
  title: string;
  accessWord: string;
  mode: ApiStoryMode;
  cover: MediaResponse | null;
  durationHours: number;
  active: boolean;
  open: boolean;
  startedAt: string | null;
  closesAt: string | null;
  createdAt: string;
  updatedAt: string;
  questions: QuestionResponse[];
}

export interface StorySummaryResponse {
  id: number;
  title: string;
  accessWord: string;
  mode: ApiStoryMode;
  coverUrl: string | null;
  durationHours: number;
  active: boolean;
  open: boolean;
  closesAt: string | null;
  questionCount: number;
  studentCount: number;
  createdAt: string;
}

export interface ConsultedWordResponse {
  word: string;
  count: number;
}

export interface StudentResultResponse {
  attemptId: number;
  studentName: string;
  finished: boolean;
  correctCount: number;
  totalQuestions: number;
  score: number;
  timeUp: boolean;
  startedAt: string;
  finishedAt: string | null;
  consultedWords: ConsultedWordResponse[];
}

export interface StoryResultsResponse {
  storyId: number;
  title: string;
  open: boolean;
  closesAt: string | null;
  totalQuestions: number;
  maxScore: number;
  totalStudents: number;
  finishedStudents: number;
  averageScore: number | null;
  students: StudentResultResponse[];
  mostConsultedWords: ConsultedWordResponse[];
}
