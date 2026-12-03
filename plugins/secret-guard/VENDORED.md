# Vendored copy

`secret-guard` comes from [hamzafer/claude-code-mods](https://github.com/hamzafer/claude-code-mods) (MIT, see `LICENSE`).

- Version: 0.1.3 (`.claude-plugin/plugin.json`).
- Copied into this repo in commit `6761847`. The upstream commit it was taken from was not recorded.
- Local changes: `tests/secret-guard.test.ts` compares the fake file system's paths in one form, because on Windows the
  engine passes `C:\repo\x` for `/repo/x`. Nothing under `hooks/` was changed.

To update: copy the upstream folder over this one, keep `LICENSE`, `VENDORED.md` and the test fix above, run
`claude plugin test plugins/secret-guard`, and write the upstream commit here.
