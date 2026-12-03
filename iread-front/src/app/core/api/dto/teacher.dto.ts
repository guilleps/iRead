export interface TeacherResponse {
  id: number;
  name: string;
  surname: string;
  fullName: string;
  email: string;
  institution: string | null;
  independent: boolean;
  photoUrl: string | null;
  photoMediaId: number | null;
  newsletter: boolean;
  role: string;
  enabled: boolean;
  termsAcceptedAt: string | null;
  createdAt: string;
}

export interface TeacherProfileRequest {
  name: string;
  surname: string;
  institution: string | null;
  independent: boolean;
  /** Imagen subida con POST /api/media; el backend borra la anterior si ya no se usa. */
  photoMediaId: number | null;
  newsletter: boolean;
}
