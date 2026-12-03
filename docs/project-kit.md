# project-kit: `/project`

`/project` is a user skill in `config/skills/project/` that creates a full project from the stack catalog in
`config/skills/project/stacks/`. This page is the current design. The long planning document it replaces
(decisions of 2026-11-23, build log, the implementation prompt) is in git history: `docs/project-kit-plan.md`.

## What it does

```
/project [<frontend>] <backend> [name] [--terraform] [--no-ci] [--no-bmad] [--versions <file>]

/project react python        React + Vite with FastAPI
/project next nest           Next.js with NestJS
/project scraper <name>      a backend alone (no frontend)
```

It creates `./<name>/`, ready for `make up`, with:

1. `backend/`, `frontend/` when there is one, and `infrastructure/` with `--terraform` (it needs a frontend), in the package structure of each stack.
2. The root files: `docker-compose.yml`, `Makefile`, `.env.example`, `.env`, `.gitignore`, `README.md`, `CLAUDE.md`
   and `.github/workflows/ci.yml`.
3. The project's own skills in `.claude/skills/` (`ub-mode`, `backend-structure`, `frontend-structure` with a frontend,
   `migrations`, `docker`, `terraform` with `--terraform`), written only for the chosen stacks.
4. The project's Claude config: `.claude/settings.json` (deny `.env`, hooks) and `.claude/hooks/`.

Backends are Postgres-backed. The BMad Method is installed in every project (at its latest version) unless `--no-bmad` (how to use it: [bmad.md](bmad.md)). Aliases come from each `stack.json`, order does not matter, and a missing or
unknown argument is asked once, all together. The catalog today: backends `fastapi`, `nestjs` and `scraper` (`fastapi` plus a scraping worker, a browser service and a
Telegram bot, through `extends` in its `stack.json`); frontends `react-vite`, `nextjs`; infrastructure `aws-ecs`.

## Why it is built this way

| Decision | Reason |
|---|---|
| A Node script (`scripts/render.mjs`) writes every file, Claude does not | Same result every time, tested by `make test` without Docker. Claude cannot read `.env.example` (deny rule) nor write a `.env` with a password in it (secret-guard), so the script creates them unseen |
| Tested versions pinned in each `stack.json` | The latest version can break a template mid-run. `check-versions` compares with the registries and asks |
| Every `make` target runs in a container | On Windows the host needs only Docker and make. CI runs the same targets |
| Integration tests against the compose database, in `<db>_test` | Testcontainers is fragile on Windows |
| Terraform is optional | A new project rarely needs AWS on day one |
| User skill with `disable-model-invocation: true`, not a plugin | Invoked as `/project`, and its description costs no context in other sessions. The per-stack skills are templates, never installed: no file in the kit is named `SKILL.md` except `/project`'s |
| Placeholders are `@@NAME@@`; the script fails if one is left | `{{ }}` clashes with GitHub Actions, `__NAME__` with Python |
| Project hooks are Node `.mjs` | `python3` is often missing on Windows |

## The kit

```
config/skills/project/
├── SKILL.md           arguments, versions, runs the script, verifies, summarizes
├── scripts/           render.mjs (catalog | check-versions | render) and render.test.mjs
├── core/              what every project shares: kit.json, skills/, templates/ (root files, hooks, CI)
└── stacks/            one folder per stack: backend/, frontend/, infrastructure/
```

- A file or folder named `dot-x` is written as `.x` (`dot-claude/` becomes `.claude/`), so deny rules do not block the kit.
- A folder `%fact=value%` merges into its parent only when the project has that fact (`hosting`, `terraform`, `ci`).
- Each stack has `stack.json` (aliases, compose service, ports, make `targets`, test layout, env keys, migration
  triggers, hard rules, tested `versions`), `compose.yml`, `skills/` and `template/`.
- Each project skill is `core/skills/<skill>.md` plus the part of every chosen stack that has one.
- The script also writes `.env` (random password), `.claude/hooks/project.json`, `.claude/launch.json` and the Makefile,
  compose, CI and `CLAUDE.md` blocks that come from the `stack.json` files.

`SKILL.md`, `render.mjs` and `core/` know no language. If a stack needs something `stack.json` cannot say, the field
is added to the schema for everyone, never as a special case.

### Add a stack

1. Copy the most similar stack of the same kind to `stacks/<kind>/<name>/`.
2. Fill `stack.json`: aliases that do not clash, service, commands, image, ORM, env, tested versions.
3. Write its `skills/` parts with the same sections as the other stacks of that kind.
4. Build `template/` with the same layers, named as the language does.
5. `make test` (renders every combination), then `/project <other-stack> <new>` until the full verification passes.

## Flow

1. Resolve the arguments against the catalog.
2. `check-versions`; show newer versions and ask (default: tested). For a new major, look up its breaking changes with
   context7 and say so in the summary.
3. `render --dry-run`: show the tree, wait for the OK.
4. `render`: one call (its permission prompt is expected).
5. `make lock`, `make build`; unless `--no-bmad`, `make bmad`.
6. Verify in order: `lint`, `typecheck`, `test-unit`, `up` (waits for every service's healthcheck), `GET /health` is 200, `test-int`, `migration-check`, and
   `infra-validate` with `--terraform`. A failure is fixed in the generated project and reported as a kit bug.
7. `git init` and the first commit (with the lockfiles, no co-author), then `make down`.

## Traps found in practice

- Every Dockerfile has a `tools` stage (runtime and package manager, no project files): a new project has no lockfile,
  and `make lock` writes it in a container before the first build.
- pnpm 12 fails on unapproved install scripts (`pnpm-workspace.yaml` with `allowBuilds`) and on very new releases
  (`minimumReleaseAge`: `make lock` adds exceptions, the file is committed with the lockfile).
- TypeScript is held below 6.1 for typescript-eslint. Nest 12 ships ESM-only packages, so its tests run on Vitest with
  `unplugin-swc`, not Jest.
- `<db>_test` is created by a `.sql` init script with `\gexec`, not a `.sh` (Docker Desktop marks it executable and
  Postgres fails). Alembic needs `alembic.ini`; the Python backend pins `sqlalchemy[asyncio]` for `greenlet`.
- The base classes (repository, unit of work, handler) live in the skills, not the template: the skeleton has no resources.
- Nest listens on 3001 so it does not clash with Next on 3000.

## Not built yet

Skills `ci-github-actions` and `api-contract`, a `dotnet` backend, more stacks (Django, Go, Spring, Vue) and a `--db`
option once there is a second database.
