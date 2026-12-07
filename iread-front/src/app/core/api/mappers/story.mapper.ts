import {
  ConsultedWord,
  QuizQuestion,
  Story,
  Availability,
  StoryDraft,
  StoryResults,
  StorySummary,
  WaitingRoom,
} from '../../../shared/models/story.model';
import { fromApiStoryMode, fromApiStoryStatus, toApiStoryMode } from '../api-enums';
import {
  ConsultedWordResponse,
  QuestionRequest,
  QuestionResponse,
  StartStoryRequest,
  StoryRequest,
  StoryResponse,
  StoryResultsResponse,
  StorySummaryResponse,
  WaitingRoomResponse,
} from '../dto/story.dto';
import { toOptionalMedia } from './media.mapper';

// --- Respuestas → dominio -----------------------------------------------------

const toQuizQuestion = (dto: QuestionResponse): QuizQuestion => ({
  id: dto.id,
  media: toOptionalMedia(dto.media),
  questionText: dto.questionText,
  options: dto.options.map((o) => ({ id: o.id, text: o.text, correct: o.correct === true })),
  vocabulary: dto.vocabulary.map((v) => ({ word: v.word, meaning: v.meaning })),
});

export const toStory = (dto: StoryResponse): Story => ({
  id: dto.id,
  title: dto.title,
  accessCode: dto.accessCode,
  status: fromApiStoryStatus(dto.status),
  mode: fromApiStoryMode(dto.mode),
  cover: toOptionalMedia(dto.cover),
  active: dto.active,
  open: dto.open,
  startedAt: dto.startedAt,
  closesAt: dto.closesAt,
  createdAt: dto.createdAt,
  updatedAt: dto.updatedAt,
  questions: [...dto.questions].sort((a, b) => a.position - b.position).map(toQuizQuestion),
});

export const toStorySummary = (dto: StorySummaryResponse): StorySummary => ({
  ...dto,
  status: fromApiStoryStatus(dto.status),
  mode: fromApiStoryMode(dto.mode),
});

export const toWaitingRoom = (dto: WaitingRoomResponse): WaitingRoom => ({
  storyId: dto.storyId,
  open: dto.open,
  waitingCount: dto.waitingCount,
  students: dto.students.map((s) => ({ ...s })),
});

const toConsultedWord = (dto: ConsultedWordResponse): ConsultedWord => ({
  word: dto.word,
  count: dto.count,
});

export const toStoryResults = (dto: StoryResultsResponse): StoryResults => ({
  ...dto,
  students: dto.students.map((s) => ({
    ...s,
    consultedWords: s.consultedWords.map(toConsultedWord),
  })),
  mostConsultedWords: dto.mostConsultedWords.map(toConsultedWord),
});

// --- Dominio → petición -------------------------------------------------------

const hasText = (value: string) => value.trim().length > 0;

const toQuestionRequest = (question: QuizQuestion): QuestionRequest => ({
  questionText: question.questionText.trim(),
  mediaId: question.media?.id ?? null,
  options: question.options.map((o) => ({ text: o.text.trim(), correct: o.correct })),
  // Las ayudas a medio escribir no se envían.
  vocabulary: question.vocabulary
    .filter((v) => hasText(v.word) && hasText(v.meaning))
    .map((v) => ({ word: v.word.trim(), meaning: v.meaning.trim() })),
});

export const toStoryRequest = (draft: StoryDraft): StoryRequest => ({
  title: draft.title.trim(),
  mode: toApiStoryMode(draft.mode),
  coverMediaId: draft.cover?.id ?? null,
  questions: draft.questions.map(toQuestionRequest),
});

export const toStartStoryRequest = (availability: Availability): StartStoryRequest =>
  availability.kind === 'duration'
    ? { durationMinutes: availability.minutes }
    : { closesAt: availability.closesAt.toISOString() };
