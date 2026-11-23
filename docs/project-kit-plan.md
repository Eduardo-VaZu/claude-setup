# project-kit: crear un proyecto completo con `/project`

Plan para una skill de usuario `/project` en este repo (`config/skills/project/`). Sale del análisis de las skills
de los proyectos en `Documents/Interviews/` (2026-11-20) y de la revisión del 2026-11-23, que cambió el diseño (ver
"Decisiones tomadas"). Implementados los pasos 0 a 2 del "Orden de trabajo" el 2026-11-23 (ver "Implementación").

## La idea final

Un solo comando para cualquier combinación de stacks:

```
/project <frontend> <backend> [nombre] [opciones]

/project react python     React + Vite  con FastAPI
/project next nest        Next.js       con NestJS
/project react dotnet     React + Vite  con .NET
/project next python      Next.js       con FastAPI
```

Cada uno crea un proyecto nuevo, listo para `make up`, con:

1. **La estructura de paquetes** de `backend/` y `frontend/` (e `infrastructure/` con `--terraform`), según el
   stack de cada carpeta.
2. **Los archivos de la raíz:** `docker-compose.yml`, `Makefile`, `.env.example`, `.env`, `.gitignore`,
   `README.md`, `CLAUDE.md` y `.github/workflows/ci.yml`. Son los mismos para todos los stacks: lo que cambia
   (imágenes, comandos, puertos, variables) sale del manifiesto de cada stack.
3. **Las skills del proyecto** en `.claude/skills/` (`backend-structure`, `frontend-structure`, `migrations`,
   `docker`, y `terraform` con `--terraform`), escritas solo para los stacks elegidos. Una sesión de Claude en un
   proyecto FastAPI nunca ve reglas de Nest ni de .NET, y al revés.
4. **La configuración de Claude del proyecto:** `.claude/settings.json` (deny para `.env`, hooks) y `.claude/hooks/`.

Ningún stack es especial: la skill `/project` y su script no saben nada de Python, TypeScript ni C#. Todo lo propio
de un stack vive en su carpeta del catálogo (ver "El kit en este repo"), y agregar un stack nuevo (Django, Go, Vue,
Spring...) es agregar una carpeta, sin tocar `/project`.

### Argumentos

| Argumento | Valores hoy (con alias) | Por defecto |
|---|---|---|
| frontend | `react` / `react-vite`, `next` / `nextjs` | se pregunta |
| backend | `python` / `fastapi`, `nest` / `nestjs`, `dotnet` / `.net` | se pregunta |
| nombre | cualquier nombre de carpeta, tercer argumento | se pregunta |
| opciones | `--terraform` (agrega `infrastructure/`), `--no-ci` | sin Terraform, con CI |

La base de datos es Postgres. No hay opción para elegirla hasta que exista un segundo motor en el catálogo.

Los valores válidos salen del catálogo, no de una lista fija en la skill: cada stack declara sus alias en su
`stack.json`. El orden de frontend y backend da igual (`/project python react` = `/project react python`): cada
alias pertenece a un solo tipo. Si falta algo, o un alias no existe, la skill lista los stacks disponibles y
pregunta todo junto una sola vez. El proyecto se crea en `./<nombre>/`; si la carpeta existe y no está vacía, se
detiene.

### Por qué una skill de usuario y no un plugin

- Las skills de un plugin se invocan con el nombre del plugin delante (`/project-kit:project`). Una skill de usuario
  se invoca como `/project`.
- Con `disable-model-invocation: true` solo se ejecuta cuando escribes `/project`, y su descripción no ocupa
  contexto en las demás sesiones (confirmado en la documentación de skills de Claude Code).
- Las skills por stack no se cargan en tu máquina: son plantillas que `/project` copia al proyecto nuevo. Ningún
  archivo del kit se llama `SKILL.md` salvo el de `/project`, para que Claude no las tome por skills instaladas.
- `scripts/apply-config.js` copia `config/skills/` a `~/.claude/skills/` con subcarpetas. Hay que arreglar dos cosas
  para que el kit funcione bien (ver "Cambios en claude-setup").

## Decisiones tomadas (2026-11-23)

| # | Decisión | Por qué |
|---|---|---|
| A | **Un script de Node (`render.mjs`) crea los archivos**, no Claude uno por uno | Mismo resultado siempre, rápido, se prueba en `make test` sin Docker. Además, claude-setup prohíbe `Read(**/.env)` y `Read(**/.env.*)` y secret-guard frena las contraseñas en URLs: Claude no puede leer `.env.example` ni escribir el `.env` sin choques. El script los crea sin que Claude los vea. |
| B | **Versiones probadas, fijadas en cada `stack.json`** | Tomar siempre la última puede romper las plantillas a mitad de una ejecución cuando sale una versión mayor. `/project` compara con el registro, avisa de lo nuevo y pregunta. |
| C | **`make` corre dentro de contenedores** | En Windows el host solo necesita Docker y make (sin uv, pnpm ni dotnet). La CI usa los mismos `make`, sin pasos de instalación por stack. |
| D | **Tests de integración contra la base de compose**, con una base `<db>_test` | Testcontainers es más frágil en Windows. |
| E | **Terraform opcional, con `--terraform`** | Un proyecto nuevo pocas veces necesita AWS el primer día. |
| F | **Herramientas fijas por stack:** Nest con pnpm; React con TanStack Router + shadcn; FastAPI con ruff + pyright | pnpm es más común que Bun; TanStack Router y shadcn ya son la forma de interview-starter y bmi-tracker. |

Además, de la misma revisión:

- **Placeholders `@@NOMBRE@@`** (mayúsculas, dígitos y `_`): `{{ }}` choca con GitHub Actions (`${{ ... }}`) y
  Jinja/Handlebars, y `__NOMBRE__` con Python (`__init__`, `__name__`, `__pycache__`). El script falla si queda alguno
  sin reemplazar.
- **Hooks del proyecto en Node (`.mjs`)**, no en Python: en Windows `python3` muchas veces no existe o es el atajo de
  la Microsoft Store.
- **`protect_config` con patrones ajustados:** el de bmi-tracker atrapa `appsettings.json` (.NET) con
  `settings(\.local)?\.json` y puede chocar con carpetas `hooks/` de React. El nuevo solo protege
  `.claude/settings*.json` y `.claude/hooks/`.
- **El chequeo de migraciones es un comando de cada stack** (`migrationCheck`): `migration:generate` de TypeORM
  falla si no hay cambios y Alembic deja un archivo vacío en el repo.
- **Cada frontend declara `hosting`** (`static` o `server`): React + Vite se publica en S3 + CloudFront; Next.js con
  App Router necesita un servidor (servicio ECS).
- **El primer commit va después de instalar y verificar**, para que entren los lockfiles.

## Implementación (2026-11-23): lo que cambió respecto del plan

Decisiones de la fase 1 (aprobadas): tests unitarios de FastAPI junto al código (`src/**/tests/`);
Nest con Jest + `@swc/jest` (cambiado a Vitest en la fase 3, ver abajo); `docker.md` de cada stack describe solo su servicio; `<db>_test` lo crea un
script de init de Postgres; `make lock`, `make add-<carpeta> pkg=...` y `guard-install` que bloquea los
gestores de paquetes en el host; prefijo `dot-` para todo el kit; `.claude/launch.json` generado; sin
skill `troubleshooting` (sus trampas viven en la sección "Traps" de cada skill).

Lo que obligó la práctica:

- **Etapa `tools` en cada Dockerfile** (runtime + gestor de paquetes, sin archivos del proyecto) y servicios
  `<servicio>-tools` en compose: un proyecto nuevo no tiene lockfile, y `make lock` lo escribe en un
  contenedor antes del primer `make build`.
- **Node 26 sin corepack:** pnpm se instala con `npm install --global pnpm@<versión>`.
- **pnpm 12 falla si una dependencia tiene script de instalación no aprobado:** cada proyecto Node trae un
  `pnpm-workspace.yaml` solo con `allowBuilds`.
- **TypeScript 6.0.3, no 7:** typescript-eslint 8 soporta `< 6.1` (queda como `hold` en `stack.json`).
- **Nest 12 publica paquetes solo ESM:** la app sigue en CommonJS y los carga con `require(esm)` de Node,
  pero Jest 30 no pudo (`Must use import to load ES Module`, aun en Node 26). Los tests de Nest usan
  **Vitest + `unplugin-swc`** (aprobado el 2026-11-23), que es lo que Nest 12 recomienda para ESM.
- **Puertos:** Nest en 3001 para no chocar con Next en 3000.
- **Clases base (repositorio, unit of work, handler) en las skills, no en el template:** el esqueleto no
  tiene recursos y una carpeta vacía o un unit of work sin repositorios no tiene sentido. El template trae
  config, health (port + adapter), errores de dominio con su mapeo a HTTP, migraciones y tests.
- **Terraform:** los módulos son `network`, `ecr`, `alb`, `ecs-cluster`, `rds`, `iam`, `ecs-service` (backend
  y frontend con hosting `server`), `ecs-migrations`, `frontend-static` o `frontend-server`, `github-oidc` y
  `monitoring`. CloudFront es la única entrada: `/api/*` va al ALB con el prefijo quitado por una
  CloudFront Function; con hosting `server`, el resto llega al ALB con un header secreto que una regla del
  listener manda al frontend.
- **Versiones por stack** en vez de globales, con `check-versions` en `render.mjs`.

Lo que corrigió la fase 3 (las cuatro combinaciones, de punta a punta en macOS):

- **`<db>_test` con un `.sql` y `\gexec`**, no un `.sh`: Docker Desktop marca el script como ejecutable y
  Postgres falla al ejecutarlo. El SQL toma el nombre con `current_database()`.
- **Alembic necesita `alembic.ini`** (con `path_separator = os`): la CLI no lee `[tool.alembic]` solo.
- **`sqlalchemy[asyncio]`** fijado en el backend Python: sin `greenlet` el motor async no arranca.
- **`TSR_TMP_DIR` dentro de `src/`**: el generador de rutas de TanStack mueve su temporal sobre
  `routeTree.gen.ts`, y entre la imagen y el `src` montado falla con `EXDEV`.
- **pnpm 12 `minimumReleaseAge`**: `make lock` agrega solo las excepciones de versiones recién publicadas a
  `pnpm-workspace.yaml`; ese archivo es del proyecto y se commitea con el lockfile. `@parcel/watcher` va en
  `allowBuilds`.
- Reglas nuevas de typescript-eslint (`no-unsafe-class-instance-assignment`, `no-misused-spread`),
  `environmentManager.isServer()` de TanStack Query y los valores que Next 16 exige en `tsconfig.json`.

## Origen: qué hay en cada proyecto

| Proyecto | Stack | Skills | Hooks |
|---|---|---|---|
| interviewer-platform | FastAPI, SQLModel, Alembic + React/Vite | `backend-structure`, `frontend-structure`, `auto-migrate` | `migration_reminder.py` |
| interview-starter | NestJS 11, TypeORM, pnpm + React/Vite, TanStack Router | `project-structure`, `auto-migrate`, `troubleshooting` | 5 en Python |
| bmi-tracker | NestJS 12 sobre Bun, TypeORM + React/Vite + Terraform (AWS) | las mismas 3 que interview-starter, adaptadas a Bun | los mismos 5 |
| Take_Home | .NET 9, EF Core, MediatR, RabbitMQ + Next.js App Router | `backend-structure`, `frontend-structure`, `auto-migrate` | ninguno |

La base más completa es `project-structure` de interview-starter: 9 reglas que no dependen del stack, guía para
portarlas y checklist de revisión.

### Backend: la misma forma en los tres stacks

| Capa | Nest (interview-starter) | FastAPI (interviewer-platform) | .NET (Take_Home) |
|---|---|---|---|
| Entrada HTTP | `routers/foos.router.ts` | `routers/foo_router.py` | `Api/Controllers/FoosController.cs` |
| Caso de uso | `use-cases/foos/create-foo/` contract + command + handler | `use_cases/foo/create_foo_handler.py` + request/response | `Application/Foos/CreateFoo/` Command + Handler + Response |
| Unit of work | `persistency/transactions/app/` port + adapter | `persistency/unit_of_work.py` | `IUnitOfWork` (Domain) + `UnitOfWork` (Infrastructure) |
| Repositorio | `persistency/repositories/foo/` port + adapter | `persistency/repositories/foo_repository.py` | `IFooRepository` + `FooRepository` |
| Modelo | `persistency/models/foo.entity.ts` | `persistency/database/models/foo.py` | `Domain/Foos/Foo.cs` + `FooConfiguration.cs` |
| Migraciones | TypeORM, `src/migrations/` | Alembic, `src/alembic/versions/` | EF Core, `Persistence/Migrations/` |
| Errores | `shared/domain/` | sin documentar | `Domain/Exceptions` + `ApiExceptionFilter` |
| Tests | `*.unit-spec.ts` en `tests/`, `*.int-spec.ts` en `test/` | `src/test/test_*.py`, solo integración | `TakeHomeTests` (xUnit) |

Flujo común: entrada HTTP → handler → unit of work → repositorio → modelo → migración.

### Frontend: la misma forma en los tres stacks

| | React + Vite (interview-starter, bmi-tracker) | React + Vite (interviewer-platform) | Next (Take_Home) |
|---|---|---|---|
| Rutas | `routes/` (TanStack Router) | `App.tsx` | `app/` (App Router) |
| Componente | `components/<C>/index.tsx` | igual | igual, con `"use client"` |
| Llamadas a la API | `apis/<f>.contract.ts` (Zod) + `<f>.api.ts` | `api/get<Thing>.ts` (interface, sin Zod) | igual que la primera |
| Hooks | `hooks/<f>.keys.ts` + `use-<f>-queries/mutations` | `hooks/use<Thing>.ts` | igual que la primera |
| Cliente HTTP | `shared/api/` | `shared/httpClient.ts` (axios) | `shared/api/` (fetch) |
| Tests | `tests/<C>.unit-test.tsx` | no tiene | igual que la primera |

### Migraciones

Las tres `auto-migrate` comparten secciones (qué hacer siempre, qué pasa por debajo, precondiciones, trampas,
cuándo no migrar) y reglas: generar contra la base de datos al día, leer siempre el archivo generado, rehacer a mano
un rename que sale como drop + create y los cambios de valores de enums.

### Docker y Terraform

- Dockerfiles multi-stage: `base`, `dev`, `build`, `prod`, `migration` (Take_Home suma `restore` y las del worker).
- Compose: base de datos con healthcheck, servicio `migrations` one-shot del que depende el backend, `src` montado,
  un solo `.env` en la raíz, todo a través de `make` (bmi-tracker corre cada target en un contenedor).
- Terraform (bmi-tracker, interviewer-platform): `bootstrap/` para el bucket del state, `modules/`,
  `environments/prod/`. El state y los `.tfvars` están en `.gitignore`; CI nunca hace `apply`.

## Lo que genera `/project`

La forma es la misma para todos los stacks. Lo que va dentro de `backend/` y `frontend/` lo pone el template del
stack elegido.

```
<nombre>/
├── .claude/
│   ├── settings.json           deny Read/Edit de .env; los hooks de abajo
│   ├── hooks/                  en Node (.mjs): guard-install, protect-config, guard-commit, related-tests,
│   │                           migration-reminder; los comandos que corren salen del stack.json
│   └── skills/
│       ├── backend-structure/  core + la parte del stack de backend
│       ├── frontend-structure/ core + la parte del stack de frontend
│       ├── migrations/         core + la parte del ORM del stack de backend
│       ├── docker/             core + las partes de los dos stacks
│       └── terraform/          core + la parte de infraestructura (solo con --terraform)
├── backend/                    template del stack de backend (ver tabla)
├── frontend/                   template del stack de frontend (ver tabla)
├── infrastructure/             solo con --terraform: bootstrap/, modules/, environments/prod/, README.md
├── .github/workflows/ci.yml    corre los mismos make lint / typecheck / test dentro de contenedores
├── docker-compose.yml          database (healthcheck, crea también <db>_test), migrations (one-shot), backend,
│                               frontend, y terraform con --terraform
├── Makefile                    cada target corre en su contenedor: up, down, clean, build, logs, sh-backend,
│                               sh-frontend, migrate, migration-generate, migration-check, lint, typecheck, test,
│                               test-unit, test-int; con --terraform: infra-validate, infra-plan, infra-apply
├── .env.example                todas las variables con valores de ejemplo y comentarios; se commitea
├── .env                        lo crea el script desde .env.example, con una contraseña de base generada;
│                               en .gitignore; Claude nunca lo lee ni lo imprime
├── .gitignore                  .env, *.tfstate, *.tfvars + lo que declare cada stack (node_modules, .venv, bin/obj)
├── README.md                   cómo arrancar (solo Docker y make), comandos de make
└── CLAUDE.md                   stacks, comandos, reglas duras, qué skill leer para qué
```

En el host solo hacen falta Docker y make. Las dependencias se instalan dentro de las imágenes; si quieres
autocompletado en el editor, cada `README` de carpeta dice cómo instalarlas también en el host.

### Qué pone cada stack dentro de `backend/`

Las mismas capas en todos; cambian el lenguaje, los nombres y las herramientas.

| Capa | `fastapi` | `nestjs` | `dotnet` |
|---|---|---|---|
| Manifiesto | `pyproject.toml` (uv) | `package.json` (pnpm) | `*.sln`, un `*.csproj` por capa |
| Bootstrap | `src/main.py` | `src/main.ts`, `app.module.ts` | `Api/Program.cs` |
| Configuración | `src/config/` (pydantic-settings) | `src/config/` (Zod) | `IOptions` + `ValidateOnStart` |
| Entrada HTTP | `src/routers/` + `http/` | `src/routers/` + `http/` | `Api/Controllers/` + `ExceptionHandling/` |
| Casos de uso | `src/use_cases/<grupo>/<caso>/` | `src/use-cases/<grupo>/<caso>/` | `Application/<Grupo>/<Caso>/` |
| Repositorios | `src/persistency/repositories/` | `src/persistency/repositories/` | `Domain/Interfaces/` + `Infrastructure/Persistence/Repositories/` |
| Unit of work | `src/persistency/transactions/` | `src/persistency/transactions/` | `IUnitOfWork` + `Infrastructure/Persistence/UnitOfWork.cs` |
| Modelos | `src/persistency/models/` | `src/persistency/models/` | `Domain/<Agregado>/` + `Persistence/Configurations/` |
| Health | `persistency/checks/database/` | `persistency/checks/database/` | health check de EF Core en `/health` |
| Errores de dominio | `src/shared/domain/` | `src/shared/domain/` | `Domain/Exceptions/` |
| Migraciones | Alembic, `src/alembic/versions/` | TypeORM, `src/migrations/` | EF Core, `Persistence/Migrations/` |
| Lint / tipos | ruff / pyright | ESLint / tsc | analizadores de .NET / compilador |
| Tests | pytest: `src/**/tests/test_*.py`, `tests/integration/` | Vitest: `*.unit-spec.ts` en `tests/`, `test/*.int-spec.ts` | xUnit, proyecto `Tests/` |

### Qué pone cada stack dentro de `frontend/`

| Pieza | `react-vite` | `nextjs` |
|---|---|---|
| Manifiesto | `package.json` (pnpm), `vite.config.ts` | `package.json` (pnpm), `next.config.ts` |
| Entrada | `src/main.tsx` (providers + router) | `src/app/layout.tsx` + `components/Providers/` |
| Rutas | `src/routes/` (TanStack Router) | `src/app/` (App Router) |
| Componentes | `src/components/<C>/` index + apis + hooks + tests | igual, con `"use client"` donde hay estado |
| Transporte | `src/shared/api/` (cliente, errores, query client) | igual, query client por request en el servidor |
| Configuración | `src/shared/config/` (`VITE_*` validadas) | `src/shared/config/` (`NEXT_PUBLIC_*` validadas) |
| UI | `src/components/ui/` (shadcn, una carpeta por primitiva) | igual |
| Tests | Vitest, `src/test/` (harnesses) | igual |
| `hosting` | `static`: S3 + CloudFront | `server`: servicio ECS |

## El kit en este repo

```
config/skills/project/
├── SKILL.md                    la skill /project: argumentos, versiones, corre el script, verifica, resume
├── scripts/
│   ├── render.mjs              catalog | check-versions | render: crea el proyecto sin que Claude escriba archivos
│   └── render.test.mjs         genera las combinaciones en una carpeta temporal y las revisa (sin Docker)
├── core/
│   ├── kit.json                lo común a todos: versión de Postgres, actions/checkout, claves del .env, .gitignore
│   ├── skills/                 la parte común de cada skill del proyecto (con su frontmatter)
│   │   └── backend-structure.md  frontend-structure.md  migrations.md  docker.md  terraform.md
│   └── templates/              la raíz del proyecto, igual para todos los stacks
│       └── Makefile  docker-compose.yml  README.md  CLAUDE.md  dot-gitignore  dot-gitattributes
│           docker/database/create-test-database.sh  dot-github/workflows/ci.yml
│           dot-claude/settings.json  dot-claude/hooks/*.mjs
└── stacks/                     el catálogo: una carpeta por stack
    ├── backend/    fastapi/  nestjs/        stack.json + compose.yml + skills/ + template/
    ├── frontend/   react-vite/  nextjs/
    └── infrastructure/aws-ecs/
```

**Nombres en el kit:** cualquier archivo o carpeta que empiece con `dot-` se escribe con punto
(`dot-gitignore` → `.gitignore`, `dot-claude/` → `.claude/`, `dot-dockerignore`), en `core/` y en
los templates de los stacks. Así ninguna regla de deny (`Read(**/.env.*)`) bloquea el kit y Claude
Code no toma `dot-claude/settings.json` por configuración. `.env.example` y `.env` no son archivos
del kit: el script los escribe desde las claves de `kit.json` y de cada `stack.json`.

**Carpetas condicionales:** una carpeta `%hecho=valor%` se funde con su carpeta padre solo si el
proyecto tiene ese hecho (`hosting`, `terraform`, `ci`); si no, se salta. Así `aws-ecs` trae
`modules/%hosting=static%/frontend-static/` y `modules/%hosting=server%/frontend-server/` y el
proyecto recibe solo el de su frontend, sin un caso especial en `render.mjs`.

**Cada stack tiene cuatro piezas:**

| Pieza | Contenido |
|---|---|
| `stack.json` | tipo, alias, título, servicio de compose, puertos, `hosting` (frontend), targets de make, gestor de paquetes, layout de tests, variables de entorno, `.gitignore`, archivos que disparan una migración, archivos generados, reglas duras para `CLAUDE.md`, `exports` y versiones probadas |
| `compose.yml` | sus servicios de compose (el backend trae `migrations`, `backend` y `backend-tools`), con placeholders |
| `skills/` | la parte del stack de cada skill del proyecto: un backend trae `backend-structure.md`, `migrations.md` y `docker.md`; un frontend, `frontend-structure.md` y `docker.md`; la infraestructura, `terraform.md` |
| `template/` | el árbol que va dentro de `backend/`, `frontend/` o `infrastructure/` |

**`stack.json` (backend, resumido):**

```json
{
  "kind": "backend", "name": "fastapi", "title": "FastAPI, SQLModel and Alembic on Python, with uv",
  "aliases": ["python", "fastapi", "py"], "language": "python",
  "service": "backend", "port": 8000, "hostPort": 8000,
  "packages": { "manager": "uv", "lock": "uv lock", "add": "uv add --no-sync $(pkg)", "hostPattern": "<regex>" },
  "targets": {
    "lint": { "run": "ruff check . && ruff format --check .", "help": "lint" },
    "test-int": { "run": "pytest tests/integration", "deps": true, "help": "..." },
    "migration-generate": { "run": "alembic upgrade head && alembic revision --autogenerate -m $(name)", "deps": true, "requires": "name", "help": "..." }
  },
  "tests": { "source": "src/", "extensions": [".py"], "isTest": ["test_*.py"], "beside": ["tests/test_{stem}.py"], "runFile": "pytest {file}" },
  "env": [{ "key": "BACKEND_PORT", "example": "8000", "comment": "Host port of the backend" }],
  "gitignore": [".venv/", "__pycache__/"], "migrationTriggers": ["src/persistency/models/**/*.py"],
  "exports": { "database_url_scheme": "postgresql+psycopg" }, "generated": [], "rules": ["..."],
  "versions": { "fastapi": { "version": "0.165.0", "registry": "pypi", "docs": ["fastapi"] } }
}
```

- **`targets`:** cada clave es un target de make (`docker compose run --rm [--no-deps] --entrypoint sh <servicio> -c "<run>"`).
  Si dos stacks declaran la misma clave, el Makefile tiene `<clave>-<carpeta>` para cada uno y `<clave>` que
  corre todos. `deps: true` levanta la base y las migraciones antes; `requires` exige una variable de make.
  Los comandos no llevan `"` ni `$` (salvo `$(name)`, `$(pkg)`, `$(bucket)`): el test lo comprueba.
- **`versions`:** cada entrada es `@@V_<CLAVE>@@` en los archivos de ese stack, con `registry`
  (`npm`, `pypi`, `dockerhub`, `terraform`, `github`, `nuget`), `package` si el nombre no es la clave,
  `hold` si está fijada a propósito (se muestra en `check-versions`) y `docs` para context7. Cada stack ve
  sus versiones y las de `kit.json`, así dos stacks pueden fijar distinto el mismo paquete.
- **`exports`:** valores que otros stacks leen como `@@<TIPO>_<CLAVE>@@` (el esquema de `DATABASE_URL`
  del backend para Terraform).
- **`tests`:** lo que usa el hook `related-tests` para encontrar y correr el test de un archivo editado.

**Cómo se arma cada skill del proyecto:** `SKILL.md` = `core/skills/<skill>.md` (con frontmatter) + la parte
de cada stack elegido que la tenga. Una skill existe solo si algún stack elegido trae su parte.

**Lo que genera el script además de los templates:** `.env.example` y `.env` (contraseña aleatoria),
`.claude/hooks/project.json` (lo que los hooks necesitan saber de cada carpeta), `.claude/launch.json`
y los bloques del Makefile, el compose, la CI y `CLAUDE.md` que salen de los `stack.json`.

**El script:** `node ${CLAUDE_SKILL_DIR}/scripts/render.mjs <frontend> <backend> <nombre> [--terraform]
[--no-ci] [--versions <archivo.json>] [--out <carpeta>] [--dry-run]` (también `--frontend`, `--backend`,
`--name`). `render.mjs catalog` lista el catálogo y `render.mjs check-versions [<alias>...]` compara las
versiones probadas con los registros (solo `fetch` de Node). Solo librería estándar de Node.

### Agregar un stack nuevo

1. Crear `stacks/<tipo>/<nombre>/` copiando el stack más parecido del mismo tipo.
2. Llenar `stack.json`: alias que no choquen con otros stacks, servicio, comandos, imagen, ORM, variables,
   versiones probadas.
3. Escribir las partes de `skills/` con las mismas secciones que los demás stacks del tipo (ver "Contenido de cada
   skill del proyecto").
4. Armar `template/` con la misma división en capas, en los nombres y convenciones del lenguaje.
5. `make test` (genera las combinaciones con el stack nuevo) y después `/project <otro-stack> <nuevo>` hasta que pase
   la verificación completa.

`/project` y `render.mjs` no cambian. Si un stack necesita algo que `stack.json` no describe, se agrega el campo al
esquema para todos, no un caso especial.

## Flujo de `/project`

1. **Resolver los argumentos** contra el catálogo (`stacks/*/*/stack.json`). Lo que falte o no exista se pregunta todo
   junto una vez, listando los stacks disponibles.
2. **Versiones:** leer las `versions` probadas de cada stack y compararlas con el registro (`versionCheck`).
   - Si todo está al día, se usan las probadas.
   - Si hay versiones más nuevas, mostrar la tabla (probada / última) y preguntar si actualizar. Por defecto, las
     probadas.
   - Si se elige una versión mayor nueva, consultar context7 (`resolve-library-id` + `query-docs`, con las librerías
     de `docs`) por los cambios que rompen compatibilidad, y avisar si los templates usan algo que esa versión ya no
     tiene. Esa ejecución usa una versión no probada: decirlo en el resumen final.
3. **Mostrar el árbol** que se va a crear, con stacks y versiones resueltos, y esperar el OK.
4. **Crear** con `render.mjs` (una llamada). Claude no escribe archivos del proyecto a mano.
5. **Construir:** `make lock` (escribe los lockfiles en contenedores) y `make build` (instala dependencias dentro de las imágenes).
6. **Verificar:** `make lint` → `make typecheck` → `make test-unit` → `make up` → `GET /health` responde 200 →
   `make test-int` → `make migration-check` → con `--terraform`, `make infra-validate`. Si algo falla: arreglarlo en
   el proyecto generado, y decir en el resumen qué falló, porque es un bug del kit que hay que corregir en
   claude-setup.
7. **`git init` y primer commit** (sin co-author), ya con los lockfiles.
8. **Resumen final:** qué se creó, versiones usadas, la URL del front y del back, y qué skill leer para cada tarea.

**Reglas:** solo esqueleto, sin dominio (un recurso `Foo` de ejemplo solo si se pide); ninguna carpeta vacía;
comandos que sirvan en Windows y macOS; Claude nunca lee ni imprime el `.env`; nada propio de un stack dentro de
`SKILL.md`, `render.mjs` ni `core/`.

La aprobación de `allowed-tools` de la skill se pierde con el mensaje siguiente del usuario: después del OK del paso
3, la llamada a `render.mjs` pide permiso una vez. Es esperado.

## Cambios en claude-setup

Hay que hacerlos antes del kit (paso 0 del "Orden de trabajo"):

1. **`scripts/apply-config.js`: reemplazar `skills/project/` entera** en cada `make config` (borrar lo que ya no está
   en el repo). Hoy solo copia y nunca borra: una plantilla renombrada dejaría la vieja en `~/.claude/skills/project/`
   y el script la seguiría usando.
2. **`scripts/uninstall.js`: borrar las carpetas vacías de forma recursiva.** Hoy solo borra las carpetas vacías del
   primer nivel (`scripts/uninstall.js:159`), así que quedaría el árbol vacío de `~/.claude/skills/project/`.
3. **`make test` corre `render.test.mjs`:** genera cada combinación del catálogo en una carpeta temporal y comprueba
   que no quede ningún `@@X@@`, que existan los archivos esperados, que no haya carpetas vacías ni archivos de otro
   stack, y que `.env` y `.env.example` tengan las mismas claves.
4. **README:** una línea en la sección de skills sobre `/project`.

El prompt viejo `docs/prompts/project-kit-analysis.md` (diseño de plugin) ya se borró el 2026-11-23.

---

## Contenido de cada skill del proyecto

Lo que sigue describe cada parte común (`core/skills/<skill>.md`, abajo llamada `core.md`) y lo que agrega la parte
de cada stack (`stacks/<tipo>/<stack>/skills/<skill>.md`, abajo llamada por el nombre del stack, p. ej.
`fastapi.md`). En el proyecto generado ambas quedan unidas en un solo `SKILL.md`, ya escrito para el stack elegido.

## 1. `backend-structure`

**Se activa:** al agregar o cambiar endpoints, casos de uso, repositorios, modelos o tests del backend, o al decidir
dónde va un archivo.

**`core.md`:**

1. **Estructura existente:** si el repo ya tiene una, se respeta y las reglas se aplican dentro de ella.
2. **Las 9 reglas** (de `project-structure`, sin sintaxis de framework): capas arriba y features adentro;
   dependencias en un sentido (`edge → use-cases → persistency → shared`); entrada HTTP delgada; un archivo, una
   cosa; los casos de uso importan ports, nunca adapters; cada cosa vive en el nivel más estrecho que la usa; el
   nombre dice qué es; una carpeta existe solo si tiene algo; un solo unit of work.
3. **Mapa de capas genérico:**
   ```
   edge/          entrada HTTP: un archivo por recurso
   use-cases/     <grupo>/<caso-de-uso>/  contract + command|query + handler
   persistency/   models/  repositories/<agregado>/  transactions/  checks/
   shared/domain/ errores de dominio, sin HTTP
   config/        env validado, base de datos, logging
   migrations/
   ```
4. **Flujo:** `HTTP → edge → handler → unit of work → repositorio (port) → adapter → DB`. Los commands escriben y
   abren transacción; las queries solo leen. Health es la única excepción documentada que no pasa por un handler.
5. **Errores:** el dominio lanza not-found, conflict o business-rule; un solo filtro en la entrada los traduce a
   404, 409 y 422; lo que no se reconoce es 500.
6. **Tests:** unit para código puro, junto al código; integración para cada ruta y status contra la base
   `<db>_test` de compose; las reglas de negocio se prueban en integración, no con dobles en memoria. Todo con
   `make test-unit` / `make test-int`.
7. **Checklist para agregar `Foo`:** modelo → migración → repositorio + unit of work → caso de uso → entrada HTTP →
   tests → copiar el contrato al front.
8. **Checklist de revisión** con preguntas de sí/no; cada "no" es un hallazgo.

**Cada archivo de stack (`fastapi.md`, `nestjs.md`, `dotnet.md`), con las mismas secciones:**

| Sección | Ejemplo (FastAPI) |
|---|---|
| Stack y versiones | Python, `uv`, FastAPI, SQLModel, Alembic, pytest, ruff, pyright (versiones de `stack.json`) |
| Árbol concreto | `routers/foos_router.py`, `use_cases/foos/create_foo/...`, `persistency/repositories/foo/...` |
| Tabla de nombres | port/adapter, unit of work, command/query/handler, contract, router, tests |
| Clases base | esqueleto de `BaseRepository`, `UnitOfWork`, `BaseHandler[TReq, TRes]` |
| Wiring | FastAPI `Depends` / Nest modules + `APP_*` / .NET `Add<Layer>()` en `DependencyInjection.cs` |
| Errores → HTTP | `exception_handler` / `ExceptionFilter` / `ApiExceptionFilter` |
| Configuración | `pydantic-settings` / Zod `validateEnv` / `IOptions` + `ValidateOnStart` |
| Tests | runner, fixtures, conexión a `<db>_test` |
| Checklist `Foo` concreta | los pasos del core con rutas reales |
| Trampas | p. ej. un modelo sin re-export en `__init__.py` da una migración vacía |

FastAPI adopta la forma de Nest (una carpeta por caso de uso, port/adapter), no la más simple de
interviewer-platform.

## 2. `frontend-structure`

**Se activa:** al agregar o cambiar componentes, llamadas a la API, hooks de datos, rutas o primitivas de UI.

**`core.md`:**

1. **Una carpeta por componente:**
   ```
   components/<Component>/
     index.tsx         solo JSX, lee un hook
     apis/             <feature>.contract.ts (Zod) + <feature>.api.ts
     hooks/            <feature>.keys.ts + use-<feature>-queries / -mutations
     constants/        solo si lo comparten 2 o más archivos
     components/<Child>/   la misma forma, recursiva
     tests/<Component>.unit-test.tsx
   ```
2. **Reglas:** el componente no tiene lógica; `apis/` es dominio y `shared/api/` transporte; las cache keys van en
   `hooks/`; un hijo sube a `src/components/` solo cuando lo usa una segunda feature; buscar antes de crear;
   funciones exportadas planas, sin objetos que agrupen métodos.
3. **Errores y toasts:** las mutaciones que fallan se reportan en un solo lugar; los toasts de éxito los decide cada
   hook.
4. **`components/ui/`:** una carpeta por primitiva; lo que el CLI de shadcn deja plano se separa a mano.
5. **Contratos:** copiados a mano del backend, cambian en el mismo commit.
6. **Checklist `Foo`** y **checklist de revisión**.

**Archivos de stack:**

- `react-vite.md`: rutas en `routes/` (TanStack Router), `routeTree.gen.ts` no se edita, variables `VITE_*`
  (públicas, terminan en el bundle), `main.tsx` con providers, Vitest + harnesses en `src/test/`.
- `nextjs.md`: `app/` solo rutas, límite server/client (`"use client"`, solo props serializables),
  `getQueryClient()` nuevo por request en el servidor y único en el browser, `NEXT_PUBLIC_*`, `error.tsx` y
  `not-found.tsx` de una línea.

## 3. `migrations`

**Se activa:** al tocar cualquier archivo que el ORM mapea (rutas exactas en la parte del ORM).

**`core.md`:**

1. **Rutina:** terminar la edición → `make migrate` (base al head) → `make migration-generate name=<Descriptivo>` →
   **leer el archivo generado** → `make migrate`.
2. **Qué revisar:** rename que sale como drop + create (pierde datos), tipos y constraints, valores de enums, índices
   no buscados, conversión de datos en un cambio de tipo.
3. **Reglas fijas:** el schema cambia solo por migraciones (`synchronize: false`, nunca `EnsureCreated`); las aplica
   un servicio one-shot antes del backend; **un hook nunca genera migraciones solo**, como mucho lo recuerda.
   `make migration-check` dice si el modelo y las migraciones están de acuerdo, sin crear archivos.
4. **Cuándo no migrar:** comentarios, cambios de tipo solo del lenguaje, helpers que no son columnas.

**Cada archivo de ORM (`alembic.md`, `typeorm.md`, `efcore.md`):**

| Sección | TypeORM | Alembic | EF Core |
|---|---|---|---|
| Archivos que la disparan | `*.entity.ts` | `models/*.py` | entidades, `*Configuration.cs`, `DbSet` |
| Genera / aplica / revierte / lista | `migration:generate/run/revert/show` | `revision --autogenerate`, `upgrade head`, `downgrade -1`, `history` | `migrations add/remove`, `database update`, `migrations list` |
| `migrationCheck` | `migration:show` (sin pendientes) o `migration:generate --check` | `alembic check` | `migrations has-pending-model-changes` |
| Cómo ve un modelo nuevo | glob de entities | re-export en `__init__.py` | `ApplyConfigurationsFromAssembly` |
| Trampas propias | rename = drop + create; `generate` sin cambios termina con error | falta `postgresql_using`; autogenerate sin cambios deja un archivo vacío | precisión de decimales, `OwnsOne` |

Los comandos exactos de `migrationCheck` se confirman con context7 al implementar cada ORM.

## 4. `docker`

**Se activa:** al crear o cambiar un Dockerfile, `docker-compose.yml` o los targets del Makefile.

**`core.md`:**

1. **Dockerfile multi-stage:** `base`, `dev` (hot reload), `build`, `prod` (sin root, solo dependencias de
   runtime), `migration` (corre las migraciones y sale). Siempre `.dockerignore`.
2. **Compose:** base de datos con `healthcheck` que crea también `<db>_test`; `migrations` one-shot con
   `condition: service_completed_successfully` en el backend; `src` montado; un solo `.env` en la raíz;
   `${VAR:?}` para obligatorias y `${VAR:-}` para opcionales; puertos desde el `.env`.
3. **El Makefile es la interfaz y todo corre en contenedores:** cada target es `docker compose run --rm <servicio>
   <comando>`. En el host no se instala nada del stack. La CI llama a los mismos targets.
4. **Trampas:** lo que está fuera de `src/` necesita `make build`; cambiar el `.env` necesita `make up` para recrear;
   sin el mount de migraciones, `up` aplica migraciones viejas y reporta éxito; en Docker Desktop (Windows y macOS)
   el watch de archivos puede necesitar polling.
5. **Windows y macOS:** sin rutas absolutas ni scripts de bash en el host; el Makefile solo llama a `docker compose`.

**Archivos de stack:** `node.md` (pnpm con `--frozen-lockfile`, Vite o Next con `--host 0.0.0.0`, polling),
`python.md` (`uv sync --frozen`, uvicorn `--reload`, etapa `migration` con Alembic), `dotnet.md` (etapa `restore`,
`dotnet watch`).

## 5. `terraform` (solo con `--terraform`)

**Se activa:** al crear o cambiar infraestructura en `infrastructure/` o al preparar un deploy.

**`core.md`:**

1. **Estructura** (la de bmi-tracker):
   ```
   infrastructure/
     bootstrap/              bucket S3 del state; su propio state se mueve al bucket después
     modules/<módulo>/       main.tf  variables.tf  outputs.tf
     environments/<env>/     main.tf (compone módulos), backend.tf, variables.tf, terraform.tfvars.example
   ```
2. **Reglas:** state en S3 con `use_lockfile`; `*.tfstate` y `*.tfvars` en `.gitignore`, solo se commitea el
   `.example`; CI corre `fmt -check` y `validate` y **nunca hace `apply`**; GitHub entra con OIDC, sin access keys;
   Terraform corre en un contenedor (`docker compose run terraform`) a través de `make`.
3. **Deploy:** build de las imágenes → push a ECR → tarea ECS de migraciones → actualizar el servicio del backend →
   frontend según su `hosting`: `static` = sync a S3 + invalidar CloudFront; `server` = actualizar su servicio ECS.

**`aws-ecs.md`:** catálogo de módulos con inputs y outputs clave (`network`, `rds`, `ecr`, `ecs-backend`,
`ecs-migrations`, `alb`, `frontend-static` para `hosting: static`, `ecs-frontend` para `hosting: server`,
`github-oidc`, `iam`, `monitoring`) y qué apagar para gastar menos (NAT gateway, multi-AZ, CloudFront), según las
decisiones de interviewer-platform.

---

## Segunda tanda

| Pieza | Contenido |
|---|---|
| skill `ci-github-actions` | deploy que depende de los jobs y solo corre en `main`, con OIDC |
| skill `api-contract` | copiar los schemas del backend (Pydantic o Zod) al frontend en el mismo commit |
| stacks nuevos | Django, Go, Spring, Vue... cada uno como una carpeta más del catálogo |
| otra base de datos | recién entonces, la opción `--db` |

## Orden de trabajo

0. **Cambios en claude-setup** (sección de arriba): `apply-config.js`, `uninstall.js` y sus tests en `make test`.
1. **El motor con dos stacks por tipo a la vez:** `SKILL.md` de `/project`, `render.mjs` y su test, `core/`
   completo, el esquema de `stack.json`, y los stacks `fastapi` + `nestjs` (backend), `react-vite` + `nextjs`
   (frontend) y `aws-ecs`. Hacer dos por tipo desde el principio obliga a que nada propio de un lenguaje se cuele en
   `core/`, `render.mjs` o `SKILL.md`. Las versiones probadas se fijan en cada `stack.json` al final de este paso.
2. **`make test` en verde:** `render.test.mjs` genera las 8 combinaciones (2 frontends × 2 backends, con y sin
   `--terraform`) sin Docker.
3. **Probar las cuatro combinaciones de verdad:** `/project react python`, `/project react nest`,
   `/project next python` y `/project next nest` (una con `--terraform`), cada una en una carpeta temporal, con la
   verificación completa del flujo, en macOS y en Windows.
4. **`dotnet`**, siguiendo "Agregar un stack nuevo". Si hace falta tocar `/project`, `render.mjs` o `core/` para que
   entre, el motor no era genérico: se corrige ahí.
5. **La segunda tanda.**

Al terminar cada paso: `make config` para copiar la skill a `~/.claude/skills/` y commit en main sin co-author.

## Prompt para implementarlo (Windows)

Antes, en Windows:

1. Clonar claude-setup y correr `make install` (sin `make`: `winget install ezwinports.make`). Deja Node,
   context7 y el setting que quita el co-author.
2. Clonar los proyectos (interviewer-platform, bmi-tracker, Take_Home) y copiar a mano `interview-starter`, que no
   es repo git, todo dentro de una carpeta `Interviews`. Los remotos usan alias SSH de la Mac (`git@daniel:`): clonar
   por HTTPS o crear los mismos alias en `~/.ssh/config`.
3. Abrir Docker Desktop.
4. Abrir Claude Code en `claude-setup` y agregar la carpeta `Interviews` a la sesión.

Después, pegar:

```text
Estoy en Windows. La carpeta de trabajo es mi repo claude-setup, y agregué a la sesión la carpeta Interviews, donde están mis proyectos. Primero detecta las rutas reales de las dos carpetas.

Objetivo: implementar la skill de usuario /project que describe docs/project-kit-plan.md de claude-setup. /project crea un proyecto completo para cualquier combinación de stacks del catálogo (por ejemplo `/project react python` o `/project next nest`), con backend/, frontend/, infrastructure/ opcional (--terraform), los archivos de la raíz, la CI y las skills propias del proyecto, escritas solo para los stacks elegidos. Tiene que ser genérico: SKILL.md, scripts/render.mjs y core/ no saben nada de ningún lenguaje; todo lo propio de un stack vive en stacks/<tipo>/<stack>/ (stack.json, skills/, template/). El plan ya tiene las decisiones tomadas (sección "Decisiones tomadas"): no las cambies sin preguntarme.

FASE 1: leer y confirmar. No crees archivos todavía.
1. Lee completo docs/project-kit-plan.md, y también scripts/apply-config.js, scripts/uninstall.js, scripts/test-config.js, config/settings.json y el Makefile de claude-setup.
2. Lee las skills, CLAUDE.md, .claude/settings.json, .claude/hooks/, los Dockerfile, docker-compose.yml, Makefile y Terraform de cada proyecto de Interviews: interviewer-platform (FastAPI + React/Vite), interview-starter (NestJS + React/Vite), bmi-tracker (NestJS/Bun + React/Vite + Terraform) y Take_Home (.NET + Next.js). Son la fuente de las reglas y de los templates.
3. Dime qué falta o qué contradice el plan comparado con los proyectos y con claude-setup, y qué preguntas tienes. Espera mi OK.

FASE 2: implementar los pasos 0, 1 y 2 del "Orden de trabajo", después de mi OK.
- Paso 0: los "Cambios en claude-setup" del plan (apply-config reemplaza skills/project/ entera, uninstall borra carpetas vacías de forma recursiva, ambos con tests en make test).
- Paso 1: config/skills/project/ con SKILL.md (frontmatter del plan), scripts/render.mjs (solo librería estándar de Node), core/ y los stacks fastapi, nestjs, react-vite, nextjs y aws-ecs. Placeholders con la forma @@NOMBRE@@; archivos del kit sin punto inicial (env.example, gitignore, claude/); hooks del proyecto en Node (.mjs), con protect-config que solo proteja .claude/settings*.json y .claude/hooks/; cada target del Makefile generado corre en su contenedor; integración contra la base <db>_test de compose; hosting static o server en cada frontend.
- Versiones: para cada stack, busca la última versión estable en su registro (npm view, PyPI JSON, NuGet, etiquetas de Docker Hub), consulta context7 (resolve-library-id + query-docs) por cómo se usa esa versión y fíjala en "versions" de su stack.json. Escribe los templates con la API de esas versiones, consultando context7 mientras los escribes.
- Paso 2: scripts/render.test.mjs genera las 8 combinaciones en una carpeta temporal y comprueba lo que pide el plan; agrégalo a make test y déjalo en verde.
- Reglas del contenido: sin nombres de dominio de mis proyectos (usa Foo/foos), comandos que funcionen en Windows y macOS, sin rutas absolutas, sin escape hatches (ni any ni ts-ignore). No leas ni imprimas ningún .env: si necesitas comprobar uno, hazlo con el test, comparando solo los nombres de las claves.
- Si algo del plan no funciona en la práctica, dímelo y actualiza el plan en el mismo commit.

FASE 3: probar de verdad (paso 3 del "Orden de trabajo").
- Corre `make config` y, en una carpeta temporal fuera de los repos, prueba `/project react python demo1 --terraform`, `/project react nest demo2`, `/project next python demo3` y `/project next nest demo4`. Si no puedes invocar /project desde esta sesión, sigue su SKILL.md paso a paso como si lo hubieras invocado.
- Cada una tiene que pasar la verificación completa del flujo del plan (make build, lint, typecheck, test-unit, up, GET /health con 200, test-int, migration-check e infra-validate en la que tiene --terraform). Lo que falle se corrige en el kit (core/, stacks/, render.mjs o SKILL.md), no solo en el proyecto generado. Después vuelve a generarlo y a probarlo.
- Al final dame una tabla con cada combinación y el resultado de cada paso, y borra las carpetas demo (y sus contenedores y volúmenes con make clean).

Commits en main de claude-setup, sin línea de co-author, uno por paso o por stack terminado. No hagas push sin preguntarme.
```

En la fase 3, `make build` y `make up` levantan 4 proyectos en Docker y pueden tardar bastante la primera vez.
