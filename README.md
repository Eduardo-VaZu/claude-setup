# claude-setup

My Claude Code environment in a single command, for **Windows**, **macOS** and **Linux**. There is one configuration for every system; the scripts detect the operating system internally.

## What it installs

### Base

| Piece | Purpose |
|---|---|
| [fnm](https://github.com/Schniz/fnm) + Node.js LTS | Node version manager for all three systems. Installs the latest LTS as the default version, which is the one the hooks use. In each project it switches version automatically from `.nvmrc` or `.node-version` |
| Claude Code CLI | Install plugins and use `claude` in the terminal |
| [RTK](https://github.com/rtk-ai/rtk) | Filters shell command output before it enters the context (saves input tokens) |
| `config/` | Applied to `~/.claude`: `settings.json`, `CLAUDE.md`, hooks, styles and skills |

### Token savings and answer style

| Piece | Purpose |
|---|---|
| MCP servers from `mcp-servers.json` | [Context7](https://github.com/upstash/context7) (current library docs, remote, no API key; `config/CLAUDE.md` tells Claude to use it) and [Chrome DevTools MCP](https://github.com/ChromeDevTools/chrome-devtools-mcp) (console, network and performance traces in Chrome, which `config/CLAUDE.md` also tells Claude to use; pinned version, throwaway profile, Google usage stats and CrUX off). Installed at user scope |
| Plugins from `plugins.txt` | By default [Ponytail](https://github.com/DietrichGebert/ponytail) (less code) and [Caveman](https://github.com/JuliusBrussee/caveman) (shorter answers). `config/CLAUDE.md` adds the rules: answer in Spanish, use Bash so RTK filters the output |

### Security

| Piece | Purpose |
|---|---|
| Global permissions | Allows read-only commands (`git status`, `git diff`, `ls`…) and blocks reading `.env`, keys and `~/.ssh`, plus forced pushes (`--force`, `-f` or `+ref`, wherever they sit in the command; `--force-with-lease` is allowed) and `git reset --hard` |
| `blast-radius` mod (0.4.0, no network) | Guard from [cskwork/claude-code-mods](https://github.com/cskwork/claude-code-mods): before a risky Bash command (`rm -r`, `git clean`, `git checkout -- .`, `git branch -D`, `git stash drop`, `kubectl delete`, SQL wipes, migrations) it shows a dry run of what it would touch and asks **Proceed** or **Cancel**. Deletes inside `/tmp` or `.scratch`/`tmp`/`.tmp` folders run unasked. The `deny` rules above still block `git push --force` and `git reset --hard` first |
| `secret-guard` mod | Vendored from [hamzafer/claude-code-mods](https://github.com/hamzafer/claude-code-mods) (MIT) into `plugins/`: replaces API keys in tool output with a label before Claude reads them, and asks before a write, `git commit` or `git push` adds one. Uses `gitleaks` too when installed; nothing leaves the machine |

### Look

| Piece | Purpose |
|---|---|
| Catppuccin theme (desktop app) | `catppuccin-desktop` mod: Latte in light mode, Mocha in dark mode, following the app's light/dark setting. Applies by itself at session start |
| Catppuccin theme (terminal) | Theme family from [matcra587/claude-themes](https://github.com/matcra587/claude-themes) (colors only, no code) for Claude Code in a terminal. Pick the variant with `/theme` |
| Status line | Configurable fixed bar: `🤖 Opus 5.5 │ 📁 folder │ ⎇ main* │ 🧠 ▓▓░░░░░░░░ 45k/200k 22% │ ⏱ 12m │ 💲0.42 │ ✏️ +120 -34`. Set in `config/hooks/statusline.config.json` |

### Panes and UI

| Piece | Purpose |
|---|---|
| `session-files` mod | **Files** side pane with what Claude read (👁), edited (✏️) or created (✨) in the session, grouped by folder. Opens by itself or with `/files` |
| `visual-review` mod (0.3.0) | From [dougcunha/claude-mods](https://github.com/dougcunha/claude-mods): `/visual-review` draws the branch's design as a diagram in the browser (local server bound to `127.0.0.1` with a per-run token, one Sonnet subagent per run) |

### Session hooks (`config/hooks/`)

| Piece | Purpose |
|---|---|
| Notifications with sound | Alerts when an answer takes 60 s or more (`NOTIFY_MIN_SECONDS`) and when Claude waits for your permission, with a different sound for each (`NOTIFY_SOUND=0` mutes them). Terminal CLI only: the desktop app shows its own banners |
| Backup before compacting | Saves the full conversation (`.jsonl` and a readable `.md`) to `~/.claude/backups/`, last 20 |
| Session log | One row per session in `~/.claude/logs/YYYY-MM.md`: date, folder, duration, turns, edits and topic |

### User skills (`config/skills/`)

| Piece | Purpose |
|---|---|
| `/project <frontend> <backend> [name] [--terraform] [--no-ci] [--no-bmad]` | Creates a full project (backend, frontend, Docker, migrations, CI, optional Terraform for AWS, the BMad Method at its latest version unless `--no-bmad`) with its own skills and hooks, written only for the chosen stacks. Stacks live in `config/skills/project/stacks/`; the design is in [docs/project-kit.md](docs/project-kit.md), how to use BMad in [docs/bmad.md](docs/bmad.md) |

### Maintenance

| Piece | Purpose |
|---|---|
| `make install` / `make dry-run` | Installs or updates everything. The installers are thin: tools and shell setup, then `scripts/apply-plugins.js` (plugins), `apply-config.js`, `apply-mcp.js` and `retire.js`, the same Node code on every system |
| `retired.json` + `scripts/retire.js` | Remove the retired plugins, marketplaces, files, env keys and permission rules from any machine that still has them |
| `make uninstall` / `make uninstall-dry` | Leave a clean Claude (see [Uninstall](#uninstall)). Asks you to type `yes`, keeps your own settings, and also deletes caveman's and ponytail's state |
| `scripts/lib.js` | Shared helpers: backups that keep the last 5 copies of each file, file reading, the dry-run logger, the `CLAUDE.md` block markers, and a runner for `claude`/`rtk` that also finds npm's `.cmd` shims on Windows |
| `make test` / `make validate` | Self-checks for config apply, uninstall, retire, backup pruning, `notify.js` and the `/project` kit (every stack combination, no Docker), plus the mods' own tests |

Retired on 2026-11-20 because they duplicated the desktop app or cost tokens on every prompt: `task-board`, `next-steps`, `progress-bar`, `replay-theater`, `topic-guard`, `session-cleanup` (with `session-info`) the `session-context` hook, and the `cc-mods` and `marco-mods` marketplaces. `make install` removes them from machines that still have them (listed in `retired.json`).

Tested on Windows 11 (`install.ps1`, the `.cmd` shims). Not tested yet: macOS, Linux, and whether the VS Code extension also shows its own notifications.

It is a **one-time bootstrap per machine** for Claude Code's global configuration, not for specific projects.

Requirements, manual installation and details of each piece: **[docs/install-guide.md](docs/install-guide.md)**.

## Usage

Prerequisite: **git**, plus **winget** on Windows, **Homebrew** on macOS, or **brew, apt, dnf, pacman or zypper** on Linux. The scripts install the rest.

### Quick start

**1. Clone and install `make`** (only once per machine; `bootstrap` installs `make` and nothing else):

```powershell
# Windows
git clone https://github.com/Eduardo-VaZu/claude-setup.git
cd claude-setup
powershell -ExecutionPolicy Bypass -File bootstrap.ps1
```
```bash
# macOS and Linux
git clone https://github.com/Eduardo-VaZu/claude-setup.git
cd claude-setup
./bootstrap.sh
```

| System | How `bootstrap` gets `make` |
|---|---|
| Windows | `winget install ezwinports.make` (open a new terminal if `make` is not found right after) |
| macOS | `xcode-select --install`: the Command Line Tools, which also bring git. Usually already there |
| Linux | `apt-get`, `dnf`, `pacman` or `zypper` (with `sudo`), or `brew` |

**2. Install with `make`:**

```bash
make dry-run    # see what it would do
make install    # install everything
```

### Make commands

The same on every system; the Makefile picks `install.ps1` or `install.sh` by itself.

| Command | What it does |
|---|---|
| `make` | Lists the commands |
| `make dry-run` | Shows what the install would do, changes nothing |
| `make install` | Installs or updates everything |
| `make update` | `git pull`, then installs again |
| `make config` / `make config-dry` | Only applies `config/` to `~/.claude` (or shows what would change) |
| `make validate` | Validates the mods and the marketplace |
| `make test` | Runs the mods' tests |
| `make notify-test` | Sends the two test notifications |
| `make uninstall` / `make uninstall-dry` | Removes every plugin, RTK's hook and this repo's config, leaving a clean Claude (or shows what it would remove) |

If `node` or `claude` is not on PATH, pass its path: `make test CLAUDE=/path/to/claude`.

### Without make

**Windows (PowerShell):**
```powershell
git clone <repo-url> claude-setup
cd claude-setup
.\install.ps1 -DryRun   # see what it would do
.\install.ps1
```
If PowerShell blocks the script: `powershell -ExecutionPolicy Bypass -File .\install.ps1`

**macOS (requires [Homebrew](https://brew.sh)) and Linux:**
```bash
git clone <repo-url> claude-setup
cd claude-setup
./install.sh --dry-run
./install.sh
```

It can be run repeatedly: it skips what is already installed and only applies changes.

## How the config is applied

- **`settings.json`**: **merged** into the one you have. Repo values win, lists are combined, and nothing of yours is deleted: only the rules and env keys this repo added before and no longer has are removed (it remembers them in `~/.claude/claude-setup-state.json`). A `settings.json.bak-<date>` copy is saved before changing it; only the last 5 copies of each file are kept.
- **`CLAUDE.md`**: the repo content goes inside a `<!-- claude-setup:start -->…<!-- claude-setup:end -->` block. Anything outside the block (yours or RTK's) is kept.
- **`hooks/`, `output-styles/`, `skills/`, `agents/`, `commands/`**: copied file by file to `~/.claude`. A file removed from the repo is removed there too (`skills/project/` is mirrored whole; the rest by the same state file).
- **`{{NODE}}`** in `settings.json` is replaced with the absolute path of fnm's default Node, so the hooks don't depend on PATH.
- **`{{CLAUDE_DIR}}`** in `settings.json` is replaced with each machine's absolute `~/.claude` path, so the status line and hook commands work the same on every system.
- **Plugins**: each line of `plugins.txt` adds its marketplace (or refreshes it if known) and installs the plugin if it is not installed yet. A `./` source is this repo's own marketplace (`plugins/`).
- **MCP servers**: each one in `mcp-servers.json` is removed and added again at user scope (`claude mcp add --scope user`), so a changed version or flag is picked up. Repo values win over a server you added with the same name.
- **Retired pieces**: whatever `retired.json` lists is uninstalled or deleted (plugins, marketplaces, copied files, env keys).
- To change permissions or the notification delay, edit `config/settings.json` before running.

Config only, installing nothing:
```bash
node scripts/apply-config.js --dry-run
```

## Security decisions

- RTK is configured with `--auto-patch`, which **never** enables its API proxy or "delegate reads". Telemetry stays off (`RTK_TELEMETRY_DISABLED=1`).
- Ponytail: leave its `webhookUrl` empty, so nothing leaves your machine.
- MCP servers: npm ones are pinned to a reviewed version (a bare `@latest` pulls whatever is published next). Chrome DevTools MCP lets Claude read and change everything in the Chrome it opens, so `--isolated` gives it a fresh profile with none of your sign-ins.
- **Don't put secrets** (API keys, tokens) in this repo, and keep it **private**.
- Reviewed versions, commits and what each piece touches on the network: [Security review](docs/install-guide.md#security-review-2026-11-18-mods-2026-11-20).

## Uninstall

```bash
make uninstall-dry   # see what it would remove
make uninstall       # clean Claude
```
It uninstalls every user-scope plugin and marketplace (yours too, not only the ones in `plugins.txt`), removes the MCP servers `mcp-servers.json` lists, removes RTK's hook, takes our hooks, status line, env keys and permission rules out of `settings.json` (saving a `.bak-<date>` copy), removes the managed block from `CLAUDE.md`, deletes the files `config/` copied, and deletes caveman's and ponytail's state (`.caveman-*`, `.ponytail-active`, `ponytail-modes`, `~/.config/ponytail`). It keeps `backups/`, `logs/`, your sessions, your own settings and lines, and the binaries. It asks you to type `yes` first. Without `make`: `node scripts/uninstall.js [--dry-run] [--yes]`.

To also remove the RTK binary: `winget uninstall rtk-ai.rtk` (Windows) or `brew uninstall rtk` (macOS and Linux with brew).
