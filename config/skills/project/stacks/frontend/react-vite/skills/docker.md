## Frontend image: Node with pnpm (Vite)

- `tools` is `node:@@V_NODE@@-alpine` with `pnpm@@@V_PNPM@@` from npm; `dev` runs `pnpm install --frozen-lockfile` and
  `vite` on `0.0.0.0:@@PORT@@`, polling for changes (`USE_POLLING=true` in compose).
- `build` takes `VITE_API_BASE_URL` as a build argument, because Vite inlines it; `prod` is a
  `scratch` stage holding only `dist/`: the deploy exports it with `docker build --target prod --output`.
- `pnpm-workspace.yaml` only lists the dependencies allowed to run install scripts (`allowBuilds`):
  a new one that needs its script fails the install until it is listed there.
- Compose mounts `frontend/src` only.
