import { MediaKind, StoryMode, StoryStatus } from '../../shared/models/story.model';

/**
 * Valores tal como los envía y recibe el backend (iread-back usa los nombres de sus enums Java).
 * La UI sigue trabajando con sus propios valores ('images', 'video'...); la conversión ocurre
 * solo aquí, al armar o leer las peticiones HTTP.
 */
export type ApiStoryMode = 'IMAGES' | 'VIDEOS';
export type ApiMediaKind = 'IMAGE' | 'VIDEO';
export type ApiStoryStatus = 'NOT_STARTED' | 'WAITING' | 'OPEN' | 'CLOSED';

const STORY_MODE_TO_API = { images: 'IMAGES', videos: 'VIDEOS' } as const satisfies Record<
  StoryMode,
  ApiStoryMode
>;
const MEDIA_KIND_TO_API = { image: 'IMAGE', video: 'VIDEO' } as const satisfies Record<
  MediaKind,
  ApiMediaKind
>;

const STORY_STATUS_TO_API = {
  'not-started': 'NOT_STARTED',
  waiting: 'WAITING',
  open: 'OPEN',
  closed: 'CLOSED',
} as const satisfies Record<StoryStatus, ApiStoryStatus>;

export const fromApiStoryStatus = (status: ApiStoryStatus): StoryStatus =>
  invert(STORY_STATUS_TO_API, status);

export const toApiStoryMode = (mode: StoryMode): ApiStoryMode => STORY_MODE_TO_API[mode];
export const fromApiStoryMode = (mode: ApiStoryMode): StoryMode => invert(STORY_MODE_TO_API, mode);

export const toApiMediaKind = (kind: MediaKind): ApiMediaKind => MEDIA_KIND_TO_API[kind];
export const fromApiMediaKind = (kind: ApiMediaKind): MediaKind => invert(MEDIA_KIND_TO_API, kind);

function invert<K extends string, V extends string>(map: Record<K, V>, value: V): K {
  const key = (Object.keys(map) as K[]).find((k) => map[k] === value);
  if (key === undefined) throw new Error(`Valor desconocido del backend: ${value}`);
  return key;
}
