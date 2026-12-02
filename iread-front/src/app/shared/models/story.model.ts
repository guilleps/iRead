/** Cómo se cuenta la historia: con una imagen o un video por pregunta. */
export type StoryMode = 'images' | 'videos';

export interface StoryMedia {
  kind: 'image' | 'video';
  /** URL servida por el servidor de medios (o un asset estático). */
  url: string;
}

export interface Story {
  id: number;
  title: string;
  accessWord: string;
  dateCreation: string;
  imgPreview: string;
  active: boolean;
  mode?: StoryMode;
  /** Horas que la historia queda abierta desde que el docente la inicia (1–48). */
  durationHours?: number;
  /** Cuándo cierra la historia en curso (ISO); se fija al iniciarla. */
  closesAt?: string | null;
  /** Preguntas creadas en el editor (las historias de ejemplo no las tienen). */
  questions?: QuizQuestion[];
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
  /** Imagen o clip de video que muestra esta parte de la historia. */
  media: StoryMedia | null;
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
