# Dev image for api, worker, migrate and web in compose.dev.yaml (Local-Setup §2).
# It holds only Node and pnpm: the repository is bind-mounted at /repo and the
# dependencies live in named volumes, so editing source never needs an image rebuild.
# Production images stay apps/api/Dockerfile (ADR-011 rule 10).
FROM node:24.23.0-trixie-slim
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    COREPACK_HOME=/opt/corepack \
    PNPM_HOME=/opt/pnpm \
    TURBO_TELEMETRY_DISABLED=1 \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo
# pnpm version comes from package.json "packageManager" (ADR-001 rule 3). Running it once
# here also fetches its native binary, so containers start offline.
COPY package.json /tmp/root-package.json
RUN corepack enable \
 && cd /tmp && cp root-package.json package.json && corepack install && pnpm --version \
 && rm package.json root-package.json \
 && mkdir -p /opt/pnpm/store \
    /repo/node_modules \
    /repo/apps/api/node_modules /repo/apps/web/node_modules \
    /repo/packages/config/node_modules /repo/packages/contracts/node_modules \
    /repo/packages/api-client/node_modules \
    /var/lib/chainops/storage \
 && chown -R node:node /repo /opt/pnpm /opt/corepack /var/lib/chainops/storage
# /var/lib/chainops/storage is the artifact storage mount. A new named volume copies the
# owner of this folder on first use, so node can write to it (#225). An older `storage`
# volume stays root-owned; remove it once (`docker compose ... down --volumes`).
# uid 1000 matches the usual first user on Linux hosts, so files written to the bind mount
# (dist/, .next/) stay owned by the developer.
USER node
