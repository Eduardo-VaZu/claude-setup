# Installation guide

Everything needed to set up the Claude Code environment with RTK, Ponytail, Caveman and the mods in `plugins.txt` on **Windows**, **macOS** or **Linux**. There is one configuration for every system. The installers (`install.ps1` / `install.sh`) do these steps automatically; this guide explains what is needed and how to do it by hand.

## Overview by category

| Category | Pieces | Details |
|---|---|---|
| Base | fnm + Node.js LTS, Claude Code CLI, RTK, installers (`install.*`, `bootstrap.*`, `Makefile`) | [Requirements](#requirements), [Node versions with fnm](#node-versions-with-fnm) |
| Token savings and answer style | Ponytail (less code), Caveman (shorter answers), `config/CLAUDE.md` (Spanish, brief, Bash so RTK filters) | [What each piece does](#what-each-piece-does) |
| MCP servers | Context7 (library docs), Chrome DevTools MCP (browser debugging), from `mcp-servers.json` | [MCP servers](#5-mcp-servers) |
| Security | `allow`/`deny` permissions, `blast-radius`, `secret-guard` | [Included global configuration](#included-global-configuration), [Security mods](#security-mods) |
| Look | `catppuccin-desktop` (app), `catppuccin@claude-themes` (terminal), status line | [Catppuccin theme](#catppuccin-theme), [Customizing the status line](#customizing-the-status-line) |
| Panes and UI | `session-files`, `visual-review` | [Files pane](#files-pane-pluginssession-files), [Visual review](#visual-review) |
| Session hooks | `notify.js` (terminal CLI only), `backup-transcript.js`, `session-log.js` | [Notifications](#notifications), [Backup before compacting](#backup-before-compacting), [Session log](#session-log) |

Retired on 2026-11-20 because they duplicated the desktop app or cost tokens on every prompt: `task-board`, `next-steps`, `progress-bar`, `replay-theater`, `topic-guard`, `session-cleanup` (with `session-info`) and the `session-context` hook. They are listed in `retired.json`, and `make install` removes them from a machine that still has them (plugins, their marketplaces, `hooks/session-context.js` and the `SESSION_CONTEXT` env key).

## Requirements

| Requirement | Windows | macOS | Linux | Purpose |
|---|---|---|---|---|
| Package manager | winget ("App Installer" from the Microsoft Store) | [Homebrew](https://brew.sh) | brew, apt, dnf, pacman or zypper | Install the rest |
| git | `winget install Git.Git` | `brew install git` | `sudo apt install git` (or equivalent) | Clone this repo |
| fnm (Node manager) | `winget install Schniz.fnm` | `brew install fnm` | `brew install fnm` or `curl -fsSL https://fnm.vercel.app/install \| bash` (needs `unzip`) | Install and switch Node versions |
| Node.js LTS | `fnm install --lts` + `fnm default <version>` | same | same | Required by the hooks and `apply-config.js`. Without Node, Caveman silently turns off and Ponytail errors on every message |
| Claude Code CLI | `irm https://claude.ai/install.ps1 \| iex` | `curl -fsSL https://claude.ai/install.sh \| bash` | same as macOS | Install plugins from third-party repos |
| RTK | `winget install rtk-ai.rtk` | `brew install rtk` | `brew install rtk` or the [official script](https://github.com/rtk-ai/rtk) | Filter shell command output |
| Notifications | built into Windows | built into macOS | `libnotify` (`notify-send`); sound via `paplay` or `canberra-gtk-play` | Desktop alerts |

After installing Node and the CLI, open a new terminal so `PATH` is refreshed.

## Automatic installation

**1. Install `make`** with `bootstrap` (it installs `make` and nothing else):
```powershell
# Windows
powershell -ExecutionPolicy Bypass -File bootstrap.ps1
```
```bash
# macOS and Linux
./bootstrap.sh
```

**2. Use `make` for everything**, the same on all three systems:
```bash
make dry-run
make install
```
`make` with no arguments lists every command (`config`, `validate`, `test`, `notify-test`, `update`, `uninstall`, `uninstall-dry`).

Without `make`, the installers can also be run directly: `.\install.ps1 [-DryRun]` on Windows, `./install.sh [--dry-run]` on macOS and Linux.

## Node versions with fnm

The installer leaves:
- **fnm** installed, with the **latest LTS** of Node as the default version (`fnm default`).
- The default version's fixed folder on PATH: `%APPDATA%\fnm\aliases\default` on Windows, `<FNM_DIR>/aliases/default/bin` on macOS and Linux. Programs not started from a terminal, such as the Claude app, find it too.
- The fnm line in your shell, so entering a project switches version automatically from `.nvmrc` or `.node-version`:

| System | File | Line |
|---|---|---|
| Windows | PowerShell profile (`$PROFILE.CurrentUserAllHosts`) | `fnm env --use-on-cd --shell powershell \| Out-String \| Invoke-Expression` |
| macOS / Linux (zsh) | `~/.zshrc` and `~/.zprofile` | `eval "$(fnm env --use-on-cd --shell zsh)"` and the default version's PATH |
| macOS / Linux (bash) | `~/.bashrc` and `~/.bash_profile` (macOS) or `~/.profile` (Linux) | same, with `--shell bash` |

Other shells (fish, nushell): set them up by hand following the [fnm guide](https://github.com/Schniz/fnm#shell-setup).

The hooks in `config/hooks/` use the default Node's **absolute path** (`{{NODE}}` in `settings.json`), so they keep working when a project switches version.

Day to day:
```bash
fnm list                 # installed versions
fnm install 20           # install Node 20
fnm use 20               # use it in this terminal
echo "20" > .nvmrc       # pin it in a project
fnm default 22           # change the default version (the hooks' too)
```

## Manual installation

### 1. RTK
```bash
rtk init -g
```
Run like this, without `--auto-patch`, it asks 3 optional questions. Answer **N** to all of them:
1. *"Set up the RTK proxy (routes Claude Code's API traffic through a local daemon)?"* Points `ANTHROPIC_BASE_URL` at a local proxy and routes all traffic with Claude through it. Only shown if `rtk-proxy` is installed.
2. *"Delegate oversize reads to a cheaper model (needs a model API key)?"* Needs a separate API key.
3. *"Enable anonymous telemetry?"*

Check it is the right RTK (crates.io has a different "rtk"):
```bash
rtk gain
```

### 2. Ponytail
```bash
claude plugin marketplace add DietrichGebert/ponytail
claude plugin install ponytail@ponytail
```
If it asks for `webhookUrl`, leave it **empty**.

### 3. Caveman
```bash
claude plugin marketplace add JuliusBrussee/caveman
claude plugin install caveman@caveman
```

### 4. The other plugins
Each line of `plugins.txt` is `<marketplace> <plugin@marketplace>`. Add each marketplace once, then install the plugin. From the repo folder:
```bash
claude plugin marketplace add matcra587/claude-themes
claude plugin install catppuccin@claude-themes
claude plugin marketplace add cskwork/claude-code-mods
claude plugin install blast-radius@claude-code-mods
claude plugin marketplace add dougcunha/claude-mods
claude plugin install visual-review@claude-mods
claude plugin marketplace add "$PWD"
claude plugin install catppuccin-desktop@claude-setup
claude plugin install session-files@claude-setup
claude plugin install secret-guard@claude-setup
```

### 5. MCP servers
`mcp-servers.json` lists them. By hand:
```bash
claude mcp add --scope user --transport http context7 https://mcp.context7.com/mcp
claude mcp add --scope user chrome-devtools -- npx -y chrome-devtools-mcp@1.13.0 --isolated --no-usage-statistics --no-performance-crux
```
On Windows, start the second command with `cmd /c npx` instead of `npx`. Or run `node scripts/apply-mcp.js`, which does both. Check them with `claude mcp list`.

### 6. Config
```bash
node scripts/apply-config.js
```

### 7. Restart
Close and reopen Claude (the app or the CLI) so the hooks load.

## What each piece does

| Piece | What it cuts | Details |
|---|---|---|
| RTK | **Input** tokens: shell command output | `PreToolUse` hook with `matcher: "Bash"`: it only acts on the Bash tool, not on PowerShell, Read, Grep or Glob. Works the same on a subscription as on the API. |
| Ponytail | Generated **code** | At each session start it injects a project map (`git ls-files`, up to 2000 characters, ~500 tokens). Stores metrics in `~/.config/ponytail/band/`. |
| Caveman | Answer **text** | Keeps its state in `~/.claude` (`.caveman-active`, `.caveman-history.jsonl`). |

## Included global configuration

| Piece | File | Details |
|---|---|---|
| Permissions | `config/settings.json` → `permissions` | `allow`: read-only commands (`git status/diff/log/show/branch`, `ls`, `pwd`, `rtk gain`…). `deny`: reading `.env`, `*.pem`, `*.key`, `~/.ssh`, `~/.aws`, `~/.gnupg`, plus `git push --force`, `git reset --hard` and `rm -rf /` or `~` |
| Status line | `config/hooks/statusline.js` + `statusline.config.json` | Configurable, see below |
| Notifications | `config/hooks/notify.js` | Two alerts, each with its own sound (details below) |
| Backup before compacting | `config/hooks/backup-transcript.js` | `PreCompact` hook (details below) |
| Session log | `config/hooks/session-log.js` | `SessionEnd` hook (details below) |

### Notifications

| Alert | Hook | When it fires | Sound Windows / macOS / Linux |
|---|---|---|---|
| **Finished** | `UserPromptSubmit` + `Stop` | The answer took `NOTIFY_MIN_SECONDS` or more (60 by default) | `Notification.Default` / Glass / `complete` |
| **Needs your permission** | `Notification` | Claude waits for you to approve a tool. Shows the folder and what it wants to use (`my-project · Bash`) | `Notification.Reminder` / Sosumi / `dialog-warning` |

Both alerts fire only from the terminal CLI. In the desktop app (`CLAUDE_CODE_ENTRYPOINT=claude-desktop`) the hook stays silent, since the app shows its own banners. The "waiting for your input" notice is ignored on purpose, since "Finished" already covers it. `NOTIFY_SOUND=0` in `settings.json` mutes the sounds and keeps the alerts. To try them after installing:
```bash
node ~/.claude/hooks/notify.js test
```

The read `deny` rules only cover the Read tool. A shell command such as `cat .env` is not blocked by them; that is why `cat` is not in `allow`, and Claude Code asks for confirmation.

### Backup before compacting

Before Claude Code summarizes a conversation (automatically or with `/compact`), it saves the full conversation:
```
~/.claude/backups/2026-11-19_143205_my-project_auto.jsonl   ← original
~/.claude/backups/2026-11-19_143205_my-project_auto.md      ← readable: "You:" / "Claude:"
```
Keeps the last `BACKUP_KEEP` copies (20 by default; `0` turns it off). `BACKUP_MARKDOWN=0` skips the `.md`.

### Session log

When each session closes it adds a row to `~/.claude/logs/<YYYY-MM>.md`:
```markdown
| Date | Time | Folder | Duration | Turns | Edits | Topic |
|---|---|---|---|---|---|---|
| 2026-11-19 | 14:30 | my-project | 45 min | 12 | 8 | fix the login error |
```
Turns are your messages; edits count the times Claude created or edited files; the topic is the first 60 characters of your first message. Empty sessions are not logged. `SESSION_LOG=0` turns it off and `SESSION_LOG_TOPIC=0` leaves the topic out.

### Options (in `config/settings.json` → `env`)

| Variable | Default | Effect |
|---|---|---|
| `NOTIFY_MIN_SECONDS` | `60` | Minimum seconds for the "Finished" alert |
| `NOTIFY_SOUND` | `1` | `0` mutes the sounds |
| `BACKUP_KEEP` | `20` | Copies to keep; `0` turns backups off |
| `BACKUP_MARKDOWN` | `1` | `0` skips the `.md` version |
| `SESSION_LOG` | `1` | `0` turns the log off |
| `SESSION_LOG_TOPIC` | `1` | `0` leaves the topic out of the log |

## Mods

They need Claude Code 2.1.319 or later. They show in the CLI and the desktop app, not in cloud sessions.

### Catppuccin theme

The desktop app and the terminal take themes in different ways, so there are two pieces:

| Where | Piece | How to use it |
|---|---|---|
| **Desktop app** | `catppuccin-desktop` mod (`plugins/catppuccin-desktop`) | Nothing to pick: it paints the app at session start, **Latte** in light mode and **Mocha** in dark mode, following the app's light/dark setting. In the desktop app `/theme` opens the app settings, not a theme list |
| **Terminal** (`claude` CLI) | `catppuccin@claude-themes` (JSON color files only, no hooks or code) | Run `/theme` and pick **Latte**, **Frappé**, **Macchiato** or **Mocha**. If it doesn't show, run `/reload-plugins`. Use the **(ANSI)** variants only if your terminal uses the Catppuccin palette |

The desktop colors live in `plugins/catppuccin-desktop/hooks/palette.js` (Catppuccin's official hex values). `make-colors.js` beside it turns them into the app's full palette; leave it as it is. To stop the look, uninstall the mod: `claude plugin uninstall catppuccin-desktop@claude-setup`.

### Files pane (`plugins/session-files`)

```
📁 src/
   auth.ts  ✏️ 2
   session.ts  👁
📁 tests/
   auth.test.ts  ✨
package.json  👁
2 read · 1 edited · 1 new
```
👁 read · ✏️ N edited N times · ✨ created in the session. Paths are relative to the session folder. Only calls that succeeded count. It opens by itself with the first file; if you close it, `/files` reopens it.

### Security mods

| Mod | Source | What it does |
|---|---|---|
| `blast-radius` | [cskwork/claude-code-mods](https://github.com/cskwork/claude-code-mods) | Before a risky Bash command (`rm -r`, `git clean`, `git checkout -- .`, `git branch -D`, `git stash drop`, `kubectl delete`, SQL wipes, migrations) it shows a dry run of what it would touch and asks **Proceed** or **Cancel**. Deletes inside the system temp folder or `.scratch`/`tmp`/`.tmp` folders run unasked. The `deny` rules still block `git push --force` and `git reset --hard` first |
| `secret-guard` | Vendored from [hamzafer/claude-code-mods](https://github.com/hamzafer/claude-code-mods) (MIT) into `plugins/secret-guard` | Replaces API keys in tool output with a label before Claude reads them, and asks before a write, `git commit` or `git push` adds one. Uses `gitleaks` too when installed; nothing leaves the machine. `/secret-guard` shows the scanner in use and what it hid |

### Visual review

From [dougcunha/claude-mods](https://github.com/dougcunha/claude-mods). `/visual-review` draws the design of the branch's changes against a base branch as a diagram in the browser: classes and modules with their relations, size and quality notes, and database tables. Comment on the diagram and send the review back to the session. It runs a local server and starts one Sonnet subagent per run, so it costs tokens only when you use it.

### Developing the mods

The own mods live in `plugins/`, and this repo is their own marketplace (`.claude-plugin/marketplace.json`). In `plugins.txt`, `./` points at it. To check them:
```bash
make validate
make test
```

## Customizing the status line

Edit `config/hooks/statusline.config.json` before installing (or `~/.claude/hooks/statusline.config.json` afterwards; changes show instantly):

```json
{
  "style": "icons",
  "segments": ["model", "folder", "git", "outputStyle", "context", "duration", "cost", "lines"],
  "context": { "showBar": true, "showTokens": true, "barWidth": 10, "warnAt": 50, "dangerAt": 80 },
  "git": { "showDirty": true }
}
```

| Option | Values | Effect |
|---|---|---|
| `style` | `icons`, `minimal` | With emojis (`🤖 📁 ⎇ 🧠 ⏱ 💲 ✏️`) or plain text |
| `segments` | list, in display order | Remove an item to hide it |
| `model` | | Active model |
| `folder` | | Current folder |
| `git` | | Branch, with `*` when there are uncommitted changes (`git.showDirty`) |
| `outputStyle` | | Active output style; hidden when it is the default |
| `context` | | Context used: bar (`showBar`), tokens (`showTokens`) and %. Yellow from `warnAt` %, red from `dangerAt` % |
| `duration` | | Session duration |
| `cost` | | Estimated session cost. On a subscription it is only a reference, not a charge |
| `lines` | | Lines added and removed in the session |

Reinstalling overwrites the file in `~/.claude` with the repo's: keep your changes in the repo.

## Security review (2026-11-18; mods 2026-11-20)

| Repo | Version | Commit | Network |
|---|---|---|---|
| rtk-ai/rtk | 0.49.0 | `3ab08be` | None, unless telemetry or the proxy is turned on |
| DietrichGebert/ponytail | 5.3.3 | `96608e0` | None, unless `webhookUrl` is set |
| JuliusBrussee/caveman | 4.1.0 | `a192894` | None in the hooks |
| matcra587/claude-themes | — | `8c3b74f` | None (JSON color files only) |
| cskwork/claude-code-mods (blast-radius) | 0.4.0 | `fc068c2` | None. Runs only `realpath`, `git rev-parse` and its own dry-run checks, with a 5 s timeout |
| dougcunha/claude-mods (visual-review) | 0.3.0 | `78689f0` | Local only: an HTTP server bound to `127.0.0.1` on a free port. It refuses other `Host` headers and needs a per-run token. Its one Sonnet subagent goes through Claude Code |
| hamzafer/claude-code-mods (secret-guard, vendored) | 0.1.3 | pinned in this repo since `6761847` | None. Runs local `git` and `gitleaks` when installed |

Plugins update themselves from their repos. Review the changes before moving to major versions. Vendored mods (in `plugins/`) change only when this repo does.

## Day to day

| Action | Command |
|---|---|
| See RTK's savings | `rtk gain` |
| Tune or turn off Ponytail | `/ponytail lite\|full\|ultra\|off` |
| Turn off Caveman | "stop caveman" or "normal mode" |
| Caveman stats | `/caveman-stats` |
| Reopen the files pane | `/files` |
| Diagram of the branch's design | `/visual-review` |
| See what secret-guard hid | `/secret-guard` |
| Switch theme | `/theme` |

## Uninstall

```bash
make uninstall-dry   # see what it would remove
make uninstall       # clean Claude
```
It uninstalls every user-scope plugin and marketplace (yours too, not only the ones in `plugins.txt`), removes the MCP servers `mcp-servers.json` lists, removes RTK's hook, takes our hooks, status line, env keys and permission rules out of `settings.json` (saving a `.bak-<date>` copy), removes the managed block from `CLAUDE.md`, deletes the files `config/` copied, and deletes caveman's and ponytail's state (`.caveman-*`, `.ponytail-active`, `ponytail-modes`, `~/.config/ponytail`). It keeps `backups/`, `logs/`, your sessions, your own settings and lines, and the binaries. It asks you to type `yes` first. Without `make`: `node scripts/uninstall.js [--dry-run] [--yes]`.

To also remove the RTK binary: `winget uninstall rtk-ai.rtk` (Windows) or `brew uninstall rtk` (macOS and Linux with brew).
