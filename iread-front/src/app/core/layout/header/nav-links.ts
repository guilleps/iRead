import { URLS } from '../../routing/app-paths';

export interface NavLink {
  label: string;
  link: string;
}

/** Configuración del header; se declara en `data` de cada ruta con `withHeader()`. */
export interface HeaderConfig {
  links?: NavLink[];
  /** Texto pequeño a la izquierda del CTA (solo escritorio). */
  hint?: string;
  cta?: NavLink;
}

export const PUBLIC_LINKS: NavLink[] = [
  { label: 'Únete y crea', link: URLS.auth.join },
  { label: 'Soy estudiante', link: URLS.student.access },
];

export const TEACHER_LINKS: NavLink[] = [
  { label: 'Crea', link: URLS.teacher.dashboard },
  { label: 'Mis Historias', link: URLS.teacher.stories },
];

/** Atajo tipado para `data: { header: ... }` en la configuración de rutas. */
export const withHeader = (header: HeaderConfig) => ({ header });
