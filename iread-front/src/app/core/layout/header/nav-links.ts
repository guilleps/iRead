import { URLS } from '../../routing/app-paths';

export interface NavLink {
  label: string;
  link: string;
  /**
   * Regla opcional para marcar el link como activo según la URL actual.
   * Por defecto: la URL es `link` o cuelga de ella (`link/...`).
   */
  isActive?: (url: string) => boolean;
}

/** Configuración del header; se declara en `data` de cada ruta con `withHeader()`. */
export interface HeaderConfig {
  links?: NavLink[];
  /** Texto pequeño a la izquierda del CTA (solo escritorio). */
  hint?: string;
  cta?: NavLink;
  /** Muestra el avatar del docente con su menú (requiere sesión). */
  showAccount?: boolean;
  /**
   * Pantallas del estudiante: el header no tiene fondo propio y flota sobre el campo
   * de color de la página (la página deja espacio arriba con `pt-24`).
   */
  kid?: boolean;
}

export const PUBLIC_LINKS: NavLink[] = [
  { label: 'Únete y crea', link: URLS.auth.join },
  { label: 'Soy estudiante', link: URLS.student.access },
];

const isUnder = (url: string, base: string) => url === base || url.startsWith(`${base}/`);

export const TEACHER_LINKS: NavLink[] = [
  {
    label: 'Crea',
    link: URLS.teacher.dashboard,
    // Crear una historia también es parte de "Crea"
    isActive: (url) => isUnder(url, URLS.teacher.dashboard) || isUnder(url, URLS.teacher.newStory),
  },
  {
    label: 'Mis historias',
    link: URLS.teacher.stories,
    // Incluye el listado y las sesiones de cada historia, pero no la creación
    isActive: (url) => isUnder(url, URLS.teacher.stories) && !isUnder(url, URLS.teacher.newStory),
  },
];

/** Atajo tipado para `data: { header: ... }` en la configuración de rutas. */
export const withHeader = (header: HeaderConfig) => ({ header });
