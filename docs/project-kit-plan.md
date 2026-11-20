# project-kit: crear un proyecto completo con `/project`

Plan para una skill de usuario `/project` en este repo (`config/skills/project/`). Sale del análisis de las skills
de los proyectos en `Documents/Interviews/` (2026-11-20). Todavía no está implementado.

## La idea final

```
/project react python
```

crea un proyecto nuevo, listo para `make up`, con:

1. **La estructura de paquetes** de cada carpeta: `backend/` (FastAPI), `frontend/` (React + Vite) e
   `infrastructure/` (Terraform), cada una con sus carpetas y archivos base.
2. **Los archivos de la raíz:** `docker-compose.yml`, `Makefile`, `.env.example`, `.env`, `.gitignore`,
   `README.md`, `CLAUDE.md` y `.github/workflows/ci.yml`.
3. **Las skills del proyecto** en `.claude/skills/`, escritas solo para el stack elegido: `backend-structure`
   (FastAPI), `frontend-structure` (React + Vite), `migrations` (Alembic), `docker` y `terraform`. Una sesión de
   Claude en ese proyecto nunca ve reglas de Nest ni de .NET.
4. **La configuración de Claude del proyecto:** `.claude/settings.json` (deny para `.env`, hooks) y `.claude/hooks/`.

### Argumentos

| Argumento | Valores (con alias) | Por defecto |
|---|---|---|
| frontend | `react` (React + Vite), `next` (Next.js) | se pregunta |
| backend | `python` / `fastapi`, `nest` / `nestjs`, `dotnet` | se pregunta |
| nombre | cualquier nombre de carpeta, tercer argumento | se pregunta |
| opciones | `--no-terraform`, `--no-ci` | Terraform y CI incluidos |

El orden de frontend y backend da igual (`/project python react` hace lo mismo). Si falta algo, la skill pregunta
todo junto una sola vez. El proyecto se crea en `./<nombre>/`; si la carpeta existe y no está vacía, se detiene.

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

## Lo que genera `/project react python`

```
<nombre>/
├── .claude/
│   ├── settings.json           deny Read/Edit de .env; hooks del proyecto
│   ├── hooks/                  guard_install, protect_config, guard_commit, related_tests, migration_reminder
│   └── skills/
│       ├── backend-structure/  SKILL.md solo para FastAPI
│       ├── frontend-structure/ SKILL.md solo para React + Vite
│       ├── migrations/         SKILL.md solo para Alembic
│       ├── docker/             SKILL.md de este compose y estos Dockerfiles
│       └── terraform/          SKILL.md de esta infraestructura
├── backend/
│   ├── Dockerfile              etapas base, dev, build, prod, migration
│   ├── pyproject.toml  uv.lock  alembic.ini
│   └── src/
│       ├── main.py             bootstrap
│       ├── config/             env/ (pydantic-settings), database/, logging/
│       ├── routers/            health_router.py + http/ (manejo de errores)
│       ├── use_cases/          shared/base_handler.py; un paquete por grupo, una carpeta por caso de uso
│       ├── persistency/
│       │   ├── models/         base/ (BaseModel, BaseUUIDModel) + __init__.py que re-exporta
│       │   ├── repositories/   base_repository.py (port) + base_repository_adapter.py
│       │   ├── transactions/   unit_of_work.py (port) + unit_of_work_adapter.py
│       │   └── checks/         database/ (health)
│       ├── shared/domain/      errores de dominio
│       └── alembic/            env.py, versions/
│   └── tests/                  conftest.py, unit/, integration/
├── frontend/
│   ├── Dockerfile              etapas base, dev, build, prod
│   ├── package.json  vite.config.ts  tsconfig.json  index.html  components.json
│   └── src/
│       ├── main.tsx            providers + router
│       ├── routes/             __root.tsx, index.tsx
│       ├── components/         RootLayout/, ui/ (una carpeta por primitiva)
│       ├── shared/             api/ (cliente, errores, query client), config/ (env validado)
│       └── test/               harnesses
├── infrastructure/
│   ├── bootstrap/              bucket S3 del state
│   ├── modules/                network, rds, ecr, ecs-backend, ecs-migrations, alb, frontend-static, github-oidc
│   ├── environments/prod/      main.tf, backend.tf, variables.tf, terraform.tfvars.example
│   └── README.md
├── .github/workflows/ci.yml    un job por carpeta (backend, frontend, infra)
├── docker-compose.yml          database (healthcheck), migrations (one-shot), backend, frontend, terraform
├── Makefile                    up, down, clean, build, logs, migrate, migration-generate, test, lint, typecheck,
│                               infra-validate, infra-plan, infra-apply
├── .env.example                todas las variables, con valores de ejemplo y comentarios; se commitea
├── .env                        copia de .env.example con valores locales (contraseña de la base generada);
│                               en .gitignore
├── .gitignore                  .env, *.tfstate, *.tfvars, node_modules, .venv, dist
├── README.md                   cómo arrancar, comandos de make
└── CLAUDE.md                   stack, comandos, reglas duras, qué skill leer para qué
```

Sin `--no-terraform`, `infrastructure/`, su servicio en compose y sus targets de make se crean; con la opción, no.
Lo mismo con `--no-ci` y `.github/`.

## El kit en este repo

```
config/skills/project/
├── SKILL.md                    la skill /project: argumentos, preguntas, orden de creación, verificación
├── skills/                     las partes con las que se arman las skills del proyecto nuevo
│   ├── backend-structure/      core.md + fastapi.md  nestjs.md  dotnet.md
│   ├── frontend-structure/     core.md + react-vite.md  nextjs.md
│   ├── migrations/             core.md + alembic.md  typeorm.md  efcore.md
│   ├── docker/                 core.md + python.md  node.md  dotnet.md
│   └── terraform/              core.md + aws-ecs.md
└── templates/                  archivos reales con placeholders ({{PROJECT}}, {{BACKEND_PORT}}, ...)
    ├── root/                   Makefile, docker-compose.yml, .env.example, .gitignore, README.md, CLAUDE.md,
    │                           ci.yml, .claude/settings.json, .claude/hooks/*
    ├── backend/fastapi/        el árbol de backend/ de arriba
    ├── backend/nestjs/
    ├── backend/dotnet/
    ├── frontend/react-vite/
    ├── frontend/nextjs/
    └── infrastructure/aws-ecs/
```

**Cómo se arma cada skill del proyecto:** `SKILL.md` = frontmatter + `core.md` + el archivo del stack elegido
(`backend-structure` para FastAPI = `core.md` + `fastapi.md`). El proyecto recibe un solo archivo por skill, sin
referencias a otros stacks. `core.md` tiene las reglas que valen para todos; el archivo del stack, las rutas,
nombres, comandos y trampas concretas. Así una regla común se corrige en un solo lugar.

**Frontmatter de `/project`:**

```yaml
name: project
description: Create a new full-stack project (backend, frontend, Docker, migrations, Terraform, CI) with its own Claude skills.
argument-hint: <frontend> <backend> [name] [--no-terraform] [--no-ci]
disable-model-invocation: true
```

## Flujo de `/project`

1. **Leer los argumentos** y resolver alias. Lo que falte (stack, nombre) se pregunta todo junto una vez.
2. **Mostrar el árbol** que se va a crear, con el stack resuelto, y esperar el OK.
3. **Versiones:** consultar con context7 la versión estable actual de cada framework y librería, y fijarlas exactas
   en `pyproject.toml` / `package.json`. Los templates no traen versiones.
4. **Crear, en orden:**
   1. raíz: `Makefile`, `docker-compose.yml`, `.env.example`, `.env`, `.gitignore`, `README.md`, `CLAUDE.md`;
   2. `backend/` desde `templates/backend/<stack>/`;
   3. `frontend/` desde `templates/frontend/<stack>/`;
   4. `infrastructure/` y `.github/` si corresponden;
   5. `.claude/`: settings, hooks y las cinco skills armadas como se explica arriba;
   6. `git init` y un primer commit (sin co-author).
5. **Instalar dependencias** dentro de cada carpeta (`uv sync`, `pnpm install`), nunca en la raíz.
6. **Verificar:** typecheck → lint → tests → `make up` → `GET /health` responde 200 → `make migration-generate`
   produce una migración vacía → `make infra-validate`. Si algo falla, se arregla antes de terminar.
7. **Resumen final:** qué se creó, la URL del front y del back, y qué skill leer para cada tarea.

**Reglas:** solo esqueleto, sin dominio (un recurso `Foo` de ejemplo solo si se pide); ninguna carpeta vacía;
comandos que sirvan en Windows y macOS; nunca imprimir valores del `.env`.

---

## Contenido de cada skill del proyecto

Lo que sigue describe cada `core.md` y lo que agrega el archivo de cada stack. En el proyecto generado ambos
quedan unidos en un solo `SKILL.md`, ya escrito para el stack elegido.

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
| stack `.NET` | `backend/dotnet/` en templates y `dotnet.md` / `efcore.md` en las partes |

## Orden de trabajo

1. **FastAPI + React + Vite completo:** `SKILL.md` de `/project`, las partes `core.md` + `fastapi.md` /
   `react-vite.md` / `alembic.md` / `python.md` / `node.md` / `aws-ecs.md`, y los templates `root/`,
   `backend/fastapi/`, `frontend/react-vite/`, `infrastructure/aws-ecs/`.
2. **Probarlo:** `/project react python demo` en una carpeta temporal tiene que terminar con `make up` y
   `GET /health` en 200, en macOS y en Windows.
3. **Nest y Next:** `nestjs.md`, `typeorm.md`, `nextjs.md` y sus templates. Probar `/project next nest`.
4. **.NET y la segunda tanda.**

Al terminar cada paso: `make config` para copiar la skill a `~/.claude/skills/`, agregar una línea al README
(sección de skills) y commit en main sin co-author.
