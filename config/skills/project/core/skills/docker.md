---
name: docker
description: How this project runs in Docker - the Dockerfiles, docker-compose.yml, the Makefile and the root .env. Use before creating or changing a Dockerfile, a compose service, a make target or an environment variable, and when a container behaves oddly (stale code, missing variable, old migrations).
---
# Docker

## Dockerfiles: multi-stage

Each service's Dockerfile has the same stages:

- `tools`: the runtime and the package manager, no project files. `make lock` and `make add-*`
  run here with the folder mounted, so a lockfile is written before any image needs one.
- `base`: the manifest and the lockfile.
- `dev`: every dependency, hot reload; compose mounts the source over it.
- `build`: the production build, when the stack compiles.
- `prod`: runtime dependencies only, no tests, not root.
- `migration` (backend): runs the migrations and exits.

Always a `.dockerignore`: dependencies, build output and `.env` never enter the build context.

## Compose

- `database` has a healthcheck, and its init script creates `<DB_NAME>_test` beside the app
  database (only when the volume is empty: `make clean` then `make up` to rerun it).
- `migrations` is one-shot; the backend waits for `service_completed_successfully`.
- The source folders are mounted, so edits reload without a rebuild.
- One `.env` at the root. Required values are `${VAR:?message}`, optional ones `${VAR:-}`:
  a bare `${VAR}` that is missing becomes `""` and fails late, far from its cause.
- Host ports come from the `.env`; change them there, not in the compose file.
- `<service>-tools` services (profile `tools`) mount a whole folder and exist for `make lock`
  and `make add-*`.

## The Makefile is the interface

Every target is `docker compose run --rm <service> ...`: nothing of the stack is installed on the
host, and CI calls the same targets. A new command is a new target, written so it runs in `cmd`
too: no `test`, `if`, `awk` or `sed` in a recipe; use make's `$(if ...)` and `$(error ...)`.

## Traps

- **Only the mounted folders reload.** A manifest, a lockfile, a Dockerfile or a config file beside
  the source needs `make build` (or `make up`, which rebuilds).
- **Changing the `.env` does not reach a running container.** `make up` recreates what changed.
- **Without the source mount, `migrations` runs the migrations frozen in the image** and reports
  success while the schema stays behind.
- **File watching through Docker Desktop** (Windows and macOS) can miss changes: the dev servers
  here poll.
- **A dependency installed on the host is not in the image.** Use `make add-<folder> pkg=<name>`.
- **CRLF breaks shell scripts in a container.** `.gitattributes` keeps every file LF.

## Windows and macOS

No absolute paths, no host shell scripts: the Makefile calls `docker compose` and nothing else.
