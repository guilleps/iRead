import { StoryMedia } from '../../../shared/models/story.model';
import { fromApiMediaKind } from '../api-enums';
import { MediaResponse } from '../dto/media.dto';

export const toStoryMedia = (dto: MediaResponse): StoryMedia => ({
  id: dto.id,
  kind: fromApiMediaKind(dto.kind),
  url: dto.url,
});

export const toOptionalMedia = (dto: MediaResponse | null): StoryMedia | null =>
  dto ? toStoryMedia(dto) : null;
