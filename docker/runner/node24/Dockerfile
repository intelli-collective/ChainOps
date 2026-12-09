# #96: linux/amd64 only until SP-05b; operator/CI builds, never the worker.
ARG NODE_IMAGE=node:24.23.0-bookworm-slim@sha256:8e12e31d005d7c14673383bdc64449a483168ec397230792c493fce5c28013e8
FROM ${NODE_IMAGE}
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-venv ca-certificates tini \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 runner \
    && useradd --uid 10001 --gid 10001 --create-home runner \
    && mkdir -p /workspace && chown runner:runner /workspace
WORKDIR /opt/chainops
COPY requirements.lock compilers.lock.json ./
COPY hh2/package.json hh2/package-lock.json ./hh2/
COPY hh3/package.json hh3/package-lock.json ./hh3/
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir --only-binary=:all: --require-hashes -r requirements.lock \
    && /opt/venv/bin/pip check \
    && npm ci --prefix hh2 --ignore-scripts --no-audit --no-fund \
    && npm ci --prefix hh3 --ignore-scripts --no-audit --no-fund \
    && npm cache clean --force
COPY scripts/warm-compilers.cjs scripts/cache.py ./
ENV XDG_CACHE_HOME=/opt/chainops/compiler-cache CI=true HARDHAT_DISABLE_TELEMETRY_PROMPT=true
RUN node warm-compilers.cjs && python3 cache.py manifest \
    && chmod -R a+rX /opt/chainops /opt/venv \
    && chmod -R a-w /opt/chainops /opt/venv
COPY --chmod=0555 scripts/chainops-stage scripts/chainops-verify-cache scripts/slither /usr/local/bin/
# Fixed paths match #173's container builder; the cache lives on executable workspace storage.
ENV HOME=/home/runner XDG_CACHE_HOME=/workspace/.cache PATH=/usr/local/bin:/usr/bin:/bin
USER runner
WORKDIR /workspace
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sleep", "infinity"]
