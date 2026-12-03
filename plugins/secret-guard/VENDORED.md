# Vendored copy

`secret-guard` comes from [hamzafer/claude-code-mods](https://github.com/hamzafer/claude-code-mods) (MIT, see `LICENSE`).

- Version: 0.1.3 (`.claude-plugin/plugin.json`).
- Copied into this repo in commit `6761847`. The upstream commit it was taken from was not recorded.
- Local changes (keep them when updating):
  - `hooks/register.ts`: the Write, Edit, NotebookEdit and Bash guards carry `.catch(failClosed)`, so a guard that
    throws refuses the call instead of letting it through unchecked; a failed output scan withholds the output.
  - `tests/secret-guard.test.ts`: the fake file system compares paths in one form, because on Windows the engine passes
    `C:\repo\x` for `/repo/x`; plus a test for the fail-closed guard.
  - `.claude-plugin/icon.png`: a placeholder icon.

To update: copy the upstream folder over this one, keep `LICENSE`, `VENDORED.md` and the local changes above, run
`claude plugin test plugins/secret-guard`, and write the upstream commit here.
