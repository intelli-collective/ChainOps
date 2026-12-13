# One image for api, worker and migrate (ADR-001 rule 1). Build from the repository root:
#   docker build -f apps/api/Dockerfile -t chainops-app .
# api (default): node dist/main.js · worker: node dist/worker.js · migrate: node dist/migrate.js
# ASSUMPTION: Debian trixie is the <debian> of ADR-001 rule 5; if not, change both FROM lines.
FROM node:24.23.0-trixie-slim AS build
WORKDIR /repo
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm exec turbo run build --filter=@chainops/api
RUN pnpm --filter @chainops/api deploy --prod --legacy /out

FROM node:24.23.0-trixie-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /out ./
# Artifact storage mount (CHAINOPS_STORAGE_DIR). A new named volume copies this owner, so the
# non-root user can write to it; without this the volume is created root-owned (#225).
RUN mkdir -p /var/lib/chainops/storage && chown node:node /var/lib/chainops/storage
USER node
EXPOSE 3001
CMD ["node", "dist/main.js"]
