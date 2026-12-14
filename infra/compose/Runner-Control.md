# Local runner control (#173)

`run-docker-proxy` is the sole Compose service holding the Docker socket. Its port
is not published. Only the worker shares the internal `runner-control` network;
API, web, PostgreSQL, Hardhat and run containers do not join that network.
The image is pinned to the public `tecnativa/docker-socket-proxy:lts` manifest
digest resolved on 2026-12-09. API sections follow ADR-015 rule 3.2; other
sections, including the image/build/system write endpoints, are disabled.

The proxy filters endpoints, not container-create bodies. A read-only socket bind
does not make Docker requests read-only. M1's `containerSpec` is the sole create
builder: it accepts strict worker-owned run identity, pinned image digest and
deadline metadata. CPU, memory and PID limits come from the existing validated
configuration. No command, secret, mount or privilege override is accepted.
The image repository comes from `CHAINOPS_RUNNER_IMAGE`; its digest comes from
`CHAINOPS_RUNNER_IMAGE_DIGEST` (decided 2026-12-14, #196), not repository contents. Operators pre-pull images;
the worker has no image pull/build API.

`RunDockerClient` is registered only in `PipelineJobsModule`. It accepts the
configured socket-proxy HTTP/TCP endpoint, refuses raw Unix sockets and URL
credentials, validates resource IDs, and checks managed/install/run labels before
starting or removing resources. Cleanup stops/removes the container and its
owned workspace volume; missing resources are harmless. Ambiguous create errors
leave labelled resources for reconciliation rather than deleting blindly.

This ticket supplies the control-plane adapter. The existing executor still has
stub stages. The RunSandbox/stage tickets wire actual run execution, per-stage
network changes and compiler-cache integrity checks. The runner image is #96;
it must provide `runner` (UID/GID 10001), `/usr/bin/tini`, and a runner-owned
`/workspace`. A workspace volume is not a hard disk quota: disk measurement/quota
and orphan sweeping remain in their respective tickets. Hosted deployment must
use the separate rootless daemon and verify cgroup v2/systemd in SP-02.

A laptop install must not run repositories you do not trust (ADR-015 rule 3.3).
SP-08's platform reachability measurements remain outstanding. This change does
not claim VPS or laptop isolation beyond the tested control-plane boundaries.

Verification: `pnpm --filter @chainops/api exec vitest run --project unit
src/modules/m1-pipeline/infra/docker` checks the complete create snapshot,
injection rejection, ownership and sanitized failures. `pnpm test:int` includes
the real Docker/proxy tests: non-root identity, read-only root, writable
workspace/tmp/home, inspected limits/labels, repeated cleanup, denied
build/image/system/secret endpoints and foreign-container preservation. These
tests use a trusted minimal fixture image instead of the future #96 image; only
the image reference is replaced with its locally built content ID. All request
flags and proxy operations use the production adapter. They do not execute an
untrusted repository or verify hosted cgroup enforcement.
