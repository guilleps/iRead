import { ApiMediaKind } from '../api-enums';

export interface MediaResponse {
  id: number;
  kind: ApiMediaKind;
  url: string;
  mimeType: string;
  sizeBytes: number;
}
