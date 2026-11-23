## Backend image: Node with pnpm (NestJS)

- `tools` is `node:@@V_NODE@@-alpine` with `pnpm@@@V_PNPM@@` installed by npm: Node 25+ ships without corepack.
- `dev` runs `pnpm install --frozen-lockfile` and `nest start --watch`; `tsconfig.json` sets polling
  `watchOptions`, so edits through Docker Desktop are seen.
- `build` compiles with `nest build`; `prod` installs with `--prod`, copies `dist/` and runs as `node`;
  `migration` runs the TypeORM CLI on `dist/`.
- `make lock` runs `pnpm install --lockfile-only`, `make add-backend pkg=x` runs
  `pnpm add --lockfile-only x` (`pkg="-D x"` for a dev dependency) in `backend-tools`. Then `make build`.
- Compose mounts `backend/src` and `backend/test`. `package.json`, the lockfile, `tsconfig*.json`,
  `nest-cli.json`, `eslint.config.mjs` and the Vitest configs are in the image: `make build` after a change.
