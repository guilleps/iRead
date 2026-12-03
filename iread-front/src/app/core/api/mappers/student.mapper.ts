import {
  Attempt,
  AttemptResult,
  AttemptSubmission,
  StoryAccess,
  StudentQuestion,
} from '../../../shared/models/student.model';
import { fromApiStoryMode } from '../api-enums';
import { QuestionResponse } from '../dto/story.dto';
import {
  AttemptFinishRequest,
  AttemptResultResponse,
  AttemptStartResponse,
  StoryAccessResponse,
} from '../dto/student.dto';
import { toOptionalMedia } from './media.mapper';

export const toStoryAccess = (dto: StoryAccessResponse): StoryAccess => ({
  ...dto,
  mode: fromApiStoryMode(dto.mode),
});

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
});

export const toAttemptFinishRequest = (submission: AttemptSubmission): AttemptFinishRequest => ({
  answers: submission.answers.map((a) => ({ questionId: a.questionId, optionId: a.optionId })),
  consultedWords: submission.consultedWords.map((w) => ({ word: w.word, count: w.count })),
  timeUp: submission.timeUp,
});

export const toAttemptResult = (dto: AttemptResultResponse): AttemptResult => ({ ...dto });
