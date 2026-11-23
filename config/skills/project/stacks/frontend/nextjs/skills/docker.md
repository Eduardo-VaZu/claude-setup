## Frontend image: Node with pnpm (Next.js)

- `tools` is `node:@@V_NODE@@-alpine` with `pnpm@@@V_PNPM@@` from npm; `dev` runs `next dev` on `0.0.0.0:@@PORT@@`
  (`WATCHPACK_POLLING=true` in compose for Docker Desktop).
- `build` takes `NEXT_PUBLIC_API_BASE_URL` as a build argument (Next inlines it) and builds with
  `output: 'standalone'`; `prod` copies `.next/standalone` and `.next/static` into a clean Node image
  and runs `node server.js` as `node`. A `public/` folder, once there is one, is copied too.
- `pnpm-workspace.yaml` only lists the dependencies allowed to run install scripts (`allowBuilds`).
- Compose mounts `frontend/src` only: `next.config.ts`, the manifest and the configs need `make build`.
