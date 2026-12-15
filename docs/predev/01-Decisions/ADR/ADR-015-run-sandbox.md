# ADR-015 — Run sandbox: runner images, rootless Docker, hardening, limits, network, checkout, artifact extraction, cleanup

Status: Accepted with OPEN parts (owner, 2026-12-03, Gate 1). Amended 2026-12-07 (Trishan0, M1 owner and lead, with M4 concurrence; SP-05a disposition on PR #381): rules 2.3 and 5.4 decided, rule 2.5 added. Amended 2026-12-15 (Trishan0, M1 owner and lead; #210): rule 4.1 decided; rule 6 stage times for Build, Test and Slither lowered from 10 to 9 minutes. OPEN: F-1/F-2 (VPS CPU architecture, kernel, cgroup version, shape) — limit values and the rootless set-up are confirmed by the week-1 spikes; per-run disk cap mechanism (rule 6.3) depends on spike results.

Terms used here:
- **Run container**: the fresh Docker container in which one pipeline run executes repository code (FR-M1-032). The code inside it is **untrusted**.
- **Worker**: the ChainOps background process (pg-boss jobs). It is trusted code.
- **Docker daemon**: the service that creates containers. Whoever controls it can usually become root on that machine.
- **Rootless Docker**: a Docker daemon that runs as an ordinary Linux user, so "root" inside it maps to that unprivileged user on the host.
- **Socket proxy**: a small service in front of the Docker API that only lets through chosen API sections.
- **cgroup v2**: the Linux kernel feature that enforces CPU, memory and process limits. Rootless Docker can only apply limits with cgroup v2 + systemd.
- **Egress**: outgoing network traffic.
- **exec**: running one command inside an existing container (`docker exec`).

## Context

- Requirements: FR-M1-013/014 (Node version setting), FR-M1-017–020 (build variables), FR-M1-032–047 (fresh container, stages, limits, cancel, logs), FR-M1-050, FR-M1-052–054 (artifacts), FR-M1-076, NFR-003–006, NFR-011; DEC-M1-002 (limits), DEC-M1-003, DEC-M1-004, DEC-M1-013, DEC-M1-014, DEC-M1-015.
- Fixed constraints (master prompt §1.3, S-CTX): fresh container per run with Node, Hardhat and Slither preinstalled; stages Checkout → Build → Test → Slither → Policy → Cleanup, Cleanup always runs; exact-commit checkout with a short-lived GitHub App token; deployer keys never enter the container.
- Security-Architecture (S-REQ 04-Architecture): "Build code reaches Docker host or signing secret" — restrict privileges, mounts, network and credentials.
- Gate 1: OQ-11 (separate rootless daemon + socket proxy, no gVisor for now), OQ-12 (network only during Build; platform services and metadata never reachable), OQ-13 (limits table), OQ-14 / RCR-01 (Node 22/24/26, default 24) [Gate1 OQ-11…14, 2026-12-03].
- OPEN facts: F-1/F-2 — VPS `uname -m`, kernel, cgroup version and shape are not known. The design must work on **amd64 and arm64**, and **cgroup v2 is required** on the VPS.

## Decision

### 1. Runner images (IMP-S-001, IMP-S-003)
1.1 One image per supported Node major, from one Dockerfile with a build argument: `chainops-runner:<release>-node22`, `-node24`, `-node26`. **Default for new projects: Node 24** [Gate1 OQ-14]. Node 20 is not offered.
1.2 Base: official `node:<major>-bookworm-slim` (or `-trixie-slim`), pinned **by digest**. Published for amd64 and arm64v8.
1.3 Python: distro `python3` in a virtualenv. Slither pinned `slither-analyzer==0.11.6`, installed with `pip install --require-hashes`.
1.4 Hardhat is preinstalled (constraint) and used to warm compiler caches. The **Hardhat version recorded per run is the repository's own** (`node_modules/hardhat/package.json`), not the image's.
1.5 The image has a non-root user `runner` with a fixed UID (10001). Tools are owned by root and not writable by `runner`.
1.6 CI builds `linux/amd64` + `linux/arm64` with buildx on every change to the runner folder, and rebuilds monthly or on a security advisory. Tags include versions and date.
1.7 Every run stores: image digest, Node version, repo Hardhat version, Slither version, solc version(s).
1.8 A new image is used only for runs created after it is deployed. An old image is deleted only when no queued or running run references it.

### 2. Compilers (IMP-S-002)
2.1 Pre-warm the Hardhat global compiler caches in the image (`compilers-v3` for Hardhat 3, `compilers-v2` for Hardhat 2, under the `hardhat-nodejs` cache) for a curated list: the latest patch of each 0.8.x minor from 0.8.20, plus the latest release.
2.2 Any other solc version is downloaded by Hardhat **during Build only** (the only stage with network).
2.3 Slither runs with `--hardhat-ignore-compile` and reads `artifacts/build-info`. It does not compile again. The `solc-select` Python package is allowed **only** as the hash-pinned transitive dependency of Slither/crytic-compile (they import it at module level). Using it to download, install or select a compiler is forbidden, and its executable is not on the runner's `PATH` in any stage. `$HOME` stays writable (tmpfs, rule 5.4), because the import creates `~/.solc-select/`. After a scan, `~/.solc-select/artifacts` is empty. (Amended 2026-12-07, SP-05a.)
2.4 arm64: official Linux ARM solc binaries exist from 0.8.31. Hardhat 3 uses them, and a community mirror for 0.5.0–0.8.30. Hardhat 2 on arm64 is ASSUMED to fall back to solcjs (slower). Confirmed by the **solc-on-arm64 spike**.
2.5 Compiler-cache integrity: the image ships the pristine cache of rule 2.1, owned by root and not writable by `runner` (rule 1.5), together with a SHA-256 manifest of it. Each stage gets a **fresh** copy on `/workspace` with a fixed `XDG_CACHE_HOME`. No other cache mount is allowed (rule 5.2). Before the stage runs, the copy is checked with `sha256sum -c` against the manifest. If the check fails, the run ends as an Execution error. Integrity against a hostile repository's Hardhat config (still loaded by `console --no-compile`) is verified by SP-09. (Added 2026-12-07, SP-05a. The read-only bind alternative was removed 2026-12-07 (R94-08) because it conflicts with rule 5.2. Bringing a mount option back needs a non-host mount design and an ADR amendment.)

### 3. Docker control (IMP-S-004, IMP-S-005)
3.1 **Hosted VPS:** run containers live on a **separate rootless Docker daemon** owned by an unprivileged user `chainops-runner`. The platform stack (web, api, worker, postgres, hardhat-node) stays on the normal daemon [Gate1 OQ-11].
3.2 The worker reaches the runner daemon **only through a socket proxy** (`tecnativa/docker-socket-proxy`) with `CONTAINERS=1 POST=1 EXEC=1 NETWORKS=1 VOLUMES=1 ALLOW_START=1 ALLOW_STOP=1 ALLOW_RESTARTS=1`; everything else 0 (no BUILD, IMAGES write, SECRETS, SWARM, SYSTEM, PLUGINS). The worker never receives a raw socket. Images are pulled by an operator script, not by the worker.
3.3 **Laptops:** Docker Desktop or Docker Engine as installed, through the same socket proxy and the same container spec. Docs state plainly: "a laptop install must not run repositories you do not trust."
3.4 `.env` and platform volumes are owned by root with mode 600, so `chainops-runner` cannot read them. The runner daemon's data directory sits on its own filesystem or quota (rule 6.3).
3.5 The VPS must use **cgroup v2 with systemd**. Without it, rootless Docker ignores `--cpus`, `--memory` and `--pids-limit`. If the VPS image is cgroup v1, the operator switches it before hosting runs.
3.6 gVisor is **not** adopted. Adding it later needs a new ADR (trigger: a container-escape advisory affecting the VPS kernel, or a spike result showing ≤ 2× slowdown).
3.7 The container-create request is built by **one function** in M1 with no user-controlled fields. A unit test snapshots it and fails if a forbidden field appears. This matters because the socket proxy does **not** filter request bodies.

### 4. Stage execution model (IMP-S-008)
4.1 One container per run. PID 1 is a `sh` loop that waits on `sleep`, as user `runner`. Each stage is one exec as `runner`. (Amended 2026-12-15, M1 owner and lead, #210: with `tini` running `sleep`, the kill of rule 4.2 also killed the `sleep` and so stopped the container.)
4.2 Between stages the worker runs a fixed ChainOps command as user `runner`: `kill -KILL -1`. On Linux this signals every process the caller may signal, except the namespace's PID 1 and the caller itself. This removes background processes left by repo code. (No root exec is needed, since all capabilities are dropped.)
4.3 Slither (M4's stage) is an exec in the same container (FR-M1-037). Whether M4 code is called directly or as an awaited job is decided in ADR-022/ADR-008, not here.

### 5. Container hardening (IMP-S-006)
5.1 `User=runner`, `CapDrop=["ALL"]`, `SecurityOpt=["no-new-privileges:true"]`, default seccomp profile (never `unconfined`).
5.2 `Privileged=false`. No `Devices`. **No host bind mounts. No Docker socket.** No host PID, IPC or network namespace. No restart policy.
5.3 Container `Env` carries no secrets (rule 9.1).
5.4 `ReadonlyRootfs=true` with tmpfs `/tmp` and `$HOME` (`noexec,nosuid,nodev`) and a per-run workspace volume at `/workspace`. The writable compiler-cache copy lives on `/workspace`, with a fixed `XDG_CACHE_HOME` (rule 2.5). No writable-root fallback. **Decided 2026-12-07** on SP-05a evidence: Hardhat 2 and 3 compiled offline with native solc on amd64, and Slither `--hardhat-ignore-compile` gave the same findings as a Slither-driven compile. arm64 is confirmed by SP-05b.
5.5 Labels: `chainops.managed=true`, `chainops.install_id=<id>`, `chainops.run_id=<id>`, `chainops.deadline=<unix seconds>`.

### 6. Limits (IMP-S-007) — starting values [Gate1 OQ-13], set per install in `.env`, recheck after F-2

| | Local profile | Hosted profile |
|---|---|---|
| CPU / memory (swap = memory, i.e. no swap) | 2 CPU / 4 GB | 1 CPU / 3 GB |
| Processes / workspace disk | 512 / 3 GB | 256 / 2 GB |
| Stage time | Checkout 2, Build 9, Test 9, Slither 9 min | same |
| Whole run | 30 min | 20 min |
| Logs | 5 MB per stage, 20 MB per run, then truncated with a visible marker | same |
| Artifacts | 50 MB per run (10 MB per file, 2,000 files — PROPOSED sub-caps) | same |
| Source archive | 100 MB (PROPOSED) | same |
| Concurrent runs | 2 | 1 |

6.0 (Amended 2026-12-15, #210) The socket proxy ends an exec connection that is silent for 10 minutes, so a stage limit of 10 minutes could end as a Docker error instead of a timeout. Build, Test and Slither are capped at 9 minutes (`CHAINOPS_STAGE_TIMEOUT_*_MINUTES`, 1-9). An existing `.env` that sets one of them to 10 or more fails config validation at start-up and must be changed to 9 or less.

6.1 Going over any limit ends the run as **Execution error** (FR-M1-041). No automatic retry once a run is Running; the queue may retry up to 3 times before it starts.
6.2 Also: `ulimit nofile 4096`; `/tmp` tmpfs 256 MB (counts toward memory).
6.3 Workspace disk: a per-run volume on the runner daemon's **dedicated filesystem** sized for (concurrency × workspace limit + images), so a run cannot fill the host disk. The per-run cap uses `--storage-opt size` if the VPS filesystem supports it (overlay2 on xfs with `pquota`); otherwise the worker measures `/workspace` after each stage and ends the run as Execution error when over. OPEN until the rootless-VPS spike.

### 7. Network per stage (IMP-S-009, IMP-S-010)
7.1 **Checkout:** no network for the container (the worker pushes the source in, rule 8).
7.2 **Build** (install + compile): the container is attached to a dedicated egress-only bridge network on the runner daemon.
7.3 Before **Test**, the worker runs `docker network disconnect`. Test, Slither and Cleanup have **no network** [Gate1 OQ-12]. Accepted consequences: tests cannot fork a live network; gas-price lookups in tests fail (gas units are still reported).
7.4 Run containers **never** join the Compose network. Always blocked from runs: api, web, worker, postgres, **hardhat-node** (account #0's key is public, so reaching it = sending transactions as the shared Local deployer), host addresses, RFC 1918, CGNAT `100.64.0.0/10`, link-local `169.254.0.0/16` (including Oracle metadata `169.254.169.254`), loopback, IPv6 ULA and link-local (including `fd00:c1::a9fe:a9fe`).
7.5 Enforcement on the VPS: host firewall rules matching the runner user (`OUTPUT -m owner --uid-owner chainops-runner`, IPv4 and IPv6), because rootful `DOCKER-USER` rules do not see rootless traffic (ASSUMPTION, **sandbox-network-policy spike**). Turn off Oracle IMDS v1. Port 8545 is never published on a public interface.
7.6 An allow-list egress proxy during Build is LATER (trigger: abuse seen on hosted, or operator request).

### 8. Checkout (IMP-S-011)
8.1 The worker mints an installation token scoped to `repositories=[<repo>]`, `permissions={contents: read}`.
8.2 It downloads `GET /repos/{owner}/{repo}/tarball/{sha}` (exact commit), strips GitHub's top folder, caps the archive at 100 MB, and streams it into the container with `PUT /containers/{id}/archive`.
8.3 It then revokes the token (`DELETE /installation/token`). The token **never enters the container**, `.git/config`, environment, logs or job payloads. No `.git` folder and no submodules (documented limit).
8.4 A missing commit or access error → **Execution error**. The token and the redirect URL are never logged.

### 9. Build secrets and log masking (IMP-S-012)
9.1 Build variables are passed as `Env` **on each exec**, Build and Test only (never Slither, never container-create).
9.2 The worker masks each secret value of ≥ 4 characters, plus its base64 and URL-encoded forms, as `***`, in a streaming way (a tail buffer as long as the longest secret handles values split across chunks).
9.3 **The unmasked log is never stored.** Accepted limit: repo code can transform a secret to beat masking (same as any CI).

### 10. Logs, cancel, timeout, orphans (IMP-S-013)
10.1 The exec stream is demultiplexed; ANSI escapes are stripped before storage; lines are capped at 4 KB; size caps from rule 6.
10.2 Kill sequence (cancel or timeout): record the reason → `POST /containers/{id}/kill` (SIGKILL) → remove with `force` and volumes → write Cancelled or Execution error once (FR-M1-045) → Cleanup stage = Passed/Failed for the removal step only.
10.3 Sweeper: a recurring job registered with `QueueService.every` (ADR-008 rule 7; no raw pg-boss cron) every 10 min, plus once at worker start. It lists `chainops.managed=true` containers for this install and removes any whose run is terminal or whose deadline + 5 min has passed, marking still-Running runs as Execution error. Its one DB query counts in the polling budget (ADR-008).

### 11. Artifact extraction (IMP-S-014)
11.1 At the **end of Build**, before Test code runs, the worker pulls `artifacts/` and `build-info` with `GET /containers/{id}/archive`.
11.2 The tar is parsed in memory: regular files only (no symlinks, hard links, devices), no absolute paths, no `..`; caps from rule 6. JSON files are size-limited and schema-checked (ADR-021).
11.3 The worker computes SHA-256 over the exact stored bytes (ADR-026) and writes files write-once, content-addressed, through `ArtifactStore` (ADR-012).
11.4 The artifacts path comes from a ChainOps helper reading Hardhat's build-info output. The worker never loads `hardhat.config`.

## Accepts
IMP-S-001, IMP-S-002, IMP-S-003, IMP-S-004, IMP-S-005, IMP-S-006, IMP-S-007, IMP-S-008, IMP-S-009, IMP-S-010, IMP-S-011, IMP-S-012, IMP-S-013, IMP-S-014

## Options considered
- **Docker control:** rootful platform daemon + proxy (escape or privileged create = host root); rootless + gVisor (extra boundary, slower `npm ci`; not adopted now [Gate1 OQ-11]); Sysbox (extra install, unclear arm64); Docker Desktop ECI (paid).
- **Images:** one image with a Node version manager (large, shell magic inside an untrusted environment); one Node only (breaks FR-M1-013).
- **Stages:** one container per stage on a shared volume (cleaner process trees, but reads against FR-M1-037 "inside that run container"); one `sh -c` script (no per-stage status or network switch).
- **Network:** on in all stages (tests could attack anything reachable); allow-list proxy now (maintenance, breaks unusual hosts — LATER); always off (breaks `npm ci`).
- **Checkout:** `git fetch <sha>` inside the container with a header token (token near untrusted code; fetching an unadvertised SHA unverified); clone with token in URL (leaks into `.git/config`).
- **Secrets:** container-create `Env` (visible in `docker inspect` for the whole run); file in `/workspace` (readable later anyway).
- **Artifacts:** extract at Cleanup (Test code could swap bytecode); `docker cp` to host (symlink/traversal risk).

## Consequences
- Positive: an escape on hosted lands as an unprivileged user that cannot read `.env`, platform data or the Docker socket of the platform. Secrets and tokens never sit in the container's metadata. Deployable bytecode is captured before test code runs.
- Negative: rootless set-up is manual root work on the VPS; no `.git`/submodules in runs; tests cannot use the internet; Hardhat 2 on arm64 may be slow.
- Follow-ups: allow-list Build proxy (LATER); optional self-hosted "allow network during tests" setting (LATER); gVisor via new ADR (LATER); limits re-tuned after F-2.

## Security notes
- Residual: a kernel or runtime zero-day still escapes as `chainops-runner`. The socket proxy cannot filter request bodies; a worker compromise is total compromise anyway. Install scripts get open internet for up to 10 minutes per Build. Repo code from Build/Test can change files a later stage reads (build-info, Slither inputs) — accepted, the evidence describes what the repo's own toolchain produced (see ADR-021). A misconfigured host firewall reopens rule 7.4.
- Laptops give no host isolation guarantee; this is documented, not engineered away.

## Verification
- **Week-1 spike: rootless Docker on the VPS** — on F-1's architecture: cgroup v2 present; `--cpus/--memory/--pids-limit` enforced under rootless; socket proxy (arm64 image available) in front of the rootless socket; `.env` unreadable by `chainops-runner`; disk-cap mechanism of rule 6.3; ChainVault fixture runs within OQ-13 limits.
- **Week-1 spike: sandbox network policy** — from inside a run container: Build can reach `registry.npmjs.org` and `binaries.soliditylang.org`; after disconnect nothing is reachable; at all times api, postgres, hardhat-node:8545, host ports, 169.254.169.254 and `fd00:c1::a9fe:a9fe` are refused (IPv4 and IPv6).
- **Week-1 spike: solc on arm64** — Hardhat 2 and Hardhat 3 fixtures compile offline from the pre-warmed cache on arm64; Slither `--hardhat-ignore-compile` gives the same findings as a Slither-driven compile on ChainVault; read-only root filesystem works with a writable cache copy.
- Tests: container-spec snapshot test; malicious fixture (tries socket, metadata, hardhat-node, fork bomb, disk fill, background process surviving a stage, secret echo) → all denied or ended as Execution error, no secret in stored logs; tar fixture with symlink/`..` rejected.

## Sources
(checked 2026-12-02 unless noted; reused from P1-Security)
- Node images, amd64 + arm64v8 tags: docker-library/official-images `library/node` (26.14.0, 24.23.0, 22.23.5).
- Node release schedule: https://github.com/nodejs/Release (schedule.json).
- Hardhat 3 Node support (≥ 22.13.0): https://hardhat.org/docs/reference/nodejs-support (Hardhat 3). Hardhat 3.24.0 / 2.30.0 on npm; compiler cache paths read from source (`build-system/compiler/index.ts`, `internal/util/global-dir.ts`, `solc-info.ts`).
- Slither 0.11.6 (Python ≥ 3.10): https://pypi.org/project/slither-analyzer ; crytic-compile 0.4.2 `platform/hardhat.py` (source read).
- Solidity 0.8.31 ARM binaries: https://www.soliditylang.org/blog/2025/12/03/solidity-0.8.31-release-announcement/ ; solc-select 1.2.0: https://github.com/crytic/solc-select
- Socket proxy sections, no body filtering: https://github.com/Tecnativa/docker-socket-proxy (README, no release version shown).
- Rootless limits need cgroup v2 + systemd: https://docs.docker.com/engine/security/rootless/troubleshoot/
- Default seccomp profile: https://docs.docker.com/engine/security/seccomp/
- `--read-only`, `--tmpfs`, `--storage-opt size`: https://docs.docker.com/reference/cli/docker/container/run/
- Network disconnect on user-defined bridges: https://docs.docker.com/engine/network/drivers/bridge/
- Oracle metadata addresses, IMDS v1 disable: https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/gettingmetadata.htm
- Installation tokens (scope, 1 h): https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app ; revoke: https://docs.github.com/en/rest/apps/installations ; tarball (5-min links): https://docs.github.com/en/rest/repos/contents
- Container archive API: https://docs.docker.com/reference/api/engine/version/v1.57/operations/ContainerArchive.md
- `kill(-1, sig)` semantics: https://man7.org/linux/man-pages/man2/kill.2.html (man-pages 6.19, checked 2026-12-03).
- ECI needs Docker Business: https://docs.docker.com/enterprise/security/hardened-desktop/enhanced-container-isolation/
- gVisor platforms: https://gvisor.dev/docs/user_guide/install
