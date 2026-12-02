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
  auth: {
    root: 'auth',
    join: 'join',
    login: 'login',
    register: 'register',
  },
  student: {
    root: 'student',
    access: 'access',
    waitingRoom: 'waiting-room',
    quiz: 'quiz',
  },
  teacher: {
    root: 'teacher',
    dashboard: 'dashboard',
    stories: 'stories',
    newStory: 'new',
    questions: 'questions',
    storyId: 'storyId',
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
  auth: {
    join: `${authUrl}/${auth.join}`,
    login: `${authUrl}/${auth.login}`,
    register: `${authUrl}/${auth.register}`,
  },
  student: {
    access: `${studentUrl}/${student.access}`,
    waitingRoom: `${studentUrl}/${student.waitingRoom}`,
    quiz: `${studentUrl}/${student.quiz}`,
  },
  teacher: {
    dashboard: `/${teacher.root}/${teacher.dashboard}`,
    stories: storiesUrl,
    newStory: `${storiesUrl}/${teacher.newStory}`,
    newStoryQuestions: `${storiesUrl}/${teacher.newStory}/${teacher.questions}`,
    session: sessionUrl,
    sessionLive: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.live}`,
    sessionLoading: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.loading}`,
    sessionResults: (storyId: number | string) => `${sessionUrl(storyId)}/${teacher.results}`,
  },
} as const;
