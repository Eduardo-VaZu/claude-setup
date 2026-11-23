# Stages: tools (Node + pnpm, no project files), base (manifest + lockfile), dev, build, prod.
FROM node:@@V_NODE@@-alpine AS tools
# Node 25+ ships without corepack: pnpm comes from npm, pinned.
RUN npm install --global pnpm@@@V_PNPM@@
ENV CI=true NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

FROM tools AS base
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Development: next dev, source mounted by compose.
FROM base AS dev
RUN pnpm install --frozen-lockfile
COPY . .
CMD ["pnpm", "dev"]

# NEXT_PUBLIC_* is inlined into the bundle, so the build takes it as an argument.
FROM dev AS build
ARG NEXT_PUBLIC_API_BASE_URL=/api
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
RUN pnpm build

# Server hosting: the standalone output, run by Node, not root.
FROM node:@@V_NODE@@-alpine AS prod
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=@@PORT@@
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
USER node
EXPOSE @@PORT@@
CMD ["node", "server.js"]
