export interface TeacherProfile {
  name: string;
  surname: string;
  email: string;
  /** Institución educativa donde enseña (vacío si es independiente). */
  institution: string;
  independent: boolean;
  /** Foto como data URL (JPEG 256×256) o `null` si no tiene. */
  photo: string | null;
}

export interface TeacherRegistration {
  name: string;
  surname: string;
  email: string;
}
