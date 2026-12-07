/**
 * Fuente única de verdad para las rutas de la app.
 *
 * - `PATHS`: segmentos sueltos, se usan SOLO en los archivos `*.routes.ts`.
 * - `URLS`: URLs absolutas construidas a partir de `PATHS`, se usan en
 *   `routerLink`, `router.navigate`, `backLink`, etc.
 *
 * Renombrar una ruta = cambiar un string aquí; el compilador avisa del resto.
 */
export const PATHS = {
  terms: 'terms',
  auth: {
    root: 'auth',
    join: 'join',
    login: 'login',
    register: 'register',
    /** Enlace del correo de confirmación: `/auth/confirm?token=...`. */
    confirm: 'confirm',
  },
  student: {
    root: 'student',
    access: 'access',
    join: 'join',
    code: 'code',
    waitingRoom: 'waiting-room',
    quiz: 'quiz',
  },
  teacher: {
    root: 'teacher',
    dashboard: 'dashboard',
    profile: 'profile',
    stories: 'stories',
    newStory: 'new',
    images: 'images',
    videos: 'videos',
    storyId: 'storyId',
    edit: 'edit',
    session: 'session',
    live: 'live',
    loading: 'loading',
    results: 'results',
  },
} as const;

const { auth, student, teacher } = PATHS;
const authUrl = `/${auth.root}`;
const studentUrl = `/${student.root}`;
const storiesUrl = `/${teacher.root}/${teacher.stories}`;
const sessionUrl = (storyId: number | string) => `${storiesUrl}/${storyId}/${teacher.session}`;

export const URLS = {
  home: '/',
  terms: `/${PATHS.terms}`,
  auth: {
    join: `${authUrl}/${auth.join}`,
    login: `${authUrl}/${auth.login}`,
    register: `${authUrl}/${auth.register}`,
    confirm: `${authUrl}/${auth.confirm}`,
  },
  student: {
    access: `${studentUrl}/${student.access}`,
    /** Enlace directo a una historia: el estudiante solo ingresa su nombre. */
    join: (accessCode: string) => `${studentUrl}/${student.join}/${encodeURIComponent(accessCode)}`,
    waitingRoom: `${studentUrl}/${student.waitingRoom}`,
    quiz: `${studentUrl}/${student.quiz}`,
  },
  teacher: {
    dashboard: `/${teacher.root}/${teacher.dashboard}`,
    profile: `/${teacher.root}/${teacher.profile}`,
    stories: storiesUrl,
    /** Elegir el tipo de historia. */
    newStory: `${storiesUrl}/${teacher.newStory}`,
    /** Editor de una historia nueva del tipo indicado. */
    newStoryWith: (mode: 'images' | 'videos') =>
      `${storiesUrl}/${teacher.newStory}/${mode === 'images' ? teacher.images : teacher.videos}`,
    editStory: (storyId: number | string) => `${storiesUrl}/${storyId}/${teacher.edit}`,
    session: sessionUrl,
    sessionLive: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.live}`,
    sessionLoading: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.loading}`,
    sessionResults: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.results}`,
  },
} as const;
