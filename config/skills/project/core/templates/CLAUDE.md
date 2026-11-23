# CLAUDE.md

@@PROJECT@@: separate projects in one repo, each with its own manifest and lockfile, run with
Docker Compose through `make`. No domain yet: add it following the skills.

@@CLAUDE_STACKS@@

## Commands

Every target runs in a container (`docker compose run`); the host needs only Docker and make.
Run `make` alone for the list.

```bash
make up / down / clean        # clean also deletes the database volume
make lint / typecheck         # what CI runs, with test-unit and test-int
make test-unit                # no database
make test-int                 # against <DB_NAME>_test, never the dev database
make migrate                  # apply pending migrations
make migration-generate name=AddFoo
make migration-check          # model and migrations agree, creates no file
make add-backend pkg=<name>   # dependencies: never install on the host (add-frontend too)
make lock                     # after editing a manifest by hand
```

## Which skill to read

- `backend-structure`: where a backend file goes, layers, naming, the checklist to add `Foo`.
- `frontend-structure`: components, API calls, data hooks, routes, UI primitives.
- `migrations`: any change to a file the ORM maps.
- `docker`: Dockerfiles, `docker-compose.yml`, the Makefile.
@@TERRAFORM_SKILL@@@@BMAD_SKILL@@

## Hard rules

- **The schema changes only through migrations.** Generate, read the file, apply.
- **Contracts are mirrored by hand** between backend and frontend, in the same commit.
- **No escape hatches:** no `any`-style types, no comments that switch a check off.
- **Never read or print `.env`.** Change `.env.example` and tell the user to update `.env`.
- **Dependencies are installed in containers**, with `make add-<folder>` or `make lock`.
- **`.claude/settings*.json` and `.claude/hooks/` are edited by the user by hand.**
- **Comments in English, short, saying why.**
@@CLAUDE_RULES@@

## Environment

One `.env` at the root, read by compose. The apps never read it: compose passes each service
its variables. Changing it needs `make up` to recreate the containers.
