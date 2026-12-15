# Trusted control-plane fixture only; production runners are supplied by #96.
FROM node:24.23.0-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends tini \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --gid 10001 runner \
    && useradd --uid 10001 --gid 10001 --create-home runner \
    && mkdir -p /workspace && chown runner:runner /workspace \
    && printf '#!/bin/sh\nexec "$@"\n' > /usr/local/bin/chainops-stage \
    && chmod 0555 /usr/local/bin/chainops-stage
USER runner
WORKDIR /workspace
