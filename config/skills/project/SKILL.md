---
name: project
description: Create a new project (backend, optional frontend, Docker, migrations, optional Terraform, CI) with its own Claude skills, for any stack in the catalog - also a backend alone, such as the scraper with its Telegram bot.
argument-hint: [<frontend>] <backend> [name] [--terraform] [--no-ci] [--no-bmad]
disable-model-invocation: true
---
# /project

Arguments: `$ARGUMENTS`

Creates `./<name>/` from the catalog in `${CLAUDE_SKILL_DIR}/stacks/`. A script writes every file;
you ask, check versions, verify and summarise. Nothing about a language lives in this file: what a
stack needs comes from its `stack.json`.

The script: `node "${CLAUDE_SKILL_DIR}/scripts/render.mjs" ...` (below as `render`).

## Rules

- **Never write a project file by hand.** `render` creates them all in one call. If verification
  fails, fix the generated project to finish this run, and report the failure as a kit bug.
- **Never read or print `.env`** (it holds a generated password). Compare env files by key names only.
- Skeleton only, no domain. A `Foo` example only if the user asks for one.
- Commands must work on Windows and macOS: everything goes through `make`, which runs in containers.

## 1. Resolve the arguments

Run `render catalog`. Map each argument to a stack by its aliases (order does not matter: an alias
belongs to one kind); what is not an alias or an option is the name. The frontend is optional:
`/project scraper <name>` is a backend alone. If the backend or the name is missing or unknown, or
an argument looks like a frontend that is not in the catalog, list the stacks with their aliases
and ask for everything missing **in one question**. A backend whose `stack.json` has `extends` is
its parent plus its own files (`scraper` is `fastapi` plus the scraping worker, the browser
service and the Telegram bot). Options: `--terraform` (adds `infrastructure/`; needs a frontend), `--no-ci`,
`--no-bmad` (skips the BMad Method, which every project gets by default, always at its latest
version: it is not in `check-versions`).

Stop if `./<name>/` exists and is not empty.

## 2. Versions

Run `render check-versions [<frontend>] <backend>` (add the infrastructure stack's name with
`--terraform`). Each row has `tested`, `latest`, `newer`, `major`, and maybe `hold` (why it is pinned).

- Nothing newer, or only rows with a `hold`: use the tested versions.
- Newer versions: show a table (stack, package, tested, latest, major?) and ask whether to update.
  The default is the tested versions.
- If the user picks a new **major**, look up its breaking changes with context7
  (`resolve-library-id`, then `query-docs` with the row's `docs` libraries), and say whether the
  templates use anything that version removed. Write the chosen versions to a JSON file in the
  scratchpad, shaped `{ "<stack>": { "<key>": "<version>" } }`, and pass it as `--versions <file>`.
  That run uses an untested version: say so in the final summary.

## 3. Show the plan and wait

Run `render <args> --dry-run` and show the tree with the stacks and versions. Wait for the OK.

## 4. Create

`render [<frontend>] <backend> <name> [--terraform] [--no-ci] [--no-bmad] [--versions <file>]` (one call; the
permission prompt here is expected). It prints the files it created, never their contents.

## 5. Build

In `./<name>/`: `make lock` (writes the lockfiles in containers), then `make build`.

Unless `--no-bmad`: `make bmad lang=<the language of this conversation, in English: Spanish, English...>`.
`lang` is only the chat; what BMAD writes into the project stays in English (`doc_lang`, default English).
It downloads `bmad-method@latest` and installs its `bmm` module into `_bmad/` and its skills into
`.claude/skills/`. Check that both exist and note the version the installer printed.

## 6. Verify, in order

`make lint` → `make typecheck` → `make test-unit` → `make up` (it waits until every service passes its
healthcheck, and fails naming the one that does not) → `docker compose ps` shows each service
`healthy`, and `migrations` exited 0 → `GET http://localhost:<BACKEND_HOST_PORT>/health` answers 200
(the port is in the README) → `make test-int`
→ `make migration-check` → with `--terraform`, `make infra-validate`.

If a step fails: read the output, fix it in the generated project, rerun from that step, and list
the failure in the summary as a bug to fix in the kit (claude-setup).

## 7. First commit

`git init`, `git add -A`, `git commit -m "Create <name> with /project"` with no co-author line. The
lockfiles go in this commit. Then `make down`.

## 8. Summary

- What was created (stacks, with or without Terraform and CI) and the versions used, marking any
  untested one.
- Frontend (if any) and backend URLs from the README. For `scraper`: how to set `TELEGRAM_BOT_TOKEN`
  and `TELEGRAM_CHAT_IDS` (the backend README), and that a new project scrapes no store yet.
- Which project skill to read for what: `ub-mode` (the process of every code change),
  `backend-structure`, `frontend-structure` (with a frontend), `migrations`, `docker`, and `terraform` when present.
- Unless `--no-bmad`: the BMAD version installed, and that its agents follow the structure skills
  and `ub-mode`.
- Any step that failed and how it was fixed (a kit bug to report).
