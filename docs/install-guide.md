# Installation guide

Everything needed to set up the Claude Code environment with RTK, Ponytail and Caveman on **Windows**, **macOS** or **Linux**. There is one configuration for every system. The installers (`install.ps1` / `install.sh`) do these steps automatically; this guide explains what is needed and how to do it by hand.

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
`make` with no arguments lists every command (`config`, `validate`, `test`, `notify-test`, `update`).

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

### 4. Config
```bash
node scripts/apply-config.js
```

### 5. Restart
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
| Context at start | `config/hooks/session-context.js` | `SessionStart` hook (details below) |
| Session log | `config/hooks/session-log.js` | `SessionEnd` hook (details below) |

### Notifications

| Alert | Hook | When it fires | Sound Windows / macOS / Linux |
|---|---|---|---|
| **Finished** | `UserPromptSubmit` + `Stop` | The answer took `NOTIFY_MIN_SECONDS` or more (60 by default) | `Notification.Default` / Glass / `complete` |
| **Needs your permission** | `Notification` | Claude waits for you to approve a tool. Shows the folder and what it wants to use (`my-project · Bash`) | `Notification.Reminder` / Sosumi / `dialog-warning` |

The "waiting for your input" notice is ignored on purpose, since "Finished" already covers it. `NOTIFY_SOUND=0` in `settings.json` mutes the sounds and keeps the alerts. To try them after installing:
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

### Context at start

When a session opens, after `/clear` and after compacting, Claude receives a block like this:
```
Date: Wednesday 2026-11-19 14:32 · OS: Windows
Git: branch main · 2 changed files · last commit "Fix login" (3 h ago)
```
Outside a git repo it only sends the date and OS. It costs about 40–80 tokens per session. `SESSION_CONTEXT=0` turns it off.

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
| `SESSION_CONTEXT` | `1` | `0` sends no date, OS or git at start |
| `SESSION_LOG` | `1` | `0` turns the log off |
| `SESSION_LOG_TOPIC` | `1` | `0` leaves the topic out of the log |

## UI mods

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

### Next steps (`plugins/next-steps`)

When a turn ends, it suggests up to 3 steps based on what happened:

| If during the turn… | Button | Sends |
|---|---|---|
| a shell command failed | **Explain the error** | "Explain the last error and how to fix it." |
| code or tests were edited | **Run the tests** | "Run the tests related to what you changed…" |
| there were edits in a git repo | **View the diff** / **Commit** | "Summarize the git diff…" / "Commit these changes…" |

Keys 1–3 press the buttons and ✕ hides the band. It disappears when you type the next message. If the turn only read files, it doesn't show. The rules are fixed and cost no tokens. It counts any shell command with a non-zero exit code as a failure, even a harmless one.

### Developing the mods

Both mods live in `plugins/`, and this repo is their own marketplace (`.claude-plugin/marketplace.json`). In `plugins.txt`, `./` points at it. To check them:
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

## Security review (2026-11-18)

| Repo | Version | Commit | Network |
|---|---|---|---|
| rtk-ai/rtk | 0.49.0 | `3ab08be` | None, unless telemetry or the proxy is turned on |
| DietrichGebert/ponytail | 5.3.3 | `96608e0` | None, unless `webhookUrl` is set |
| JuliusBrussee/caveman | 4.1.0 | `a192894` | None in the hooks |
| matcra587/claude-themes | — | `8c3b74f` | None (JSON color files only) |

Plugins update themselves from their repos. Review the changes before moving to major versions.

## Day to day

| Action | Command |
|---|---|
| See RTK's savings | `rtk gain` |
| Tune or turn off Ponytail | `/ponytail lite\|full\|ultra\|off` |
| Turn off Caveman | "stop caveman" or "normal mode" |
| Caveman stats | `/caveman-stats` |
| Reopen the files pane | `/files` |
| Switch theme | `/theme` |

## Uninstall

```bash
rtk init -g --uninstall
claude plugin uninstall ponytail@ponytail
claude plugin uninstall caveman@caveman
claude plugin uninstall catppuccin@claude-themes
claude plugin uninstall session-files@claude-setup
claude plugin uninstall next-steps@claude-setup
claude plugin uninstall catppuccin-desktop@claude-setup
```
RTK binary: `winget uninstall rtk-ai.rtk` (Windows) or `brew uninstall rtk` (macOS and Linux with brew).
