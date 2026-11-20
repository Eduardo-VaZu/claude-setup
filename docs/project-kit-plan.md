# project-kit: plan de skills para crear proyectos desde cero

Plan para un plugin `project-kit` en este repo (`plugins/project-kit/`) con skills genéricas de backend, frontend,
migraciones, scaffolding, Docker y Terraform. Sale del análisis de las skills de los proyectos en
`Documents/Interviews/` (2026-11-20). Todavía no está implementado.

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

## Cómo carga Claude cada pieza

| Pieza | Cuándo entra al contexto | Tamaño meta |
|---|---|---|
| `name` + `description` (frontmatter) | siempre, en cada sesión | 1-3 líneas: decide cuándo se activa |
| `SKILL.md` | cuando la tarea coincide con la descripción | ≤ 200 líneas |
| `reference/<stack>.md` | solo cuando Claude lo abre, según el stack detectado | lo que haga falta |
| `templates/` (solo scaffold-project) | cuando copia los archivos | archivos reales |

Una sesión de FastAPI nunca carga lo de .NET. Va como plugin y no en `config/skills/` porque las skills de usuario
se anuncian en todas las sesiones; un plugin se activa o desactiva.

## Árbol del plugin

```
plugins/project-kit/
├── .claude-plugin/plugin.json
└── skills/
    ├── backend-structure/
    │   ├── SKILL.md
    │   └── reference/ nestjs.md  fastapi.md  dotnet.md
    ├── frontend-structure/
    │   ├── SKILL.md
    │   └── reference/ react-vite.md  nextjs.md
    ├── migrations/
    │   ├── SKILL.md
    │   └── reference/ typeorm.md  alembic.md  efcore.md
    ├── scaffold-project/
    │   ├── SKILL.md
    │   └── templates/ root/  nestjs/  fastapi/  dotnet/  react-vite/  nextjs/
    ├── docker/
    │   ├── SKILL.md
    │   └── reference/ node.md  python.md  dotnet.md
    └── terraform/
        ├── SKILL.md
        └── reference/ aws-ecs.md
```

Reglas para todas: sin nombres de dominio de los proyectos (`Foo` / `foos` como placeholder), comandos que sirvan en
Windows y macOS, versiones consultadas con context7 al crear el proyecto y fijadas exactas.

---

## 1. `backend-structure`

**Se activa:** al agregar o cambiar endpoints, casos de uso, repositorios, modelos o tests del backend, o al decidir
dónde va un archivo.

**`SKILL.md`:**

1. **Detectar el stack:** `package.json` con `@nestjs/core` → `reference/nestjs.md`; `pyproject.toml` con `fastapi`
   → `reference/fastapi.md`; `*.csproj` → `reference/dotnet.md`. Si el repo ya tiene estructura, se respeta y las
   reglas se aplican dentro de ella.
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

**Cada `reference/<stack>.md`, con las mismas secciones:**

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

**`SKILL.md`:**

1. **Detectar:** `next` en las dependencias → `reference/nextjs.md`; `vite` → `reference/react-vite.md`.
2. **Una carpeta por componente:**
   ```
   components/<Component>/
     index.tsx         solo JSX, lee un hook
     apis/             <feature>.contract.ts (Zod) + <feature>.api.ts
     hooks/            <feature>.keys.ts + use-<feature>-queries / -mutations
     constants/        solo si lo comparten 2 o más archivos
     components/<Child>/   la misma forma, recursiva
     tests/<Component>.unit-test.tsx
   ```
3. **Reglas:** el componente no tiene lógica; `apis/` es dominio y `shared/api/` transporte; las cache keys van en
   `hooks/`; un hijo sube a `src/components/` solo cuando lo usa una segunda feature; buscar antes de crear;
   funciones exportadas planas, sin objetos que agrupen métodos.
4. **Errores y toasts:** las mutaciones que fallan se reportan en un solo lugar; los toasts de éxito los decide cada
   hook.
5. **`components/ui/`:** una carpeta por primitiva; lo que el CLI de shadcn deja plano se separa a mano.
6. **Contratos:** copiados a mano del backend, cambian en el mismo commit.
7. **Checklist `Foo`** y **checklist de revisión**.

**Referencias:**

- `react-vite.md`: rutas en `routes/` (TanStack Router), `routeTree.gen.ts` no se edita, variables `VITE_*`
  (públicas, terminan en el bundle), `main.tsx` con providers, Vitest + harnesses en `src/test/`.
- `nextjs.md`: `app/` solo rutas, límite server/client (`"use client"`, solo props serializables),
  `getQueryClient()` nuevo por request en el servidor y único en el browser, `NEXT_PUBLIC_*`, `error.tsx` y
  `not-found.tsx` de una línea.

## 3. `migrations`

**Se activa:** al tocar cualquier archivo que el ORM mapea (rutas exactas en la referencia de cada ORM).

**`SKILL.md`:**

1. **Detectar el ORM** (TypeORM, Alembic, EF Core) y abrir su referencia.
2. **Rutina:** terminar la edición → base de datos al head → generar con nombre descriptivo → **leer el archivo
   generado** → aplicar.
3. **Qué revisar:** rename que sale como drop + create (pierde datos), tipos y constraints, valores de enums, índices
   no buscados, conversión de datos en un cambio de tipo.
4. **Reglas fijas:** el schema cambia solo por migraciones (`synchronize: false`, nunca `EnsureCreated`); las aplica
   un servicio one-shot antes del backend; **un hook nunca genera migraciones solo**, como mucho lo recuerda.
5. **Cuándo no migrar:** comentarios, cambios de tipo solo de TypeScript o Python, helpers que no son columnas.

**Cada referencia:**

| Sección | TypeORM | Alembic | EF Core |
|---|---|---|---|
| Archivos que la disparan | `*.entity.ts` | `models/*.py` | entidades, `*Configuration.cs`, `DbSet` |
| Genera / aplica / revierte / lista / vacía | `migration:generate/run/revert/show/create` | `revision --autogenerate`, `upgrade head`, `downgrade -1` | `migrations add/remove`, `database update` |
| Cómo ve un modelo nuevo | glob de entities | re-export en `__init__.py` | `ApplyConfigurationsFromAssembly` |
| Trampas propias | rename = drop + create | falta `postgresql_using` | precisión de decimales, `OwnsOne` |
| Target sugerido | `make migration-generate name=X` | igual | igual |

## 4. `scaffold-project`

**Se activa:** al crear un proyecto nuevo desde cero o agregarle back o front a un repo vacío.

**`SKILL.md`:**

1. **Preguntar en bloque:** backend (Nest, FastAPI, .NET), frontend (React+Vite, Next), base de datos (Postgres),
   gestor de paquetes, Docker, CI, Terraform.
2. **Mostrar el árbol** que va a crear y esperar el OK.
3. **Crear en orden:**
   1. raíz: `Makefile`, `docker-compose.yml`, `.env.example`, `.gitignore`, `README.md`, `CLAUDE.md`;
   2. backend según `backend-structure`: clases base, health, configuración de entorno validada;
   3. frontend según `frontend-structure`: `shared/api`, query client, providers;
   4. Docker y CI;
   5. `.claude/`: settings con `deny` para `.env` y los hooks del proyecto.
4. **Versiones:** consultadas con context7 en el momento y fijadas exactas; los templates no traen versiones.
5. **Verificar:** instalar → typecheck → lint → tests → `make up` → `GET /health` responde 200. Si algo falla, el
   proyecto no está terminado.
6. **Reglas:** solo esqueleto, sin dominio; un recurso `Foo` de ejemplo solo si se pide; ninguna carpeta vacía.

**`templates/`:** archivos reales con placeholders (`{{PROJECT}}`, `{{BACKEND_PORT}}`, ...). Copiar archivos da un
esqueleto más parejo que escribirlo desde una descripción.

```
templates/root/       Makefile.tmpl, docker-compose.tmpl.yml, .env.example, .gitignore, CLAUDE.md.tmpl
templates/fastapi/    pyproject.toml.tmpl, src/main.py, config/, persistency/base_repository.py, unit_of_work.py,
                      use_cases/shared/base_handler.py, routers/health_router.py, tests/conftest.py, Dockerfile
templates/nestjs/     equivalentes en TS
templates/dotnet/     equivalentes en C#
templates/react-vite/ main.tsx, routes/__root.tsx, shared/api/*, src/test/*, Dockerfile
templates/nextjs/     app/layout.tsx, components/Providers, shared/api/*, Dockerfile
```

## 5. `docker`

**Se activa:** al crear o cambiar un Dockerfile, `docker-compose.yml` o los targets de Docker del Makefile.

**`SKILL.md`:**

1. **Dockerfile multi-stage:** `base`, `dev` (hot reload), `build`, `prod` (sin root, solo dependencias de
   runtime), `migration` (corre las migraciones y sale). Siempre `.dockerignore`.
2. **Compose:** base de datos con `healthcheck`; `migrations` one-shot con
   `condition: service_completed_successfully` en el backend; `src` montado; un solo `.env` en la raíz;
   `${VAR:?}` para obligatorias y `${VAR:-}` para opcionales; puertos desde el `.env`.
3. **El Makefile es la interfaz:** `up`, `down`, `clean`, `build`, `logs`, `migrate`, `migration-generate`, `test`.
4. **Trampas:** lo que está fuera de `src/` necesita rebuild; cambiar el `.env` necesita `up` para recrear; sin el
   mount de migraciones, `up` aplica migraciones viejas y reporta éxito.
5. **Windows y macOS:** sin rutas absolutas ni scripts que dependan de bash en el host.

**Referencias:** `node.md` (pnpm o Bun, Vite con `--host 0.0.0.0`, polling en Docker Desktop), `python.md`
(`uv sync --frozen`, uvicorn `--reload`, etapa `migration` con Alembic), `dotnet.md` (etapa `restore`,
`dotnet watch`, imagen de un worker aparte).

## 6. `terraform`

**Se activa:** al crear o cambiar infraestructura en `infrastructure/` o al preparar un deploy.

**`SKILL.md`:**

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

**`reference/aws-ecs.md`:** catálogo de módulos con inputs y outputs clave (`network`, `rds`, `ecr`, `ecs-backend`,
`ecs-migrations`, `alb`, `frontend-static`, `github-oidc`, `iam`, `monitoring`) y qué apagar para gastar menos
(NAT gateway, multi-AZ, CloudFront), según las decisiones de interviewer-platform.

---

## Segunda tanda

| Skill | Contenido |
|---|---|
| `ci-github-actions` | un job por proyecto, `working-directory`, cache; deploy que depende de los jobs y solo corre en `main` |
| `api-contract` | copiar los schemas del backend (Zod o Pydantic) al frontend en el mismo commit |
| `project-hooks` | `guard_install`, `protect_config`, `guard_commit` y `related_tests` genéricos, como hooks del plugin |

## Orden de trabajo

1. `backend-structure`, `frontend-structure`, `migrations` (Nest, FastAPI, React+Vite, Next).
2. `scaffold-project`, que depende de las tres.
3. `docker` y `terraform`.
4. Referencias de .NET y la segunda tanda.

Al terminar cada tanda: registrar el plugin en `.claude-plugin/marketplace.json` y `plugins.txt`, agregarlo al target
`validate` del `Makefile` y al README, y correr `make validate`.
