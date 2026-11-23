# Stages: tools (Node + pnpm, no project files), base (manifest + lockfile), dev, build, prod, migration.
FROM node:@@V_NODE@@-alpine AS tools
# Node 25+ ships without corepack: pnpm comes from npm, pinned.
RUN npm install --global pnpm@@@V_PNPM@@
ENV CI=true
WORKDIR /app

FROM tools AS base
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./

# Development: every dependency, source mounted by compose, `nest start --watch` polling.
FROM base AS dev
RUN pnpm install --frozen-lockfile
COPY . .
CMD ["pnpm", "start:dev"]

FROM dev AS build
RUN pnpm build

# Production: runtime dependencies and the compiled code only, not root.
FROM base AS prod
ENV NODE_ENV=production
RUN pnpm install --frozen-lockfile --prod
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/main.js"]

# Applies the migrations and exits: the deploy runs it before moving the service.
FROM prod AS migration
CMD ["node", "node_modules/typeorm/cli.js", "migration:run", "-d", "dist/config/database/data-source.js"]
