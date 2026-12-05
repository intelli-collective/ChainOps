# Local chain for the Compose stack: Hardhat 3.24 node on chain 31337 (ADR-010 rule 5).
# Build context: this folder. Same base image as the app (ADR-001 rule 5).
FROM node:24.23.0-trixie-slim
ENV NODE_ENV=production
WORKDIR /hardhat
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY hardhat.config.js ./
# Hardhat writes artifacts/ and cache/ next to the config at start.
RUN mkdir artifacts cache && chown node:node artifacts cache
USER node
EXPOSE 8545
# 0.0.0.0 inside the container only; Compose never publishes 8545 (ADR-011 rule 17).
CMD ["node_modules/.bin/hardhat", "node", "--hostname", "0.0.0.0", "--port", "8545"]
