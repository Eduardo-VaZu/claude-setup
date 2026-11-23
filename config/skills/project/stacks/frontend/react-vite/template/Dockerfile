# Stages: tools (Node + pnpm, no project files), base (manifest + lockfile), dev, build, prod.
FROM node:@@V_NODE@@-alpine AS tools
# Node 25+ ships without corepack: pnpm comes from npm, pinned.
RUN npm install --global pnpm@@@V_PNPM@@
# The router generator renames its temp file onto src/routeTree.gen.ts: both must be on the
# mounted src/, or the rename crosses devices and fails (EXDEV).
ENV CI=true TSR_TMP_DIR=/app/src/.tanstack-tmp
WORKDIR /app

FROM tools AS base
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Development: Vite dev server, source mounted by compose.
FROM base AS dev
RUN pnpm install --frozen-lockfile
COPY . .
CMD ["pnpm", "dev"]

# The API address is inlined into the bundle, so the build takes it as an argument.
FROM dev AS build
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm build

# Static hosting: only the files. The deploy exports this stage (docker build --output) to the bucket.
FROM scratch AS prod
COPY --from=build /app/dist /
