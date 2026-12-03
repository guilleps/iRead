export interface TeacherProfile {
  id: number;
  name: string;
  surname: string;
  email: string;
  /** Institución educativa donde enseña (vacío si es independiente). */
  institution: string;
  independent: boolean;
  /** URL pública de la foto o `null` si no tiene. */
  photoUrl: string | null;
  /** Archivo (`media_file`) de la foto. */
  photoMediaId: number | null;
  newsletter: boolean;
}

/** Datos editables en "Mi perfil" (la foto se indica por el id del archivo subido). */
export type TeacherProfileChanges = Pick<
  TeacherProfile,
  'name' | 'surname' | 'institution' | 'independent' | 'photoMediaId' | 'newsletter'
>;

export interface TeacherRegistration {
  name: string;
  surname: string;
  email: string;
  password: string;
  acceptTerms: boolean;
  newsletter: boolean;
}

export interface Credentials {
  email: string;
  password: string;
}
