# project-kit: crear un proyecto completo con `/project`

Plan para una skill de usuario `/project` en este repo (`config/skills/project/`). Sale del análisis de las skills
de los proyectos en `Documents/Interviews/` (2026-11-20). Todavía no está implementado.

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

1. **La estructura de paquetes** de `backend/`, `frontend/` e `infrastructure/`, según el stack de cada carpeta.
2. **Los archivos de la raíz:** `docker-compose.yml`, `Makefile`, `.env.example`, `.env`, `.gitignore`,
   `README.md`, `CLAUDE.md` y `.github/workflows/ci.yml`. Son los mismos para todos los stacks: lo que cambia
   (imágenes, comandos, puertos, variables) sale del manifiesto de cada stack.
3. **Las skills del proyecto** en `.claude/skills/` (`backend-structure`, `frontend-structure`, `migrations`,
   `docker`, `terraform`), escritas solo para los stacks elegidos. Una sesión de Claude en un proyecto FastAPI nunca
   ve reglas de Nest ni de .NET, y al revés.
4. **La configuración de Claude del proyecto:** `.claude/settings.json` (deny para `.env`, hooks) y `.claude/hooks/`.

Ningún stack es especial: la skill `/project` no sabe nada de Python, TypeScript ni C#. Todo lo propio de un stack
vive en su carpeta del catálogo (ver "El kit en este repo"), y agregar un stack nuevo (Django, Go, Vue, Spring...) es
agregar una carpeta, sin tocar `/project`.

### Argumentos

| Argumento | Valores hoy (con alias) | Por defecto |
|---|---|---|
| frontend | `react` / `react-vite`, `next` / `nextjs` | se pregunta |
| backend | `python` / `fastapi`, `nest` / `nestjs`, `dotnet` / `.net` | se pregunta |
| nombre | cualquier nombre de carpeta, tercer argumento | se pregunta |
| opciones | `--no-terraform`, `--no-ci`, `--db=<postgres>` | Terraform, CI y Postgres incluidos |

Los valores válidos salen del catálogo, no de una lista fija en la skill: cada stack declara sus alias en su
`stack.json`. El orden de frontend y backend da igual (`/project python react` = `/project react python`): cada
alias pertenece a un solo tipo. Si falta algo, o un alias no existe, la skill lista los stacks disponibles y
pregunta todo junto una sola vez. El proyecto se crea en `./<nombre>/`; si la carpeta existe y no está vacía, se
detiene.

### Por qué una skill de usuario y no un plugin

- Las skills de un plugin se invocan con el nombre del plugin delante (`/project-kit:project`). Una skill de usuario
  se invoca como `/project`.
- Con `disable-model-invocation: true` solo se ejecuta cuando escribes `/project`, y su descripción no ocupa
  contexto en las demás sesiones.
- Las skills por stack no se cargan en tu máquina: son plantillas que `/project` copia al proyecto nuevo.
- `scripts/apply-config.js` ya copia `config/skills/` a `~/.claude/skills/` con subcarpetas, y `make uninstall` ya
  borra lo que copió.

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
  un solo `.env` en la raíz, todo a través de `make`.
- Terraform (bmi-tracker, interviewer-platform): `bootstrap/` para el bucket del state, `modules/`,
  `environments/prod/`. El state y los `.tfvars` están en `.gitignore`; CI nunca hace `apply`.

## Lo que genera `/project`

La forma es la misma para todos los stacks. Lo que va dentro de `backend/` y `frontend/` lo pone el template del
stack elegido.

```
<nombre>/
├── .claude/
│   ├── settings.json           deny Read/Edit de .env; hooks del proyecto
│   ├── hooks/                  guard_install, protect_config, guard_commit, related_tests, migration_reminder
│   │                           (los comandos que corren salen del stack.json de cada carpeta)
│   └── skills/
│       ├── backend-structure/  core + la parte del stack de backend
│       ├── frontend-structure/ core + la parte del stack de frontend
│       ├── migrations/         core + la parte del ORM del stack de backend
│       ├── docker/             core + las partes de los dos stacks
│       └── terraform/          core + la parte del stack de infraestructura
├── backend/                    template del stack de backend (ver tabla)
├── frontend/                   template del stack de frontend (ver tabla)
├── infrastructure/             bootstrap/, modules/, environments/prod/, README.md
├── .github/workflows/ci.yml    un job por carpeta (backend, frontend, infra)
├── docker-compose.yml          database (healthcheck), migrations (one-shot), backend, frontend, terraform
├── Makefile                    up, down, clean, build, logs, migrate, migration-generate, test, lint, typecheck,
│                               infra-validate, infra-plan, infra-apply
├── .env.example                todas las variables, con valores de ejemplo y comentarios; se commitea
├── .env                        copia de .env.example con valores locales (contraseña de la base generada);
│                               en .gitignore
├── .gitignore                  .env, *.tfstate, *.tfvars + lo que declare cada stack (node_modules, .venv, bin/obj)
├── README.md                   cómo arrancar, comandos de make
└── CLAUDE.md                   stacks, comandos, reglas duras, qué skill leer para qué
```

Con `--no-terraform` no se crean `infrastructure/`, su servicio en compose ni sus targets de make. Con `--no-ci`, no
se crea `.github/`.

### Qué pone cada stack dentro de `backend/`

Las mismas capas en todos; cambian el lenguaje, los nombres y las herramientas.

| Capa | `fastapi` | `nestjs` | `dotnet` |
|---|---|---|---|
| Manifiesto | `pyproject.toml`, `uv.lock` | `package.json`, lockfile | `*.sln`, un `*.csproj` por capa |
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
| Tests | pytest: `tests/unit/`, `tests/integration/` | `*.unit-spec.ts` en `tests/`, `test/*.int-spec.ts` | xUnit, proyecto `Tests/` |

### Qué pone cada stack dentro de `frontend/`

| Pieza | `react-vite` | `nextjs` |
|---|---|---|
| Manifiesto | `package.json`, `vite.config.ts` | `package.json`, `next.config.ts` |
| Entrada | `src/main.tsx` (providers + router) | `src/app/layout.tsx` + `components/Providers/` |
| Rutas | `src/routes/` (TanStack Router) | `src/app/` (App Router) |
| Componentes | `src/components/<C>/` index + apis + hooks + tests | igual, con `"use client"` donde hay estado |
| Transporte | `src/shared/api/` (cliente, errores, query client) | igual, query client por request en el servidor |
| Configuración | `src/shared/config/` (`VITE_*` validadas) | `src/shared/config/` (`NEXT_PUBLIC_*` validadas) |
| UI | `src/components/ui/` (una carpeta por primitiva) | igual |
| Tests | Vitest, `src/test/` (harnesses) | igual |

## El kit en este repo

```
config/skills/project/
├── SKILL.md                    la skill /project: lee el catálogo, resuelve los argumentos, crea y verifica
├── core/
│   ├── skills/                 la parte común de cada skill del proyecto
│   │   └── backend-structure.md  frontend-structure.md  migrations.md  docker.md  terraform.md
│   └── templates/              archivos de la raíz, iguales para todos los stacks
│       └── Makefile  docker-compose.yml  .env.example  .gitignore  README.md  CLAUDE.md  ci.yml
│           .claude/settings.json  .claude/hooks/*
└── stacks/                     el catálogo: una carpeta por stack
    ├── backend/
    │   ├── fastapi/            stack.json + skills/ + template/
    │   ├── nestjs/
    │   └── dotnet/
    ├── frontend/
    │   ├── react-vite/
    │   └── nextjs/
    └── infrastructure/
        └── aws-ecs/
```

**Cada stack tiene las mismas tres piezas:**

| Pieza | Contenido |
|---|---|
| `stack.json` | tipo, alias, lenguaje, imagen base de Docker, gestor de paquetes, ORM, puerto, comandos, variables de entorno, patrones de `.gitignore`, archivos que disparan una migración, `versionCheck` (cómo leer la última versión en el registro) y `docs` (librerías a consultar en context7) |
| `skills/` | la parte del stack de cada skill que le toca: un backend trae `backend-structure.md`, `migrations.md` y `docker.md`; un frontend, `frontend-structure.md` y `docker.md`; la infraestructura, `terraform.md` |
| `template/` | el árbol que va dentro de `backend/`, `frontend/` o `infrastructure/`, con placeholders `{{PROJECT}}`, `{{PORT}}`, ... |

**Ejemplo de `stack.json` (backend):**

```json
{
  "kind": "backend",
  "name": "fastapi",
  "aliases": ["python", "fastapi"],
  "language": "python",
  "packageManager": "uv",
  "orm": "alembic",
  "port": 8000,
  "docker": { "image": "python:<version>-slim", "stages": ["base", "dev", "build", "prod", "migration"] },
  "commands": {
    "install": "uv sync",
    "dev": "uv run uvicorn src.main:app --reload --host 0.0.0.0",
    "lint": "uv run ruff check .",
    "typecheck": "uv run mypy src",
    "testUnit": "uv run pytest tests/unit",
    "testIntegration": "uv run pytest tests/integration",
    "migrate": "uv run alembic upgrade head",
    "migrationGenerate": "uv run alembic revision --autogenerate -m {{name}}"
  },
  "env": ["DATABASE_URL", "LOG_LEVEL"],
  "gitignore": [".venv/", "__pycache__/", ".pytest_cache/"],
  "migrationTriggers": ["src/persistency/models/**/*.py"],
  "versionCheck": "curl -s https://pypi.org/pypi/{{package}}/json",
  "docs": ["fastapi", "sqlmodel", "alembic", "pydantic-settings"]
}
```

Los templates de la raíz no nombran ningún lenguaje: el `Makefile`, el `docker-compose.yml`, `ci.yml`, los hooks y
el `.gitignore` se llenan con `commands`, `docker`, `port`, `env`, `gitignore` y `migrationTriggers` de los stacks
elegidos. Por eso `make test` es `make test` en cualquier combinación.

**Cómo se arma cada skill del proyecto:** `SKILL.md` = frontmatter + `core/skills/<skill>.md` + la parte del stack
(`stacks/<tipo>/<stack>/skills/<skill>.md`). `docker` junta el core con las partes de los dos stacks. El proyecto
recibe un solo archivo por skill, sin referencias a otros stacks. Una regla común se corrige una vez en `core/`.

**Frontmatter de `/project`:**

```yaml
name: project
description: Create a new full-stack project (backend, frontend, Docker, migrations, Terraform, CI) with its own Claude skills, for any stack in the catalog.
argument-hint: <frontend> <backend> [name] [--no-terraform] [--no-ci]
disable-model-invocation: true
```

### Agregar un stack nuevo

1. Crear `stacks/<tipo>/<nombre>/` copiando el stack más parecido del mismo tipo.
2. Llenar `stack.json`: alias que no choquen con otros stacks, comandos, imagen, ORM, variables.
3. Escribir las partes de `skills/` con las mismas secciones que los demás stacks del tipo (ver "Contenido de cada
   skill del proyecto").
4. Armar `template/` con la misma división en capas, en los nombres y convenciones del lenguaje.
5. Probar `/project <otro-stack> <nuevo>` hasta que pase la verificación completa.

`/project` no cambia. Si un stack necesita algo que `stack.json` no describe, se agrega el campo al esquema para
todos, no un caso especial en la skill.

## Flujo de `/project`

1. **Leer el catálogo** (`stacks/*/*/stack.json`) y resolver los argumentos contra los alias. Lo que falte o no
   exista se pregunta todo junto una vez, listando los stacks disponibles.
2. **Mostrar el árbol** que se va a crear, con los stacks resueltos, y esperar el OK.
3. **Versiones**, con dos fuentes y cada una para lo suyo. Los templates no traen versiones.
   - **Número exacto:** el registro de cada paquete, con el comando `versionCheck` del `stack.json`
     (`npm view <pkg> version`, PyPI `https://pypi.org/pypi/<pkg>/json`, NuGet `dotnet package search <pkg>`,
     etiquetas de Docker Hub para las imágenes). Es la fuente de verdad: se fija ese número exacto en el manifiesto.
   - **Cómo se usa esa versión:** context7 (`resolve-library-id` + `query-docs`) para la documentación de la versión
     elegida: sintaxis de configuración, APIs que cambiaron, opciones nuevas o eliminadas entre versiones mayores.
     Si el template usa una API que esa versión ya no tiene, se corrige el template antes de seguir.
   - Si las dos fuentes no coinciden en la versión mayor, se avisa y se usa la del registro.
4. **Crear, en orden:**
   1. raíz desde `core/templates/`, llena con los `stack.json` elegidos;
   2. `backend/`, `frontend/` e `infrastructure/` desde el `template/` de cada stack;
   3. `.github/` si corresponde;
   4. `.claude/`: settings, hooks y las cinco skills armadas como se explica arriba;
   5. `git init` y un primer commit (sin co-author).
5. **Instalar dependencias** con el `commands.install` de cada stack, dentro de su carpeta, nunca en la raíz.
6. **Verificar:** typecheck → lint → tests → `make up` → `GET /health` responde 200 → `make migration-generate`
   produce una migración vacía → `make infra-validate`. Si algo falla, se arregla antes de terminar.
7. **Resumen final:** qué se creó, la URL del front y del back, y qué skill leer para cada tarea.

**Reglas:** solo esqueleto, sin dominio (un recurso `Foo` de ejemplo solo si se pide); ninguna carpeta vacía;
comandos que sirvan en Windows y macOS; nunca imprimir valores del `.env`; nada propio de un stack dentro de
`SKILL.md` ni de `core/`.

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
6. **Tests:** unit para código puro, junto al código; integración para cada ruta y status contra una base de datos
   real; las reglas de negocio se prueban en integración, no con dobles en memoria.
7. **Checklist para agregar `Foo`:** modelo → migración → repositorio + unit of work → caso de uso → entrada HTTP →
   tests → copiar el contrato al front.
8. **Checklist de revisión** con preguntas de sí/no; cada "no" es un hallazgo.

**Cada archivo de stack (`fastapi.md`, `nestjs.md`, `dotnet.md`), con las mismas secciones:**

| Sección | Ejemplo (FastAPI) |
|---|---|
| Stack y versiones | Python, `uv`, FastAPI, SQLModel, Alembic, pytest |
| Árbol concreto | `routers/foos_router.py`, `use_cases/foos/create_foo/...`, `persistency/repositories/foo/...` |
| Tabla de nombres | port/adapter, unit of work, command/query/handler, contract, router, tests |
| Clases base | esqueleto de `BaseRepository`, `UnitOfWork`, `BaseHandler[TReq, TRes]` |
| Wiring | FastAPI `Depends` / Nest modules + `APP_*` / .NET `Add<Layer>()` en `DependencyInjection.cs` |
| Errores → HTTP | `exception_handler` / `ExceptionFilter` / `ApiExceptionFilter` |
| Configuración | `pydantic-settings` / Zod `validateEnv` / `IOptions` + `ValidateOnStart` |
| Tests | runner, fixtures, base de datos de test aislada |
| Checklist `Foo` concreta | los pasos de `SKILL.md` con rutas reales |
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

**Se activa:** al tocar cualquier archivo que el ORM mapea (rutas exactas en la referencia de cada ORM).

**`core.md`:**

1. **Rutina:** terminar la edición → base de datos al head → generar con nombre descriptivo → **leer el archivo
   generado** → aplicar.
2. **Qué revisar:** rename que sale como drop + create (pierde datos), tipos y constraints, valores de enums, índices
   no buscados, conversión de datos en un cambio de tipo.
3. **Reglas fijas:** el schema cambia solo por migraciones (`synchronize: false`, nunca `EnsureCreated`); las aplica
   un servicio one-shot antes del backend; **un hook nunca genera migraciones solo**, como mucho lo recuerda.
4. **Cuándo no migrar:** comentarios, cambios de tipo solo de TypeScript o Python, helpers que no son columnas.

**Cada archivo de ORM (`alembic.md`, `typeorm.md`, `efcore.md`):**

| Sección | TypeORM | Alembic | EF Core |
|---|---|---|---|
| Archivos que la disparan | `*.entity.ts` | `models/*.py` | entidades, `*Configuration.cs`, `DbSet` |
| Genera / aplica / revierte / lista / vacía | `migration:generate/run/revert/show/create` | `revision --autogenerate`, `upgrade head`, `downgrade -1` | `migrations add/remove`, `database update` |
| Cómo ve un modelo nuevo | glob de entities | re-export en `__init__.py` | `ApplyConfigurationsFromAssembly` |
| Trampas propias | rename = drop + create | falta `postgresql_using` | precisión de decimales, `OwnsOne` |
| Target sugerido | `make migration-generate name=X` | igual | igual |

## 4. `docker`

**Se activa:** al crear o cambiar un Dockerfile, `docker-compose.yml` o los targets de Docker del Makefile.

**`core.md`:**

1. **Dockerfile multi-stage:** `base`, `dev` (hot reload), `build`, `prod` (sin root, solo dependencias de
   runtime), `migration` (corre las migraciones y sale). Siempre `.dockerignore`.
2. **Compose:** base de datos con `healthcheck`; `migrations` one-shot con
   `condition: service_completed_successfully` en el backend; `src` montado; un solo `.env` en la raíz;
   `${VAR:?}` para obligatorias y `${VAR:-}` para opcionales; puertos desde el `.env`.
3. **El Makefile es la interfaz:** `up`, `down`, `clean`, `build`, `logs`, `migrate`, `migration-generate`, `test`.
4. **Trampas:** lo que está fuera de `src/` necesita rebuild; cambiar el `.env` necesita `up` para recrear; sin el
   mount de migraciones, `up` aplica migraciones viejas y reporta éxito.
5. **Windows y macOS:** sin rutas absolutas ni scripts que dependan de bash en el host.

**Archivos de stack:** `node.md` (pnpm o Bun, Vite con `--host 0.0.0.0`, polling en Docker Desktop), `python.md`
(`uv sync --frozen`, uvicorn `--reload`, etapa `migration` con Alembic), `dotnet.md` (etapa `restore`,
`dotnet watch`, imagen de un worker aparte).

## 5. `terraform`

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
3. **Deploy:** build de la imagen → push a ECR → tarea ECS de migraciones → actualizar el servicio → sync del front
   a S3 → invalidar CloudFront.

**`aws-ecs.md`:** catálogo de módulos con inputs y outputs clave (`network`, `rds`, `ecr`, `ecs-backend`,
`ecs-migrations`, `alb`, `frontend-static`, `github-oidc`, `iam`, `monitoring`) y qué apagar para gastar menos
(NAT gateway, multi-AZ, CloudFront), según las decisiones de interviewer-platform.

---

## Segunda tanda

| Pieza | Contenido |
|---|---|
| skill `ci-github-actions` | un job por carpeta, `working-directory`, cache; deploy que depende de los jobs y solo corre en `main` |
| skill `api-contract` | copiar los schemas del backend (Pydantic o Zod) al frontend en el mismo commit |
| stacks nuevos | Django, Go, Spring, Vue... cada uno como una carpeta más del catálogo |

## Orden de trabajo

1. **El motor genérico con dos stacks por tipo a la vez:** `SKILL.md` de `/project`, `core/` completo, el esquema
   de `stack.json`, y los stacks `fastapi` + `nestjs` (backend), `react-vite` + `nextjs` (frontend) y `aws-ecs`.
   Hacer dos por tipo desde el principio obliga a que nada propio de un lenguaje se cuele en `core/` o en
   `SKILL.md`.
2. **Probar las cuatro combinaciones:** `/project react python`, `/project react nest`, `/project next python` y
   `/project next nest`, cada una en una carpeta temporal, hasta `make up` y `GET /health` en 200, en macOS y en
   Windows.
3. **`dotnet`**, siguiendo "Agregar un stack nuevo". Si hace falta tocar `/project` o `core/` para que entre, el
   motor no era genérico: se corrige ahí.
4. **La segunda tanda.**

Al terminar cada paso: `make config` para copiar la skill a `~/.claude/skills/`, agregar una línea al README
(sección de skills) y commit en main sin co-author.

## Prompt para implementarlo (Windows)

Antes, en Windows:

1. Clonar claude-setup y correr `make install` (sin `make`: `winget install ezwinports.make`).
2. Clonar los proyectos (interviewer-platform, bmi-tracker, Take_Home) y copiar a mano `interview-starter`, que no
   es repo git, todo dentro de una carpeta `Interviews`. Los remotos usan alias SSH de la Mac (`git@daniel:`): clonar
   por HTTPS o crear los mismos alias en `~/.ssh/config`.
3. Abrir Docker Desktop.
4. Abrir Claude Code en `claude-setup` y agregar la carpeta `Interviews` a la sesión.

Después, pegar:

```text
Estoy en Windows. La carpeta de trabajo es mi repo claude-setup, y agregué a la sesión la carpeta Interviews, donde están mis proyectos. Primero detecta las rutas reales de las dos carpetas.

Objetivo: implementar la skill de usuario /project que describe docs/project-kit-plan.md de claude-setup. /project crea un proyecto completo para cualquier combinación de stacks (por ejemplo `/project react python` o `/project next nest`): estructura de backend/, frontend/ e infrastructure/; archivos de la raíz (docker-compose.yml, Makefile, .env.example, .env, .gitignore, README.md, CLAUDE.md, CI); y las skills propias del proyecto en .claude/skills/ (backend-structure, frontend-structure, migrations, docker, terraform), escritas solo para los stacks elegidos. Tiene que ser genérico: /project y core/ no saben nada de ningún lenguaje, y todo lo propio de un stack vive en su carpeta del catálogo (stacks/<tipo>/<stack>/ con stack.json, skills/ y template/).

FASE 1: leer y confirmar. No crees archivos todavía.
1. Lee completo docs/project-kit-plan.md.
2. Lee las skills, CLAUDE.md, .claude/settings.json, .claude/hooks/, los Dockerfile, docker-compose.yml, Makefile y Terraform de cada proyecto de Interviews: interviewer-platform (FastAPI + React/Vite), interview-starter (NestJS + React/Vite), bmi-tracker (NestJS/Bun + React/Vite + Terraform) y Take_Home (.NET + Next.js). Son la fuente de las reglas y de los templates.
3. Dime qué falta o qué contradice el plan comparado con los proyectos, y qué decisiones tengo que tomar antes de implementar. Espera mi OK.

FASE 2: implementar el paso 1 del "Orden de trabajo" del plan, después de mi OK.
- Crea config/skills/project/ con SKILL.md (frontmatter con disable-model-invocation: true y argument-hint), core/skills/, core/templates/ y stacks/ para fastapi, nestjs, react-vite, nextjs y aws-ecs. Construye dos stacks por tipo a la vez, para que nada propio de un lenguaje se cuele en core/ ni en SKILL.md.
- Versiones: el número exacto sale del registro de cada paquete (npm view, PyPI JSON, NuGet, etiquetas de Docker Hub) mediante el versionCheck de cada stack.json. La forma de usar cada versión sale de context7 (resolve-library-id + query-docs, con las librerías de "docs" de cada stack.json). Los templates no llevan versiones fijas: /project las resuelve en cada ejecución. Usa context7 también mientras escribes los templates, para no usar APIs viejas.
- Reglas del contenido: sin nombres de dominio de mis proyectos (usa Foo/foos), comandos que funcionen en Windows y macOS, sin rutas absolutas, sin escape hatches (ni any ni ts-ignore), y el .env nunca se imprime.
- Toma de cada proyecto lo mejor y anótalo en el plan si algo cambia: la forma de interview-starter (project-structure) y Take_Home; FastAPI llevado a esa forma; Docker y compose con el servicio migrations one-shot; Terraform con la estructura de bmi-tracker.
- Integra con claude-setup: comprueba que scripts/apply-config.js copie la skill con subcarpetas y que scripts/uninstall.js la borre; agrega una línea al README; corre make test.

FASE 3: probar.
- Corre `make config` y, en una carpeta temporal fuera de los repos, prueba las cuatro combinaciones: `/project react python demo1`, `/project react nest demo2`, `/project next python demo3` y `/project next nest demo4`. Si no puedes invocar /project desde esta sesión, sigue su SKILL.md paso a paso como si lo hubieras invocado.
- Cada combinación tiene que pasar la verificación completa del plan: install, typecheck, lint, tests, make up, GET /health con 200, una migración generada vacía y make infra-validate. Lo que falle se corrige en el kit (core/, stacks/ o SKILL.md), no en el proyecto generado. Después vuelve a generarlo y a probarlo.
- Al final dame una tabla con cada combinación y el resultado de cada paso, y borra las carpetas demo.

Commits en main de claude-setup, sin línea de co-author, uno por fase o por stack terminado. No hagas push sin preguntarme.
```

En la fase 3, `make up` levanta 4 stacks seguidos en Docker y puede tardar varios minutos.
