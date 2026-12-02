export interface Story {
  id: number;
  title: string;
  accessWord: string;
  dateCreation: string;
  imgPreview: string;
  active: boolean;
}

export interface QuizOption {
  text: string;
  correct: boolean;
}

export interface VocabularyEntry {
  word: string;
  meaning: string;
}

export interface QuizQuestion {
  /** Imagen (lienzo) asociada a la pregunta. */
  canvas: string;
  questionText: string;
  options: QuizOption[];
  vocabulary: VocabularyEntry[];
}

export interface ConsultedWord {
  word: string;
  count: number;
}

export interface StudentResult {
  name: string;
  score: number;
  consultedWords: ConsultedWord[];
}
