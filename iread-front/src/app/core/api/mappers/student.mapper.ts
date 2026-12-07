import {
  Attempt,
  AttemptAnswer,
  AttemptResult,
  AttemptStatus,
  StoryAccess,
  StudentQuestion,
} from '../../../shared/models/student.model';
import { fromApiStoryMode } from '../api-enums';
import { QuestionResponse } from '../dto/story.dto';
import {
  AnswerSubmitRequest,
  AttemptResultResponse,
  AttemptStartResponse,
  AttemptStatusResponse,
  StoryAccessResponse,
} from '../dto/student.dto';
import { toOptionalMedia } from './media.mapper';

export const toStoryAccess = (dto: StoryAccessResponse): StoryAccess => ({
  ...dto,
  mode: fromApiStoryMode(dto.mode),
});

export const toAttemptStatus = (dto: AttemptStatusResponse): AttemptStatus => ({ ...dto });

const toStudentQuestion = (dto: QuestionResponse): StudentQuestion => ({
  id: dto.id,
  media: toOptionalMedia(dto.media),
  questionText: dto.questionText,
  // El backend no revela la correcta al estudiante: solo id y texto.
  options: dto.options.map((o) => ({ id: o.id, text: o.text })),
  vocabulary: dto.vocabulary.map((v) => ({ word: v.word, meaning: v.meaning })),
});

export const toAttempt = (dto: AttemptStartResponse): Attempt => ({
  attemptId: dto.attemptId,
  studentName: dto.studentName,
  story: {
    title: dto.story.title,
    mode: fromApiStoryMode(dto.story.mode),
    coverUrl: dto.story.coverUrl,
    closesAt: dto.story.closesAt,
    questions: [...dto.story.questions]
      .sort((a, b) => a.position - b.position)
      .map(toStudentQuestion),
  },
  answeredQuestionIds: [...dto.answeredQuestionIds],
});

export const toAnswerRequest = (answer: AttemptAnswer): AnswerSubmitRequest => ({
  questionId: answer.questionId,
  optionId: answer.optionId,
  consultedWords: answer.consultedWords.map((w) => ({ word: w.word, count: w.count })),
});

export const toAttemptResult = (dto: AttemptResultResponse): AttemptResult => ({ ...dto });
