# Disposable SP-05a image. One installation layer bounds VFS disk use.
FROM node:24.23.0-bookworm-slim@sha256:8e12e31d005d7c14673383bdc64449a483168ec397230792c493fce5c28013e8
COPY . /opt/spike/
ENV HOME=/opt/warm-home XDG_CACHE_HOME=/opt/warm-home/.cache CI=true HARDHAT_DISABLE_TELEMETRY_PROMPT=true
RUN --mount=type=secret,id=proxy_ca \
    apt-get -o Acquire::https::CaInfo=/run/secrets/proxy_ca update && \
    apt-get -o Acquire::https::CaInfo=/run/secrets/proxy_ca install -y --no-install-recommends python3 python3-venv ca-certificates tini && \
    rm -rf /var/lib/apt/lists/* && \
    python3 -m venv /opt/venv && \
    /opt/venv/bin/pip install --no-index --find-links=/opt/spike/wheels --require-hashes -r /opt/spike/requirements.lock && \
    /opt/venv/bin/pip check && \
    mv /opt/spike/fixtures /opt/fixtures && \
    NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca npm ci --prefix /opt/fixtures/hh2 && \
    NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca npm ci --prefix /opt/fixtures/hh3 && \
    NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca sh /opt/spike/warm.sh && \
    mv /opt/spike/audit /opt/audit && \
    groupadd -g 10001 runner && useradd -u 10001 -g 10001 -m runner && \
    mkdir -p /workspace && chown runner:runner /workspace && \
    touch /rootfs-write-probe && chmod 666 /rootfs-write-probe && \
    rm -rf /opt/spike/wheels /root/.npm && \
    chmod -R a+rX /opt && chmod -R a-w /opt && chmod a+x /opt/audit/hardhat /opt/audit/solc /opt/audit/solc-select
ENV HOME=/home/runner XDG_CACHE_HOME=/home/runner/.cache PATH=/opt/audit:/opt/venv/bin:/usr/local/bin:/usr/bin:/bin
USER 10001:10001
ENTRYPOINT ["/usr/bin/tini","--"]
CMD ["sleep","infinity"]
