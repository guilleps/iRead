# IreadFront

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

### Backend (iread-back)

The app talks to `iread-back` (Spring Boot, port 8080). `ng serve` forwards `/api/**` (REST API)
and `/media/**` (uploaded images and clips) to it through `proxy.conf.json`, so no CORS setup is
needed in development. Start the backend first:

```bash
docker compose up -d db mail   # from the repository root: MySQL + Mailpit (http://localhost:8025)
cd ../iread-back && ./mvnw spring-boot:run
```

Confirmation emails sent on sign-up are captured by Mailpit; open the link there to activate the
account.

#### HTTP layer layout (`src/app/core/api`)

| Folder / file | Responsibility |
| --- | --- |
| `api.config.ts` | `provideApi()`: `HttpClient`, interceptors and the API base URL (`API_CONFIG`). |
| `interceptors/` | `authInterceptor` adds the Bearer token; `apiErrorInterceptor` turns errors into `ApiError` and signs out on 401. |
| `dto/` | Request/response types, 1:1 with the backend records. Never used by components. |
| `mappers/` | Pure functions DTO ⇄ domain model (`shared/models`), including enum conversion (`api-enums.ts`). |
| `clients/` | One injectable per backend controller (`AuthApi`, `TeacherApi`, `StoriesApi`, `MediaApi`, `StudentApi`), returning Observables of domain models. |

Screens use facades/stores on top of the clients (`TeacherAccount`, `StoriesStore`,
`StudentSession`, `MediaUpload`), which expose signals and Promises.

Video trimming runs in the browser with FFmpeg.wasm; its files are copied to `/ffmpeg` at build
time (see `angular.json` → `assets`) and downloaded only the first time a clip is trimmed.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
