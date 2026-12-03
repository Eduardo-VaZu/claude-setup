# Using the BMad Method in a `/project` project

Every project `/project` creates gets the [BMad Method](https://github.com/bmad-code-org/bmad-method) unless you pass
`--no-bmad`. BMad adds skills that plan a product (brief, PRD, UX, architecture), slice it into epics and stories, and
build each story. This page covers how the kit installs it and how to use it day to day. For the kit itself, see
[project-kit.md](project-kit.md).

## How it is installed

`/project` runs `make bmad` once, right after `make build`. You can run it again at any time, for example to update:

```bash
make bmad lang=Spanish            # BMad chats in Spanish, writes the project's documents in English
make bmad lang=Spanish doc_lang=Spanish
```

| Variable | Default | Meaning |
|---|---|---|
| `lang` | `English` | The language BMad talks to you in |
| `doc_lang` | `English` | The language of what BMad writes into the project (PRD, architecture, stories) |

The target runs `npx bmad-method@latest install` inside the `bmad` compose service (`node:lts-slim`, `tools` profile,
the project mounted at `/work`), so the host needs only Docker and make. It installs:

- `_bmad/`: the `bmm` module (the one bundled in the npm package; no other module is cloned).
- `.claude/skills/bmad-*`: BMad's skills, next to the project's own skills.

It always takes **the latest release**, on purpose (BMad is not pinned in any `stack.json`). So skill names can change
between projects: the installer prints the version, and the list in `.claude/skills/` is the source of truth.
`_bmad/**/config.user.toml` holds your user name and languages and is git-ignored. Settings shared by the team go in
`_bmad/custom/config.toml`, which is committed.

## How it fits the project's own skills

BMad decides **what** to build. The project skills decide **where and how** the code goes, and the project `CLAUDE.md`
tells BMad's agents to follow them:

| Project skill | What BMad's agents take from it |
|---|---|
| `ub-mode` | The process of every code change |
| `backend-structure`, `frontend-structure` | Where each file goes in each stack |
| `migrations`, `docker`, `terraform` | How to change the schema, the containers and the infrastructure |

The stack is already decided by `/project`. When `bmad-architecture` recommends a starter or a framework, keep the
generated one and record only the decisions the stack leaves open.

## The flow

Start each step in a **fresh chat**: reusing a session from another skill mixes contexts. Invoke a skill by name
(`/bmad-prd`) or describe what you want and let Claude pick it. Names below are those of BMad 6.11; if one is missing,
look in `.claude/skills/`.

| Phase | Skill | Writes |
|---|---|---|
| 1. Analysis (optional) | `bmad-product-brief`: a 1-2 page brief | `brief-<slug>/` |
| | `bmad-prfaq`: stress-tests an idea with a press release and hard FAQs | `prfaq-<slug>/` |
| 2. Planning | `bmad-prd`: the requirements, sized to the stakes | `prd-<slug>/` |
| | `bmad-ux`: how the product looks and works (with a frontend) | `ux-<slug>/` with `DESIGN.md`, `EXPERIENCE.md` |
| 3. Solutioning | `bmad-architecture`: the decisions that keep separately built parts consistent | `architecture-<slug>/` |
| | `bmad-agent-po`: slices the work into epics and stories, runs the board | `tickets/tickets.toml` |
| 4. Implementation | `bmad-build`: one story from plan to commit, with its own review | the story's plan next to `tickets.toml` |
| | `bmad-code-review`: independent review of a diff, branch or PR | a `## Code Review` block in the plan |
| | `bmad-retrospective`: judges a finished epic | `epic-<slug>-retrospective.md` |

Any time: `bmad-project-context` keeps a short block of verified rules for agents in `AGENTS.md`, useful when an agent
keeps getting something wrong in this repo. `bmad-walkthrough` guides you through a change block by block.

Everything goes under `_bmad-output/` (BMad's `output_folder`), grouped by initiative:

```
_bmad-output/initiative-<slug>/
  prd-<slug>/, ux-<slug>/, architecture-<slug>/
  tickets/
    tickets.toml                 the epics in build order
    epic-<slug>/tickets/tickets.toml   the stories in build order
_bmad-output/backlog/            stories and bugs with no epic
```

Commit `_bmad-output/` with the code: the stories and their plans are the project's history of decisions.

## A small change

Not every change needs a PRD. For a bug or a small feature, go straight to `bmad-build` with a sentence of intent:

```text
/bmad-build Add a /products endpoint that lists the scraped products, paginated
```

It clarifies, plans, implements, reviews and commits in one session, following `ub-mode`.

## Without BMad

Create the project with `--no-bmad`: no `bmad` target, no `bmad` compose service and no BMad line in the project
`CLAUDE.md`. To add it later, run the installer the same way the target does (`npx bmad-method@latest install
--directory . --modules bmm --tools claude-code`) from a Node container.
