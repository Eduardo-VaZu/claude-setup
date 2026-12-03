# claude-setup

One-time bootstrap of Claude Code's global config (`~/.claude`) for Windows, macOS and Linux. Not a project template:
`/project` (in `config/skills/project/`) is the only part that creates projects. Overview in `README.md`, details in
`docs/install-guide.md` and `docs/project-kit.md`.

## Map

- `install.ps1` / `install.sh`: tools (fnm, Node, claude, RTK) and shell setup, then call the Node scripts.
- `scripts/`: `apply-plugins.js` (plugins.txt), `apply-config.js` (`config/` to `~/.claude`), `apply-mcp.js`
  (mcp-servers.json), `retire.js` (retired.json), `uninstall.js`. Shared helpers in `scripts/lib.js`.
- `config/`: what is copied to `~/.claude` (settings.json, CLAUDE.md, hooks, styles, skills). `config/CLAUDE.md` is the
  user's global file, not this one.
- `plugins/`: own mods (`session-files`, `catppuccin-desktop`) and the vendored `secret-guard`; the repo is their marketplace.
- `retired.json`: pieces to remove from machines that still have them.

## Rules

- Logic goes in the Node scripts, not twice in `.sh` and `.ps1`. Everything must run the same on all three systems.
- A change to `config/settings.json` that drops a permission or env key is cleaned from machines by `apply-config.js`
  (it keeps `claude-setup-state.json`). Pieces older than that state go in `retired.json`.
- Run `node scripts/test-config.js` and `node config/skills/project/scripts/render.test.mjs` before committing.
  `make test` also runs the mods' tests and needs the `claude` CLI.
- Docs and comments in English. No secrets in the repo. `plugins/secret-guard/` is vendored: change it only as `VENDORED.md` lists, and update that list.
- On Windows, write `.ps1` messages in ASCII (PowerShell 5.1 misreads UTF-8 without a BOM) and run commands through Bash.
