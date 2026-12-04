# P1 — Security-critical decision discovery (IMP-S)

Phase 1 sub-agent output for master prompt §3.4. Date: 2 Dec 2026. Status of every item: PROPOSED or Open. No ADRs, schemas or contracts are written here.

Status words used: **DECIDED** (cite source) · **PROPOSED** (this agent's recommendation) · **ASSUMPTION** (what changes if wrong) · **OPEN** (needs an answer).

Terms used below:
- **Run container**: the fresh Docker container in which one pipeline run executes repository code (FR-M1-032).
- **Worker**: the ChainOps background process that runs pg-boss jobs. It is trusted code.
- **Docker daemon**: the background service that creates containers. Whoever controls it can usually become root on that machine.
- **Egress**: outgoing network traffic from a container.
- **AAD** (additional authenticated data): data bound to a ciphertext. Decryption fails if it differs. It is not encrypted.
- **HKDF**: a standard function that derives several independent keys from one master secret.
- **SSRF** (server-side request forgery): tricking the server into calling an address the attacker chooses, such as an internal service.

---

## Summary

**Already fixed by the sources (constraints, not items).** A fresh container runs each pipeline, with Node, Hardhat and Slither preinstalled. Stages are Checkout → Build → Test → Slither → Policy → Cleanup, and Cleanup always runs. Checkout uses the exact commit and a short-lived GitHub App token. Deployer keys never enter the container (FR-M1-018/032–041, NFR-004–006). Keys are encrypted and never shown. Only the M1 signer decrypts them, and only the M2 deployment worker may call it (FR-M1-065/070/071, BR-010, NFR-010). Each install has its own encryption key and its own `.env` file, which never goes into the repository (§2 p2, Deployment-Models). The webhook signature is checked and repeated delivery IDs are ignored (FR-M1-023/024, NFR-009). The password must be at least 8 characters with a number and a symbol, and is stored hashed. Reset tokens are time-limited and single-use (FR-M5-024/025/028/030). The backend checks every permission (NFR-002). The audit table and function are shared (FR-M5-079/080). Approvals: one per run. Auto-approval applies to Local only. The signer trusts only the persisted state (BR-006/021/022). Only Local Hardhat and Sepolia are allowed, with no key import (BR-008, FR-M1-064). Free resources only, with Neon as the database, and the Oracle VPS hosts the public instance (S-DEC2 via master prompt §1.3).

**Main proposals.** On the hosted instance, run containers use a separate rootless Docker daemon. The worker reaches it through a socket proxy, and gVisor is added if a spike passes. Each run is hardened: no capabilities, non-root user, limits, no host mounts, labels. The network is on during Build and off from Test onward. Platform services, `hardhat-node`, private ranges and cloud metadata are always blocked. The worker downloads source (tarball) with a token scoped to one repo, then revokes it. The token never enters the container. Keys: two root keys in `.env`. The wallet key goes to the worker only. The data key goes to the api and the worker. Encryption is AES-256-GCM with HKDF subkeys, row-bound AAD and versioned envelopes. The signer re-checks the persisted approval and its source against the chain, plus the fingerprint, and the signed transaction is persisted before broadcast. Auth: server-side sessions in PostgreSQL with a `__Host-` cookie, Origin/Fetch-Metadata CSRF checks and argon2id at OWASP parameters. Audit is append-only through DB grants plus a trigger.

**Assumed.** The VPS CPU architecture is unknown, so all images are designed multi-arch. A worker compromise counts as total compromise; the design limits the blast radius only to the host. Several library behaviours were read from source code, not docs (marked).

**Couldn't do.** I could not read S-CTX or S-DEC2 (no Projects tool in this session). I used the master prompt §1.3 summary and the reconciled S-REQ. I had no VPS shell. Docker Hub and nodejs.org were blocked by the egress proxy, so image facts come from the docker-library GitHub manifest. I could not verify that GitHub serves an unadvertised SHA on `git fetch` (marked ASSUMPTION). The tarball route avoids the question.

**Top 5 items needing the owner:**
1. IMP-S-015: hosted sign-up mode and run quotas. Open sign-up means strangers run code on the owner's VPS.
2. IMP-S-007: starting resource limits (DEC-M1-002).
3. IMP-S-009: Test and Slither run without internet. This breaks gas-price lookups and fork tests.
4. IMP-S-024: where the GitHub App secrets live (DB encrypted vs `.env`). The S-REQ wording says `.env`. Possible RCR.
5. IMP-S-039: the Owner/Admin "Yes*" scope (DEC-M5-001).

Also flagged as an RCR candidate: FR-M1-014 sets the default Node version to "20 LTS". Node 20 reached end of life on 30 Apr 2026, and Hardhat 3 needs Node ≥ 22.13 (IMP-S-001).

---

## Items

### A. Run sandbox (M1)

### IMP-S-001 — Runner image: base image, pinned toolchain, and which Node versions a run can choose
Serves: FR-M1-013, FR-M1-014, FR-M1-032, FR-M1-035, FR-M1-047, NFR-003, NFR-004, DEC-M1-002
Options: A) One image per supported Node major (`chainops-runner:<ver>-node22`, `-node24`, `-node26`), built from one Dockerfile with a build argument. B) One image with several Node versions and a version manager. C) One Node version only, ignoring the per-project Node setting.
Trade-offs: A is simple and reproducible, but there are more images to build. B gives one large image, and a version manager adds shell magic inside an untrusted environment. C breaks FR-M1-013 (Node version is a pipeline setting).
Recommendation: **A**, because each run records one image digest and the images stay small. Proposed pins (spike confirms):
- Base: official `node:<major>-bookworm-slim` (or `-trixie-slim`). Current tags are 26.14.0 (LTS), 24.23.0 and 22.23.5. All are published for amd64 and arm64v8 [docker-library/official-images `library/node`, checked 2026-12-02].
- Supported majors: 22, 24, 26. Node 20 ended on 2026-04-30. Node 22 is supported to 2027-04-30, Node 24 to 2028-04-30 and Node 26 (LTS since 2026-10-28) to 2029-04-30 [https://github.com/nodejs/Release schedule.json, checked 2026-12-02]. Hardhat 3 needs Node ≥ v22.13.0 [https://hardhat.org/docs/reference/nodejs-support, Hardhat 3, checked 2026-12-02].
- Python: the distro `python3` in a virtualenv (Debian blocks system-wide pip installs). Slither needs Python ≥ 3.10 [https://pypi.org/project/slither-analyzer, 0.11.6 released 2026-07-28, checked 2026-12-02]. crytic-compile needs >= 3.10, != 3.12.0 [PyPI crytic-compile 0.4.2, checked 2026-12-02].
- Slither pinned `slither-analyzer==0.11.6` with hashes (`pip install --require-hashes`).
- Hardhat: preinstalled to satisfy the DECIDED constraint and to warm compiler caches (IMP-S-002). Note that `npx hardhat` uses the repository's own Hardhat from `node_modules`. The tool version recorded per run must be the repo's Hardhat, read from `node_modules/hardhat/package.json`, not the image's. Current lines: Hardhat 3.24.0 and Hardhat 2.30.0 [npm registry, checked 2026-12-02].
- The image runs as a non-root user `runner` (fixed UID, for example 10001). Tools are owned by root and cannot be written by `runner`.
- Default for new projects: Node 24 (RCR against FR-M1-014 "20 LTS"), or 22 if the owner prefers the oldest supported version.

Cross-module impact: M4 (Slither version recorded in scan evidence, FR-M4-001). M5 wizard default value. M1 config versions store the Node major.
Scope: NOW (rule #3 security-critical; #6 expensive to change)
Needs owner decision: Yes. The default Node version changes FR-M1-014, so an RCR is needed, and the supported-majors list is a product promise.
Status: Proposed
Labels: RCR candidate (FR-M1-014). ASSUMPTION: Hardhat 2 projects still work on Node 22–26 (spike checks one HH2 and one HH3 fixture).

### IMP-S-002 — solc handling: no run-time compiler downloads where possible, and arm64
Serves: FR-M1-035, FR-M1-037, FR-M4-001, NFR-003, NFR-004
Options: A) Pre-warm the Hardhat global compiler caches in the image for a curated solc list, and let Build download anything else while it still has network (IMP-S-009). B) Rewrite the repo's config to point `solidity.path` at baked binaries. C) Allow downloads in every stage.
Trade-offs: A changes no user code. A version outside the list costs one download during Build. B means editing untrusted config files, which is fragile and executes repo code to read them. C keeps the network open while tests run.
Recommendation: **A**, because it needs no config surgery and the network-off stages never need solc. Details:
- Hardhat 3 caches compilers under the global cache dir in `compilers-v3`. Hardhat 2 uses `compilers-v2`. Both live under the `hardhat-nodejs` cache (env-paths, usually `~/.cache/hardhat-nodejs`) [source: hardhat@3.24.0 `build-system/compiler/index.ts`; hardhat@2.30.0 `internal/util/global-dir.ts`, read 2026-12-02]. Pre-warm both by compiling a tiny fixture per curated version at image build.
- arm64: official Linux ARM binaries exist from Solidity 0.8.31 [https://www.soliditylang.org/blog/2025/12/03/solidity-0.8.31-release-announcement/, checked 2026-12-02]. Hardhat 3 uses official arm64 builds for ≥ 0.8.31 and a community mirror for 0.5.0–0.8.30 [hardhat@3.24.0 `solc-info.ts`, source read 2026-12-02]. Hardhat 2 picks the compiler platform by OS only and checks that the binary runs. On arm64 it is ASSUMED to fall back to solcjs (WASM), which is slower; the spike confirms.
- Slither: run with `--hardhat-ignore-compile`. crytic-compile then reads `artifacts/build-info` and does not run `npx hardhat compile --force` again [crytic-compile 0.4.2 `platform/hardhat.py`, source read 2026-12-02]. So **solc-select is not needed**. solc-select only has native arm64 for ≥ 0.8.31, and older versions need QEMU [https://github.com/crytic/solc-select, PyPI 1.2.0, checked 2026-12-02].
- Curated list: the latest patch of each 0.8.x minor from 0.8.20 onward, plus the latest compiler (npm `solc` is at 0.8.39, ASSUMED to match the latest compiler).

Cross-module impact: M4 (Slither invocation flag, scan evidence uses the Build output).
Scope: NOW (rule #3)
Needs owner decision: No. Proceeding with the recommendation unless the owner objects.
Status: Proposed
Labels: ASSUMPTION: Slither via build-info gives the same findings as a Slither-driven compile (spike: compare both on the ChainVault fixture).

### IMP-S-003 — Runner image build, multi-arch and update policy
Serves: FR-M1-032, FR-M1-047, NFR-003
Options: A) CI builds `linux/amd64` + `linux/arm64` with buildx on every change to the runner folder, pins the base by digest, and rebuilds monthly or on advisories. B) Local builds per install. C) amd64 only.
Trade-offs: A is reproducible and needs a registry (GHCR is free for public repos, ASSUMPTION). B is slow and drifts. C fails if the Oracle VPS is Ampere (arm64, OPEN).
Recommendation: **A**, because the VPS architecture is unknown and runs must record exact tool versions. Policy:
- Image tags include versions and date. Every run stores the image digest, Node, Hardhat (repo), Slither and solc versions.
- Base images and pip/npm installs are pinned. Dependabot watches the Dockerfile (IMP-S-045).
- An old image is deleted only when no queued or running run references it.
- A new image is used only for runs created after it is deployed (a running run keeps its image, BR-003).

Cross-module impact: M4 (tool versions in evidence). Platform CI.
Scope: NOW (rule #3, #6)
Needs owner decision: No
Status: Proposed

### IMP-S-004 — How the worker controls Docker on a laptop (Docker Desktop / Docker Engine)
Serves: FR-M1-032, FR-M1-039, NFR-004, NFR-011
Options: A) Mount the raw `docker.sock` into the worker. B) The worker talks to a socket proxy (`tecnativa/docker-socket-proxy`) that allows only the needed API sections. C) Require Docker Desktop Enhanced Container Isolation.
Trade-offs: A gives the worker full control of the Docker VM. On Docker Desktop, a container could also bind-mount the shared home folder. B blocks unused endpoints but **does not filter request bodies**. Its controls are per API section (`CONTAINERS`, `POST`, `ALLOW_START`, `ALLOW_STOP`, `EXEC`, `NETWORKS`, `VOLUMES`, `IMAGES`…), and `POST=0` means GET/HEAD only. So a create call with `Privileged` or `Binds` would pass [https://github.com/Tecnativa/docker-socket-proxy README, no release version shown, checked 2026-12-02]. C needs a Docker Business subscription [https://docs.docker.com/enterprise/security/hardened-desktop/enhanced-container-isolation/, checked 2026-12-02], which is not free.
Recommendation: **B, the same code path as hosted**, with `CONTAINERS=1 POST=1 EXEC=1 NETWORKS=1 VOLUMES=1 ALLOW_START=1 ALLOW_STOP=1 ALLOW_RESTARTS=1` and everything else 0 (no BUILD, SECRETS, SWARM, SYSTEM, PLUGINS). Accept that the laptop operator runs their own team's code. Document plainly: "a laptop install must not run repositories you do not trust". The worker's container-create code is the only place that builds the container spec. A unit test asserts the spec (IMP-S-006).
Cross-module impact: Compose file (platform agent). M1 only.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed
Labels: ASSUMPTION: the proxy image supports arm64 (spike).

### IMP-S-005 — How the worker controls Docker on the hosted VPS without becoming a host-root hole
Serves: FR-M1-032, FR-M1-041, NFR-004, Security-Architecture "Build code reaches Docker host"
Options:
A) The worker uses the same rootful daemon that runs the platform, through a socket proxy.
B) A **separate rootless Docker daemon** owned by an unprivileged Linux user (`chainops-runner`) runs only run containers. The worker reaches it through a socket proxy. The platform stack stays on the normal daemon.
C) B plus **gVisor `runsc`** as that daemon's runtime for run containers.
D) Sysbox runtime.
Trade-offs:
- A: a container escape or a body-unfiltered privileged create means host root.
- B: an escape lands as an unprivileged user that cannot read `.env` or the platform's volumes. Limits work only with cgroup v2 + systemd. With cgroup v1, `--cpus/--memory/--pids-limit` are ignored. AppArmor is unsupported [https://docs.docker.com/engine/security/rootless/troubleshoot/, checked 2026-12-02].
- C: an extra kernel boundary. gVisor supports x86_64 and ARM64 on Linux 5.6+ [https://gvisor.dev/docs/user_guide/install, checked 2026-12-02]. It is slower for heavy file I/O such as `npm ci`.
- D: an extra install with less documentation for arm64 (not verified, ASSUMPTION).
Recommendation: **B now, C if the week-1 spike passes** (npm ci + compile + test time within 2× of runc on the VPS). B is the first layer that turns "escape = root" into "escape = nobody". Settings:
- The worker gets only the proxy address, never a raw socket.
- The runner user's home and the daemon's data dir are on their own filesystem or quota (IMP-S-007).
- `.env` and the platform volumes are owned by root/compose with mode 600, so the runner user cannot read them.
- Check `cgroup v2` on the VPS image. Oracle Linux 8 defaults to v1 and newer distros to v2 (ASSUMPTION, spike).

Cross-module impact: Hosting outline (platform agent). Compose for hosted differs from dev only in the Docker endpoint (config, NFR-011).
Scope: NOW (rule #3, #6)
Needs owner decision: Yes. It is the security posture of the owner's VPS and needs root setup work on it.
Status: Proposed
Labels: Spike S1 "Docker control on hosted VPS". OPEN: VPS arch and kernel.

### IMP-S-006 — Run container hardening baseline (the container spec)
Serves: FR-M1-018, FR-M1-032, FR-M1-033, FR-M1-041, NFR-004, NFR-006
Options: A) A fixed hardened spec that one function builds, with no user-controlled fields. B) Per-project overrides.
Trade-offs: A is auditable and testable. B adds a large attack surface for no stated need.
Recommendation: **A**. Every run container gets:
- `User=runner` (non-root, fixed UID). `CapDrop=["ALL"]`. `SecurityOpt=["no-new-privileges:true"]`. Default seccomp profile, never `unconfined`. The default profile applies unless overridden and blocks about 44 syscalls such as `mount`, `bpf` and io_uring [https://docs.docker.com/engine/security/seccomp/, checked 2026-12-02].
- `Privileged=false`. No `Devices`. No `Binds` to host paths. **No Docker socket.** No host PID/IPC/network namespaces.
- `ReadonlyRootfs=true` with tmpfs `/workspace`, `/tmp` and `$HOME`, **if** the spike shows Hardhat can use a writable cache copy. Otherwise the writable layer is accepted, because the container is discarded after the run anyway [`--read-only`, `--tmpfs`: https://docs.docker.com/reference/cli/docker/container/run/, checked 2026-12-02].
- Limits from IMP-S-007. Labels from IMP-S-013. No restart policy. Environment variables carry no secrets (secrets are passed per exec, IMP-S-011).
- A unit test snapshots the spec and fails if any forbidden field appears.

Cross-module impact: M4 Slither runs inside it (FR-M1-037).
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-007 — Resource and time limits: starting values for the spike (DEC-M1-002)
Serves: FR-M1-041, FR-M1-046, NFR-004, NFR-005, DEC-M1-002, DEC-M1-003
Options: A) Fixed install-wide defaults, configurable by the operator through `.env`. B) Per-project limits. C) No numbers until after development.
Trade-offs: A is simple, and the hosted operator can tighten it. B needs UI and abuse rules. C blocks the sandbox spike and leaves "no run Running forever" untestable.
Recommendation: **A**. Proposed starting values (the spike measures fixtures and adjusts):
- CPU: `--cpus 2`. Memory: 4 GiB, swap = memory (no swap). PIDs: 512. Open files: ulimit nofile 4096.
- Disk: `/workspace` tmpfs 3 GiB, `/tmp` 512 MiB, `$HOME` cache 1 GiB. tmpfs counts toward memory, so set the container memory to cover it, or use a per-run volume on a quota-limited filesystem. `--storage-opt size` works only with overlay2 on xfs with `pquota` [https://docs.docker.com/reference/cli/docker/container/run/, checked 2026-12-02].
- Time per stage: Checkout 2 min, Build (install + compile) 10 min, Test 10 min, Slither 10 min. Whole run 30 min. Exceeding any limit gives **Execution error** (FR-M1-041). Install failure stays "Compile failed" until DEC-M1-003 says otherwise.
- Logs: 5 MiB per stage, 20 MiB per run, then truncate with a visible marker.
- Artifacts: 50 MiB per run, 10 MiB per file, 2,000 files max (IMP-S-012).
- Source archive: 100 MiB.
- Concurrency on hosted: 1 run at a time per host at first (Oracle free shape assumed). Raise after measuring.

Cross-module impact: M4 (Slither timeout means Execution error, FR-M1-042/FR-M4-003). Config list.
Scope: NOW (rule #3, #5 blocks the sandbox spike)
Needs owner decision: Yes. These are product limits (DEC-M1-002 is "OPEN: product/engineering") and capacity on the owner's VPS.
Status: Open

### IMP-S-008 — Stage execution model inside "one run container"
Serves: FR-M1-037, FR-M1-040, FR-M1-033, NFR-004, DEC-M1-004
Options: A) One long-lived container per run (PID 1 = `tini` + `sleep`). Each stage is a `docker exec` as `runner`. Between stages the worker kills every process except PID 1 and disconnects the network when needed. B) One container per stage sharing a per-run volume. C) One `sh -c` script for all stages.
Trade-offs: A matches "Slither inside the same run container" (FR-M1-037). Leftover background processes from repo code are killed between stages. B gives each stage a fresh process tree and its own network setting, but it is several containers per run, which needs an RCR-level reading of FR-M1-037. C cannot report stage status separately and cannot switch the network mid-run.
Recommendation: **A**, because it fits the wording and still gives per-stage control. The kill step is `pkill -KILL -u runner` run as root via exec (the exec user is root only for this fixed command). It is a ChainOps-owned command, never a repo command.
Cross-module impact: M4 Slither stage is an exec in this container (DEC-M1-004 still decides whether M4's code is a direct call or a waited job).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed
Labels: Residual risk: repo code from Build or Test can still change files that a later stage reads (see IMP-S-012, IMP-S-043).

### IMP-S-009 — Network policy per stage
Serves: FR-M1-017, FR-M1-035, NFR-004, NFR-006, Security-Architecture "Build code reaches … signing secret"
Options: A) **Two phases.** Checkout has no container network (the worker pushes the source, IMP-S-010). Build (install + compile) is on a dedicated egress-only bridge network. Before Test the worker runs `docker network disconnect`, so Test, Slither and Cleanup have no network. B) A as well as an allow-list proxy (Squid/tinyproxy) during Build, limited to `registry.npmjs.org`, `binaries.soliditylang.org`, `github.com` codeload and similar. C) Network on for all stages. D) `--network none` always, with dependencies vendored.
Trade-offs: A blocks lateral movement and exfiltration during the stages where most repo code runs. Install scripts still get open internet for up to 10 minutes. B is tighter but breaks unusual dependency hosts, needs a maintained list and is another service. C is simplest, and repo tests could attack anything reachable. D breaks `npm ci`. Docker lets you disconnect a running container from a user-defined network [https://docs.docker.com/engine/network/drivers/bridge/, checked 2026-12-02].
Recommendation: **A now. B LATER**, triggered by abuse seen on hosted or by operator request. Consequences the owner must accept:
- `hardhat-gas-reporter` price lookups (for example with `COINMARKETCAP_API_KEY`) fail during Test. Gas units are still reported (ASSUMPTION).
- Tests that fork a live network cannot run (fork-test evidence is not confirmed scope, GAP-M4-011).
- Optional LATER: a per-install setting "allow network during tests" for self-hosted only.

Cross-module impact: M4 (Slither offline). M1 build variables (IMP-S-011).
Scope: NOW (rule #3)
Needs owner decision: Yes. It changes what user test suites can do.
Status: Proposed
Labels: Spike S2 "sandbox network policy".

### IMP-S-010 — Blocked destinations: platform services, hardhat-node, private ranges, cloud metadata
Serves: NFR-004, FR-M1-061, readiness checklist "keep untrusted code away from platform services … cloud metadata"
Options: A) Run containers never join the Compose network. Host firewall rules drop traffic from run containers to host addresses, RFC 1918, CGNAT `100.64.0.0/10`, link-local `169.254.0.0/16`, loopback and IPv6 ULA/link-local. B) Rely on Docker network separation only.
Trade-offs: A has more setup but closes the known paths. B leaves the host's own ports and the metadata service reachable through NAT.
Recommendation: **A**.
- Oracle Cloud's metadata service is at `http://169.254.169.254` and `http://[fd00:c1::a9fe:a9fe]`. IMDSv2 needs the header `Authorization: Bearer Oracle`, and the legacy v1 endpoints can be turned off [https://docs.oracle.com/en-us/iaas/Content/Compute/Tasks/gettingmetadata.htm, checked 2026-12-02]. **Turn off IMDS v1** on the VPS and block both addresses.
- With rootless Docker (IMP-S-005), rootful `DOCKER-USER` rules do not apply. Use an `OUTPUT` rule with `-m owner --uid-owner chainops-runner` (ASSUMPTION, spike).
- **hardhat-node must be unreachable**. Account #0's key is public knowledge, so anything that can reach the node can send transactions as the shared Local deployer. Also never publish port 8545 on the hosted host's public interface.
- Postgres/Neon, api, web and worker are unreachable from runs.

Cross-module impact: M2/M3 (Local chain integrity on the shared hosted chain). Hosting outline.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-011 — Checkout mechanics: token scope, lifetime, exact SHA, keeping the token out of the container
Serves: FR-M1-034, FR-M1-004, FR-M1-010, NFR-003
Options: A) The worker creates a token with `repositories=[<repo>]` and `permissions={contents: read}`. It downloads `GET /repos/{o}/{r}/tarball/{sha}` and streams the tar into the container with the Docker archive API (`PUT /containers/{id}/archive`). Then it revokes the token with `DELETE /installation/token`. B) `git fetch --depth 1 origin <sha>` inside the container, with the token passed once as `-c http.extraHeader` before any repo code runs, then revoked. C) Clone inside the container with the token in the URL.
Trade-offs:
- A: the token never enters the container. There is no `.git` directory and no submodules (acceptable for Hardhat npm projects, a documented limit). The worker parses a gzip stream it did not create (size cap needed). Tarball links for private repos expire after 5 minutes [https://docs.github.com/en/rest/repos/contents, checked 2026-12-02].
- B: real git. GitHub serving an unadvertised SHA is an ASSUMPTION; git only documents that a refspec source "can also be a fully spelled hex object name" [https://git-scm.com/docs/git-fetch, checked 2026-12-02].
- C: leaks the token into `.git/config` and process listings.
Recommendation: **A**, because the token never touches untrusted code and no git binary is needed in the worker. Facts: installation tokens expire after 1 hour and can be scoped with `repositories`/`repository_ids` and `permissions` [https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app, checked 2026-12-02]. `DELETE /installation/token` returns 204 and invalidates the token [https://docs.github.com/en/rest/apps/installations, checked 2026-12-02].
- Strip the top folder that GitHub adds to the archive.
- Cap the archive at 100 MiB.
- Never log the token or the redirect URL.
- A missing commit or access error gives **Execution error** (M1.4.F01).

Cross-module impact: M1 only (GitHub installation data shared with M5 org context).
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-012 — Build-secret injection and log masking
Serves: FR-M1-017, FR-M1-019, FR-M1-020, FR-M1-043, NFR-006, DEC-M1-015
Options: A) Pass build variables as `Env` on each `docker exec` (Build and Test only, not Slither). The worker masks exact secret values in the stream before it stores or sends anything. B) Put secrets in the container-create `Env`. C) Write them to a file in `/workspace`.
Trade-offs: A keeps secrets out of `docker inspect` of the container and out of the Slither stage. B leaves them in the container's metadata for its whole life. C leaves a file that repo code can read later anyway, with no benefit.
Recommendation: **A**.
- Mask each secret value of 4 characters or more, plus its base64 and URL-encoded forms, replacing it with `***`.
- Mask in a streaming way that handles a value split across two chunks (keep a tail buffer the length of the longest secret).
- **Never store the unmasked log.**
- Accepted limit: repo code can change a secret (reverse it, split it) to beat masking, the same limit as any CI. The repo already owns that secret.
- GitHub tokens never reach the container (IMP-S-011), so they are not in this list.

Cross-module impact: M4 (Slither logs pass through the same masker). M5 audit never stores values.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-013 — Log capture, ANSI handling, labels, cancel/timeout kill sequence and orphan sweeper
Serves: FR-M1-039, FR-M1-043, FR-M1-046, FR-M1-050, FR-M1-076, NFR-005, DEC-M1-014
Options: A) Docker labels plus a kill sequence and a scheduled sweeper job. B) Rely on `--rm` only. C) Track containers in the DB only.
Trade-offs: A survives worker crashes. B leaves Running records when the worker dies. C loses containers whose DB write failed.
Recommendation: **A**.
- **Labels:** `chainops.managed=true`, `chainops.install_id=<id>`, `chainops.run_id=<id>`, `chainops.deadline=<unix>`.
- **Kill sequence** (cancel or timeout):
  1. Record the reason.
  2. `POST /containers/{id}/kill` (SIGKILL, no grace, nothing to save).
  3. Remove the container with `force` and its volumes.
  4. Write Cancelled or Execution error once (FR-M1-045).
  5. Cleanup stage = Passed or Failed for the removal step only.
- **Sweeper:** a pg-boss cron job every 10 min plus once at worker start. It lists `chainops.managed=true` containers for this install. It removes any whose run is terminal or whose deadline + 5 min has passed, and marks such runs Execution error if still Running. The interval is a Neon compute-hour cost: the job needs one DB query, and the platform agent should include it in the polling budget.
- **Logs:** the exec stream is demultiplexed (stdout/stderr). ANSI escape sequences are **stripped before storage**. Lines are capped at 4 KiB. Size caps are in IMP-S-007.

Cross-module impact: pg-boss queue (M1-owned). Platform polling budget.
Scope: NOW (rule #3, #5)
Needs owner decision: No
Status: Proposed

### IMP-S-014 — Artifact extraction: timing, size and path safety
Serves: FR-M1-052, FR-M1-053, FR-M1-054, NFR-007, DEC-M1-013
Options: A) Right after compile (end of Build, before Test runs repo test code), the worker pulls `artifacts/` and `build-info` with `GET /containers/{id}/archive` [https://docs.docker.com/reference/api/engine/version/v1.57/operations/ContainerArchive.md, checked 2026-12-02]. It parses the tar in memory with strict rules and hashes what it stores. B) Extract at Cleanup. C) `docker cp` to a host folder.
Trade-offs: A stops test code from swapping deployable bytecode after compile, and the files are out before Cleanup. B lets Test-stage code alter artifacts. C writes untrusted paths to the host filesystem (symlink and traversal risk).
Recommendation: **A**.
- Tar entries accepted: regular files only. Reject symlinks, hard links and devices. No absolute paths and no `..`.
- Caps from IMP-S-007. Each JSON file is parsed with a size limit and schema-checked (IMP-S-040).
- The SHA-256 is computed by the worker over the **stored bytes** (the exact input is still DEC-M1-013).
- Files are written write-once under a content-addressed path.
- The artifacts folder path comes from a ChainOps helper that reads Hardhat's build-info output, not from loading `hardhat.config` in the worker.

Cross-module impact: M2 fingerprint recheck (FR-M2-024), M3 ABI decode, M4 review.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-015 — Hosted public instance: who can sign up and abuse limits
Serves: Deployment-Models ("Users: anyone signing up, isolated by organization"), NFR-001, NFR-004, FR-M5-023
Options: A) Open sign-up as written, with quotas. B) **Invite-only or allow-list sign-up on hosted** (setting `CHAINOPS_SIGNUP_MODE=open|invite|closed`), open on self-hosted. C) Open sign-up, but an org's runs stay disabled until the operator approves the org.
Trade-offs: A means any stranger runs arbitrary code on the owner's free VPS (mining, abuse traffic during Build, resource exhaustion), with email-quota exhaustion on top. B is safest and cheap, and it is a config difference, which Deployment-Models allows. C is a middle ground but adds an operator UI.
Recommendation: **B for the demo period. A later only with quotas.** Quotas in any mode:
- At most 1 concurrent run per host, 20 runs per org per day and 5 queued runs per project.
- Source archive capped (IMP-S-007).
- Kill switch `CHAINOPS_RUNS_ENABLED=false`. Operator can suspend an org.
- Sign-up rate limit per IP.

Cross-module impact: M5 sign-up flow, M1 run admission, config list.
Scope: NOW (rule #3; possible RCR on "anyone signing up")
Needs owner decision: Yes. It is a posture, cost and scope choice for the owner's VPS.
Status: Open

### B. Secrets and keys

### IMP-S-016 — Key hierarchy and who can decrypt where (DEC-M1-006)
Serves: FR-M1-020, FR-M1-062, FR-M1-065, FR-M1-071, BR-010, NFR-010, DEC-M1-006, §2 p2 (".env holds … wallet-key encryption key")
Options: A) One master key in `.env`, and every process derives every subkey. B) **Two root secrets in `.env`.** `CHAINOPS_WALLET_KEY` goes to the **worker only**. `CHAINOPS_DATA_KEY` goes to api + worker for RPC URLs, build secrets and GitHub App secrets. Purpose subkeys come from each root via HKDF-SHA256. C) Per-row data keys wrapped by a master key (full envelope encryption).
Trade-offs: A is simplest, but the api process could decrypt deployer keys. B matches the spec's "wallet-key encryption key", and an api bug can never decrypt a deployer key. It needs wallet generation to run as a worker job, not in the API request. C protects little more at this scale and adds a table and more code.
Recommendation: **B**. Each root is 32 random bytes, base64 in `.env` as `<CHAINOPS_WALLET_KEY>` / `<CHAINOPS_DATA_KEY>`.
- Subkeys: `HKDF-SHA256(root, salt=<install_id>, info="chainops/v1/<purpose>")`, with purposes `deployer-key`, `rpc-url`, `build-secret`, `github-app`.
- Compose passes `CHAINOPS_WALLET_KEY` to the worker service only.
- Environment creation enqueues an M1 job "generate wallet" (Local uses account #0, so no job is needed).
- Node supports `crypto.hkdfSync(digest, ikm, salt, info, keylen)` [https://nodejs.org/api/crypto.html, v26.14.0, checked 2026-12-02].

Cross-module impact: M2 (calls the signer in the worker only), M3 (watchers decrypt RPC in the worker), M5 (none). Config list.
Scope: NOW (rule #3, #6)
Needs owner decision: Yes. This is the security posture and also the operator's backup duty (two secrets).
Status: Proposed

### IMP-S-017 — Encryption algorithm, format, AAD, versioning and rotation
Serves: FR-M1-020, FR-M1-062, FR-M1-065, DEC-M1-006, Security-Architecture "master-key loss or rotation"
Options: A) **AES-256-GCM from Node `crypto`**: random 96-bit IV per encryption, 128-bit tag, AAD = `table|column|row_id|purpose`. The envelope is `v1.<kid>.<iv>.<ciphertext>.<tag>` in base64url. B) libsodium XChaCha20-Poly1305 (192-bit random nonce). C) AES-CBC + HMAC.
Trade-offs: A is built in, with no native dependency on arm64. Nonce reuse under one key breaks GCM, but with few encryptions per key, random 96-bit IVs are far from the safe bound (ASSUMPTION: NIST SP 800-38D limit of about 2^32 random-IV encryptions per key, not re-read today). B has an easier nonce story but adds a native or WASM dependency. C is old-style, and getting the order wrong is easy.
Recommendation: **A**, because it is built in and correct with AAD.
- Node facts: `setAAD()` must be called before `update()`. `final()` throws if the tag fails. From v26.0.0, GCM tags other than 128 bits without `authTagLength` are not allowed [https://nodejs.org/api/crypto.html, v26.14.0, checked 2026-12-02].
- AAD binding stops an attacker with DB write access from moving one row's ciphertext to another row or purpose.
- **Rotation:**
  - `.env` may hold `<CHAINOPS_DATA_KEY_PREVIOUS>` / `<CHAINOPS_WALLET_KEY_PREVIOUS>`.
  - `kid` selects the key.
  - A CLI command `chainops keys rotate` re-encrypts every row in one transaction per table, then the previous key is removed.
- **Backup:** `.env` is backed up **separately** from database backups. Neon holds ciphertext only.
- **Loss of a key:** deployer wallets become unusable (test ETH lost, acceptable). RPC URLs and GitHub App secrets must be re-entered or recreated. Document this in the operator guide.

Cross-module impact: Shared crypto helper in a platform package used by M1 (owner) and M5 (none). Defined once.
Scope: NOW (rule #3, #4, #6)
Needs owner decision: No. Proceeding unless the owner objects.
Status: Proposed

### IMP-S-018 — What is encrypted, and the plaintext rules
Serves: FR-M1-017, FR-M1-020, FR-M1-062, FR-M1-065, NFR-006, NFR-010
Options: A) Encrypt: deployer private keys, Sepolia RPC URLs (they often embed an API key), M3 alternative RPC URLs (FR-M3-024), secret build variables, GitHub App private key (PEM), webhook secret and client secret. Not encrypted: chain ID, wallet address, explorer URL, non-secret build variables. B) Encrypt whole rows.
Trade-offs: A is minimal and keeps columns usable for queries. B blocks queries and adds no value.
Recommendation: **A**, plus these rules:
- Decrypt only in the process that needs the value, at the moment it is needed. No caching of decrypted deployer keys. RPC URLs may be cached in worker memory for watcher polling.
- Secrets are never in API responses: the UI sees `•••• last4` at most for RPC and nothing for keys. They never appear in logs, error messages, audit details, job payloads or notifications.
- Job payloads carry IDs only.

Cross-module impact: M3 (RPC usage in watchers), M2 (RPC for broadcast), M5 (audit redaction, IMP-S-042).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-019 — Deployer key generation, plaintext lifetime, and the blockchain-library dependency
Serves: FR-M1-064, FR-M1-065, FR-M1-071, DEC-M1-006
Options: A) Generate with the chosen blockchain library's generator, backed by the platform CSPRNG (viem `generatePrivateKey` [https://viem.sh/docs/accounts/privateKey, viem 2.58.8 on npm, checked 2026-12-02], or ethers `Wallet.createRandom`, ethers 6.17.0). B) `crypto.randomBytes(32)` plus a range check against the secp256k1 order, then derive the address with the library.
Trade-offs: A has fewer lines to get wrong. viem's docs do not state the randomness source (ASSUMPTION: WebCrypto `getRandomValues`). B makes the randomness explicit but needs a manual range check.
Recommendation: **B for the randomness, the library for address and signing.** Keep the key as a `Uint8Array` and zero it after use (best effort; JS cannot guarantee it). Never turn it into a hex string except inside the signing call, if the library requires that. The blockchain library choice (viem vs ethers, OPEN) **is needed by security before Gate 1 ends**, because key generation, signing and constructor encoding all depend on it. Either is acceptable for security.
Cross-module impact: M2 (tx building and encoding), M3 (decode). Shared library choice (platform agent).
Scope: NOW (rule #3, #6)
Needs owner decision: Yes, but only indirectly: the owner must close the blockchain-library question.
Status: Proposed

### IMP-S-020 — Key replacement while deployments are in flight (DEC-M1-018)
Serves: FR-M1-068, FR-M1-082, DEC-M1-018, BR-019
Options: A) Refuse Replace key while any attempt for the environment is Pending or Unknown. Keep the old key encrypted as `retired`, never deleted, with a wallet generation number. B) Allow replacement and re-sign pending attempts with the new key. C) Delete the old key.
Trade-offs: A is the safe default from the Nov-19 design proposal. A retired key lets an Unknown attempt be reconciled or rebroadcast. B can create a second contract and breaks the no-blind-retry rule (BR-019). C strands reconciliation.
Recommendation: **A**. Replacement is audited as "Key replaced" with old and new addresses (no key material). Local Hardhat has no Replace key (DEC-M1-011).
Cross-module impact: M2 (attempt references wallet generation), M5 audit.
Scope: NOW (rule #1, #3)
Needs owner decision: Yes. The "Not available while pending" rule is still a proposal awaiting team confirmation (DEC-M1-018).
Status: Proposed

### C. Signing

### IMP-S-021 — Signer boundary: making "only the M2 deployment worker" real inside one codebase
Serves: FR-M1-070, FR-M1-071, FR-M2-028, FR-M2-029, BR-010, NFR-010, DEC-M1-005
Options: A) The signer is a provider registered **only in the worker's Nest module graph**, inside M1's module, and exported only to M2's deployment-job module. The api process does not load it and does not receive `CHAINOPS_WALLET_KEY`. Plus a runtime check that the call happens inside the M2 deployment job context (job name and attempt ID). B) A separate signer process or service. C) Code-review discipline only.
Trade-offs: A is enforced by process separation plus DI, with no new service. B is a stronger boundary but one more service to run, which is against "simplest". C is not enforceable.
Recommendation: **A**. Add a lint or architecture test (for example a dependency-cruiser rule) that fails if any module other than M2's deployment job imports the signer token. Run containers can never reach it, because it is an in-process function with no network endpoint.
Cross-module impact: M2 (the only caller). Contract C-xx signTransaction (contracts agent).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-022 — Checks inside the signer right before signing, refusal cases and audit
Serves: BR-006, BR-007, BR-022, FR-M2-006, FR-M2-022..026, FR-M1-070, NFR-007, NFR-020
Options: A) The signer takes `(environmentId, tx, deploymentAttemptId)`. It re-reads **persisted** state and refuses unless every check passes (defense in depth on top of M2's preflight). B) The signer trusts M2's preflight completely.
Trade-offs: A is a few more queries but stops the signer from being a general "transaction oracle" (Security-Architecture). B means one M2 bug equals arbitrary signing.
Recommendation: **A**. The signer refuses unless all of these hold:
1. The attempt exists, belongs to this environment, and is in the state "prepared for signing".
2. The project is not archived (BR-023).
3. The run approval persisted state is **Approved**. If its source is `system`, the environment network must be Local Hardhat (chain 31337). Sepolia needs source `human` (BR-022).
4. `tx.chainId` equals the environment chain ID. The network is Local or Sepolia only.
5. `tx.to` is empty (contract creation only).
6. `tx.data` starts with the stored creation bytecode, and that artifact file's SHA-256 matches the stored fingerprint, recomputed now.
7. `value` is 0 when the constructor is nonpayable.
8. The gas limit is at or below the cap (DEC-M2-007).
9. The nonce equals the attempt's allocated nonce.
10. The wallet generation is current.

On refusal: a typed error code and an audit event "signing refused" with the reason (no key data). On success: return the signed raw transaction and hash, **never the key**. Audit "transaction signed" (a proposed new event; §10.3 does not list it).
Cross-module impact: M2 (payload and error codes), M4 (approval record fields: state, source), M5 (audit events). Contracts agent should mirror this list.
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-023 — Persist the signed transaction before broadcast (tie to DEC-M2-003)
Serves: FR-M2-030, FR-M2-031, FR-M2-037..039, BR-019, NFR-014, DEC-M2-003
Options: A) In one DB transaction, store the signed raw tx, hash and nonce on the attempt and set the state to "signed". Only then broadcast. On crash, reconcile by hash or rebroadcast the **same** bytes. One in-flight attempt per wallet, serialized with a row lock on the wallet. B) Broadcast first, then store the hash. C) Allocate nonces concurrently.
Trade-offs: A can always find out what happened, and rebroadcasting identical bytes cannot create a second contract. B loses the identity of a crashed send. C creates nonce gaps and replacement confusion.
Recommendation: **A**. The final protocol is owned by M2/M1 under DEC-M2-003. Security's requirement is only: signed bytes persisted first, no re-signing of an Unknown attempt with a new nonce, and serialization per wallet.
Cross-module impact: M2 (owner), M1 (signer, wallet row lock).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### D. GitHub

### IMP-S-024 — Setup and the manifest flow: who may run it, and where the App secrets live
Serves: FR-M1-005, FR-M1-001, Deployment-Models (".env holds … GitHub App details"), DEC-M1-016
Options for protecting setup: A) The setup page needs a one-time `<CHAINOPS_SETUP_TOKEN>` from `.env` and turns itself off once an App exists. B) The first visitor wins.
Options for storage: C) Store the App ID, PEM, webhook secret and client secret **encrypted in the DB** (data key, `github-app` purpose). Values in `.env`, if present, override (hosted can pin them). D) Show the values once for the operator to paste into `.env`, then restart.
Trade-offs: B lets a stranger claim a freshly started public install. C needs no manual copy and works with the browser-driven flow, but differs from the S-REQ wording ".env holds GitHub App details". D matches the wording, but the PEM passes through the browser and copy-paste.
Facts: the manifest flow must finish within one hour. A `state` parameter ("an unguessable random string … to protect against cross-site request forgery") is supported. The conversion returns `id`, `pem` and `webhook_secret`, and the overview also mentions the client secret [https://docs.github.com/en/apps/sharing-github-apps/registering-a-github-app-from-a-manifest, checked 2026-12-02]. Whether the code is single-use is not documented (ASSUMPTION: treat it as single-use).
Recommendation: **A + C**. Bind `state` to the setup session and make it single-use, expiring after 1 hour. Log only the App ID.
Cross-module impact: M5 (setup page sits next to org Integrations), M1.
Scope: NOW (rule #3, #6)
Needs owner decision: Yes. C reads ".env holds GitHub App details" as "may hold", so a small RCR or interpretation note is needed.
Status: Proposed

### IMP-S-025 — Verifying the installation callback (spoofed `installation_id`)
Serves: FR-M1-003, FR-M1-001, NFR-001, Security-Architecture "cross-org callback refused"
Options: A) During installation, ask for user authorization (OAuth). Use the user access token to confirm the installation belongs to that GitHub user before linking it to the ChainOps org of the signed-in Owner/Admin. B) Trust the query parameter, guarded by a ChainOps `state` only.
Trade-offs: GitHub warns that "Bad actors can hit this URL with a spoofed `installation_id`" and advises generating a user access token and checking the installation is associated with that user [https://docs.github.com/en/apps/creating-github-apps/registering-a-github-app/about-the-setup-url, checked 2026-12-02]. B would let one org link another org's repositories.
Recommendation: **A**. Also refuse to link an installation that is already linked to another ChainOps org. Audit "GitHub connected" (FR-M1-077).
Cross-module impact: M5 org context. M1.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-026 — Webhook signature verification on the raw body
Serves: FR-M1-023, NFR-009, DEC-M1-016
Options: A) Nest `rawBody: true`. Compute HMAC-SHA256 over `req.rawBody` with the webhook secret. Compare `sha256=<hex>` with `crypto.timingSafeEqual` (check equal length first). This runs **before** any JSON is used. B) Re-serialize the parsed JSON.
Trade-offs: A is what GitHub specifies. B fails on byte differences and is unsafe.
Facts: `X-Hub-Signature-256` is HMAC-SHA256 of the payload body with a `sha256=` prefix, and GitHub says to use a constant-time comparison [https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries, checked 2026-12-02]. Nest: `NestFactory.create(..., { rawBody: true })`, `RawBodyRequest`, `req.rawBody` is a Buffer. The Express default body limit is 100 KB, raised per parser with `useBodyParser` [https://docs.nestjs.com/faq/raw-body, @nestjs/core 12.6.3 on npm, checked 2026-12-02].
Recommendation: **A**.
- Give the webhook route its own body limit (proposed 10 MiB; ASSUMPTION, spike against a large push).
- Reject with 401 and store no payload.
- Reply quickly: GitHub expects a 2XX within 30 seconds [GitHub best-practices page, GHES 3.18 version, checked 2026-12-02; ASSUMPTION it matches github.com]. Neon cold start fits inside that.

Cross-module impact: M1 only. Spike "raw-body webhook verification in NestJS" (master prompt §3.6).
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-027 — Delivery dedup, replay window and retention
Serves: FR-M1-024, FR-M1-026, FR-M1-027, FR-M1-028, NFR-008, NFR-009, DEC-M1-016
Options: A) Table `webhook_deliveries` with a unique `delivery_id` (`X-GitHub-Delivery`). After the signature check: insert the row, create the run and enqueue the job **in one DB transaction**. A unique conflict means a duplicate: answer 200 and do nothing. B) An in-memory set.
Trade-offs: A survives restarts and also feeds "Recent webhook events" (FR-M1-027). B forgets everything on restart.
Facts: a redelivery keeps the same `X-GitHub-Delivery` value, and the header is the documented replay guard [GitHub best-practices, GHES 3.18, checked 2026-12-02]. GitHub does not redeliver automatically, and manual redelivery covers the past 3 days [https://docs.github.com/en/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks, checked 2026-12-02]. GitHub signs no timestamp, so the dedup store **is** the replay window.
Recommendation: **A**, with 30-day retention (longer than the 3-day manual redelivery window). Invalid-signature deliveries are listed as "rejected" without payload, capped by an IP rate limit.
Cross-module impact: M1 (owner). Archive rule: a valid push to an archived project is stored and logged "Project archived" (BR-023).
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-028 — Installation token caching
Serves: FR-M1-004, FR-M1-034, FR-M1-008
Options: A) Checkout tokens: minted per run, scoped and revoked (IMP-S-011), never cached. API-use tokens (repository picker): cached **in worker or api memory only**, per installation, refreshed 5 min before expiry. B) Cache tokens in PostgreSQL.
Trade-offs: A means no token at rest and one mint per process start. B leaves plaintext tokens or extra encryption in the DB.
Recommendation: **A**. The App JWT for minting is signed with the PEM decrypted in memory. Tokens never go into logs, audit or job payloads.
Cross-module impact: none outside M1.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### E. Authentication (M5)

### IMP-S-029 — Session model (DEC-M5-004)
Serves: FR-M5-026, NFR-001, NFR-002, DEC-M5-004
Options: A) **Server-side sessions in PostgreSQL.** The cookie holds an opaque 32-byte random token. The DB stores its SHA-256 hash, user ID, created, last seen, idle expiry (7 days) and absolute expiry (30 days). B) JWT access token plus refresh token. C) A library-managed session store.
Trade-offs: A is instantly revocable (member removal, password change), simple and needs no Redis. It costs one indexed lookup per request (the request touches the DB anyway). B cannot be revoked before expiry without a denylist, which is a session table again. C is the same as A with more magic.
Recommendation: **A**. Write `last_seen` at most every 10 minutes to save Neon compute. Authorization never comes from the session: roles are read live on every request (IMP-S-037).
Cross-module impact: Every module's guard uses M5's current-user context. Shared table `sessions` (data agent).
Scope: NOW (rule #3, #6)
Needs owner decision: Yes. This is the auth model (DEC-M5-004 is "OPEN: product/engineering"), though the recommendation is routine.
Status: Proposed

### IMP-S-030 — Cookie flags and same-origin topology
Serves: DEC-M5-004, NFR-002
Options: A) The browser calls `/api/*` on the **same origin** as the web app (reverse proxy routes it to the api). The cookie is `__Host-chainops_session; HttpOnly; Secure; SameSite=Lax; Path=/`, with no Domain. CORS is off. B) Separate API subdomain with CORS and credentials.
Trade-offs: A means first-party cookies, no CORS setup and `__Host-` protection against subdomain overwrite (OWASP recommends `__Host-` together with SameSite). B needs CORS with credentials, which is easy to misconfigure.
Recommendation: **A**. For local dev over `http://localhost`, use the setting `COOKIE_SECURE=auto`: on non-HTTPS origins drop `Secure` and the `__Host-` prefix. ASSUMPTION: some browsers (Safari) reject `Secure` cookies on plain-http localhost; the spike checks Chrome, Firefox and Safari.
Cross-module impact: Platform (reverse proxy, Next.js rewrites, API client base URL).
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-S-031 — CSRF protection
Serves: NFR-002, DEC-M5-004
Options: A) Every state-changing request (non-GET) must pass a `Sec-Fetch-Site` check (`same-origin`), falling back to `Origin` equal to `PUBLIC_URL` (reject if both are missing or `Origin: null`). Plus SameSite=Lax and no state change on GET. B) Synchronizer token in addition to A. C) SameSite only.
Trade-offs: OWASP treats `Sec-Fetch-Site` as the primary signal **only with** an Origin-verification fallback. It calls SameSite defense-in-depth, not a replacement, and recommends token patterns for stateful apps [https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html, checked 2026-12-02]. A is simple and fits a same-origin JSON API. B is extra plumbing in every form and request. C is not enough.
Recommendation: **A now, B LATER** if a non-browser client or a cross-origin need appears. The GitHub webhook route is exempt (it has HMAC instead).
Cross-module impact: All modules' mutating endpoints (one global guard).
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-S-032 — Password hashing parameters and library
Serves: FR-M5-002, FR-M5-024, FR-M5-025, FR-M5-026, DEC-M5-004
Options: A) Argon2id m=19456 KiB (19 MiB), t=2, p=1. B) Argon2id m=47104 KiB, t=1, p=1. C) bcrypt.
Trade-offs: OWASP lists these as equal-strength minimum settings and recommends "Argon2id with a minimum configuration of 19 MiB of memory, an iteration count of 2, and 1 degree of parallelism" [https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html, checked 2026-12-02]. A uses less RAM per login on a small VPS. bcrypt has a 72-byte limit.
Library options: `@node-rs/argon2` 2.2.2 (prebuilt linux-arm64 and x64 packages) [npm, checked 2026-12-02]; `argon2` 0.45.2 (N-API); or built-in `crypto.argon2`, added in Node v24.7.0 as a release candidate (stability 1.2) [Node v24.8.0 crypto docs JSON, checked 2026-12-02].
Recommendation: **A with `@node-rs/argon2`**, because it has arm64 prebuilds and a stable API. Move to `node:crypto` once it is marked stable. Also:
- Maximum password length 128 characters, to avoid hashing-cost abuse.
- Keep the spec rule (≥ 8 characters, a number and a symbol).
- Re-hash on login if the parameters have changed (the encoded hash records them).
- Pepper: not now (LATER, optional).

Cross-module impact: none outside M5.
Scope: NOW (rule #3, #6)
Needs owner decision: No
Status: Proposed

### IMP-S-033 — Login rate limiting and lockout without Redis
Serves: FR-M5-026, NFR-002, DEC-M5-004
Options: A) Per-IP request throttling with `@nestjs/throttler`, whose built-in storage is in memory (fine for one api instance) [https://docs.nestjs.com/security/rate-limiting, @nestjs/throttler 6.8.0, checked 2026-12-02]. Plus **per-account failure counters in PostgreSQL** (`failed_count`, `locked_until`) with an increasing delay: after 5 failures 1 minute, doubling to a maximum of 15 minutes. No permanent lock. B) Permanent lockout after N failures. C) CAPTCHA.
Trade-offs: A survives restarts for account counters and writes to the DB only on failure, so Neon cost is low. B lets anyone lock out a known email (denial of service). C needs a third-party service.
Recommendation: **A**. Login throttle: 10 attempts per minute per IP. The error is always "Wrong email or password". Configure trust-proxy so the throttler sees the client IP, not the reverse proxy (the Nest docs warn about this). Apply the same pattern to sign-up, reset requests and invitation acceptance.
Cross-module impact: Platform reverse proxy config.
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-034 — Password-reset tokens
Serves: FR-M5-004, FR-M5-028, FR-M5-029, FR-M5-030
Options: A) A 32-byte random token in the link. The DB stores its SHA-256, user, expiry (30 min) and `used_at`. Single use. A new request invalidates older tokens. Success revokes **all sessions**. B) A signed stateless token.
Trade-offs: A is simple and truly single-use (FR-M5-030). B cannot be single-use without storing state.
Recommendation: **A**.
- Same response whether or not the email exists.
- Per-email and per-IP limits.
- The link uses the configured `PUBLIC_URL`, never the request Host header (host-header injection).
- The token never goes into logs.
- The 30-minute expiry is PROPOSED (the spec only says "time-limited").

Cross-module impact: M5 only. Email transport (IMP-S-035).
Scope: NOW (rule #3)
Needs owner decision: No
Status: Proposed

### IMP-S-035 — Email transport on free resources (DEC-M5-005)
Serves: FR-M5-004, FR-M5-028, FR-M5-075, DEC-M5-005, DEC-M5-006
Options: A) One `EmailSender` interface with two transports. `console` (dev: writes the link to the api log) and `smtp` (any SMTP provider through env vars). Hosted uses a free SMTP provider. B) A provider SDK hard-wired in.
Free provider facts:
- Resend free: 3,000 emails per month, **100 per day**, SMTP relay [https://resend.com/pricing.md, checked 2026-12-02].
- Brevo free: **300 per day**, SMTP relay; SMTP activation needs a support request [https://www.brevo.com/free-smtp-server, checked 2026-12-02].
Trade-offs: A suits self-hosters (any SMTP) and keeps provider choice in config. The daily caps bound how many resets, invites and sign-ups the hosted instance can serve, which supports IMP-S-015's caution.
Recommendation: **A**. Hosted provider: the owner picks Resend or Brevo. Either needs the domain's SPF/DKIM set (ASSUMPTION: needed in practice for delivery). Mail sending runs as a pg-boss job with retries. Templates are plain text plus escaped HTML.
Cross-module impact: M5 notifications LATER (FR-M5-075) reuse the same interface.
Scope: NOW (rule #3, #5 since reset is required now)
Needs owner decision: Yes. It needs an account on the owner's domain and choosing a provider.
Status: Open

### IMP-S-036 — Session revocation, email verification and invitation acceptance
Serves: FR-M5-013, FR-M5-057, FR-M5-093, BR-024, DEC-M5-006
Options: A) Rules:
- Password change and reset revoke other sessions.
- Removal from an org takes effect at once, because roles are read live; sessions stay valid for the user's other orgs.
- Org deletion removes memberships.
- Invitation acceptance needs the token from the email link **and** a signed-in account whose email matches.
- Email verification required on hosted (setting), optional on self-hosted.
B) No verification, and accept by matching email only.
Trade-offs: The spec defines no account verification ("No account verification … specified"). Without it, someone can register another person's email address. A invite-token check blocks invite hijacking even without verification. Verification costs one email per sign-up against the daily cap.
Recommendation: **A**. Hosted email verification is a config option (possible RCR, since S-REQ has no verification). Invitation tokens: hashed, single-use, expiry 7 days (DEC-M5-006 still decides lifetime).
Cross-module impact: M5 only (sessions shared table).
Scope: NOW (rule #3)
Needs owner decision: Yes. Email verification is new behaviour (RCR candidate).
Status: Proposed

### F. Authorization

### IMP-S-037 — One permission service and guard for API and workers, default-deny
Serves: NFR-002, FR-M1-031, BR-001, BR-020, FR-M2-001, FR-M2-022, FR-M5-084, DEC-M5-009
Options: A) M5 provides `can(actor, action, resource)`. A global Nest guard **denies any route without a `@Requires(action)` decorator**; a test enumerates routes. Workers call `can()` again at execution time for user-initiated jobs (deploy, manual run, cancel), using the actor ID in the payload. Archived projects are blocked inside `can()` for every write action. B) Per-module checks.
Trade-offs: A is one source of truth and catches missing checks. B means five slightly different rule sets.
Recommendation: **A**. The run-approver-list exception and the self-approval rule are evaluated inside `can()` (M4 provides the data). Roles are never cached in the session or JWT.
Cross-module impact: All modules (contract owned by M5, contracts agent).
Scope: NOW (rule #1, #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-S-038 — Project scoping on every query
Serves: NFR-001, Security-Architecture "cross-tenant ID traversal", FR-M5-019
Options: A) Each module's repository functions take a resolved `ProjectScope { orgId, projectId }` and include it in every `WHERE`. Linked resources are checked to belong to the same project (artifact → run → project, environment → project). Not-found and forbidden both return 404 for cross-tenant IDs. B) PostgreSQL row-level security (RLS) now. C) Controller-level checks only.
Trade-offs: A is explicit, testable and works with any ORM. B is a strong backstop, but session variables plus pooled Neon connections add complexity. C is easy to forget in workers.
Recommendation: **A now. B LATER**, triggered by a cross-tenant bug found in review or by the hosted instance opening to public sign-up. Every module adds an "ID swap" test per endpoint (Security-Architecture verification).
Cross-module impact: All modules (convention).
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-S-039 — Org Owner/Admin "Yes*" scope (DEC-M5-001)
Serves: DEC-M5-001, DEC-M1-010, FR-M4-016, Permissions-and-RBAC "*UNRESOLVED"
Options: A) Literal matrix: Owner/Admin may change settings, environments, wallets and release policy and view everything in **every** org project without a project role. B) Strict: Owner/Admin have no project rights beyond the explicit "Yes" rows (create project, invite members and set roles, archive/restore, view audit) unless they also hold a project role. C) **Safe default:** Owner/Admin get **read-only** access to all org projects plus the explicit rows. Writes to settings, environments, wallets or policy need the PM role. Because they can give themselves PM (the "set project roles" row), that step is explicit and audited.
Trade-offs: A matches the table but contradicts the prose "org roles do not grant PM rights", and widens access to deployer wallets and policy. B is safest but blocks oversight views. C keeps oversight while making every write an attributable PM action. "Require human approval" stays PM-only in all options (decided 30 Nov).
Recommendation: **C**.
Cross-module impact: M1 (environments, wallets), M4 (policy), M5 (permission catalogue).
Scope: NOW (rule #1, #3)
Needs owner decision: Yes. This is an open product decision (DEC-M5-001).
Status: Open

### G. Audit integrity

### IMP-S-040 — Append-only audit enforcement
Serves: FR-M5-018, FR-M5-079, FR-M5-080, NFR-018, DEC-M5-011
Options: A) Two DB roles. The **migrator** owns the tables. The **app** role gets `INSERT, SELECT` only on `audit_events` (no UPDATE, DELETE or TRUNCATE). A trigger that raises an error on UPDATE/DELETE is a second guard. B) A plus a hash chain (each row stores the SHA-256 of the previous row). C) App discipline only.
Trade-offs: A blocks a compromised or buggy app connection from editing history. Neon supports limited roles made with SQL (`GRANT … ON ALL TABLES IN SCHEMA …`) [https://neon.com/docs/manage/database-access, checked 2026-12-02]. It needs the platform-wide two-role convention, which also suits pg-boss's schema. B detects even migrator-level edits but complicates concurrent inserts. C is not enforceable.
Recommendation: **A now. B LATER** (trigger: a need for tamper evidence in the release report). Org deletion (FR-M5-092) versus audit retention is still open (DEC-M5-003/011). Until it is decided, org deletion **keeps** audit rows, with personal fields pseudonymized by a migrator-run procedure.
Cross-module impact: Platform DB conventions (two roles, migrations run as migrator). M5 owner.
Scope: NOW (rule #3, #4, #6)
Needs owner decision: No for A. Org-deletion retention goes to the lead as a question.
Status: Proposed

### IMP-S-041 — What is never logged, and redaction
Serves: NFR-006, NFR-010, FR-M1-043, DEC-M5-011
Options: A) A deny-list plus a structural rule. Never in app logs, audit details, notifications or errors: passwords, password hashes, session and reset/invite tokens, cookies, `Authorization` headers, private keys, RPC URLs (log only the host), build-secret values, GitHub tokens/PEM/webhook secret/client secret, master keys, `DATABASE_URL`. Logger redaction paths configured centrally. The audit `details` field accepts only a typed per-event schema (no free-form request bodies). B) Free-form logging plus a review.
Trade-offs: A is mechanical and testable (a test greps logs from an e2e run for seeded fake secrets). B is error-prone.
Recommendation: **A**. Request-body logging is off by default.
Cross-module impact: All modules (logging convention, platform agent).
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed

### H. Untrusted input

### IMP-S-042 — ABIs, artifacts and constructor arguments
Serves: FR-M1-052, FR-M2-010, FR-M2-011, FR-M2-012, FR-M3 decoding, BR-015
Options: A) Validate artifact JSON with a schema (zod or equivalent):
- ABI entries are known types only. Names match `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`.
- At most 500 ABI entries and nesting depth 8.
- Bytecode is hex only, with a size cap. Initcode over the EVM limit is refused at deploy (ASSUMPTION: EIP-3860's 49,152 bytes; not checked today).
Constructor values are encoded **only** by the blockchain library's ABI encoder after strict per-type validation (address checksum, int range, bytes length, array length ≤ 256). B) Trust compiler output.
Trade-offs: A stops crafted ABIs from breaking forms, decoders or the UI. B: the "compiler output" comes from an untrusted container.
Recommendation: **A**. Contract and function names are shown as text only.
Cross-module impact: M1 (parse at extraction), M2 (constructor form), M3 (decode), M4 (review).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-043 — Repository files and Slither output
Serves: FR-M1-010, FR-M4-001..005, FR-M1-042, NFR-020
Options: A) The worker and api **never `require`/`import`/evaluate** any repository file (no reading `hardhat.config`). Repo code runs only inside the run container. Slither runs `--json` to a file. The worker pulls the file (≤ 20 MiB), checks it against a schema, and treats every string as text. File paths are normalized to repo-relative and never used to open files on the worker. A missing, invalid or oversized output means **scan failure → Execution error**, never "0 findings". B) Parse Slither's text output.
Trade-offs: A is a strict boundary. B is fragile and ambiguous.
Recommendation: **A**. Residual risk: repo code from earlier stages can change the build-info or Slither's inputs in the same container (IMP-S-008). Accepted: the evidence describes what the repository's own toolchain produced, and the platform stays protected.
Cross-module impact: M4 (normalization owner), M1 (transport).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### IMP-S-044 — CSV export, Markdown/HTML, logs and link rendering, security headers
Serves: FR-M3-038, FR-M5-087, FR-M1-043, DEC-M3-013, DEC-M5-010
Options: A) Shared rules:
- **CSV:** quote every field and double embedded quotes. Prefix a `'` to cells that start with `=`, `+`, `-`, `@`, tab, CR, LF or their full-width forms [https://community.owasp.org/attacks/CSV_Injection, checked 2026-12-02; OWASP notes Excel can still misbehave after re-saving].
- **UI:** React escaping only. `dangerouslySetInnerHTML` is banned by a lint rule. Any Markdown (for example Slither descriptions) goes through a renderer with raw HTML disabled.
- **Logs:** ANSI already stripped (IMP-S-013), shown as `<pre>` text.
- **Links:** only `https:` (and `http:` for local explorers) from validated URLs. No `javascript:`. Explorer URLs are validated on save.
- **Headers on hosted:** CSP without `unsafe-eval`, `frame-ancestors 'none'`, HSTS, `nosniff`.
B) Escape per screen.
Trade-offs: A is one shared helper and one lint rule. B means many chances to miss one.
Recommendation: **A**. One shared `toCsvCell()` helper serves M3 events and the M5 report (if CSV).
Cross-module impact: M3, M5 exports. All UI.
Scope: NOW (rule #3, #4)
Needs owner decision: No
Status: Proposed

### IMP-S-045 — SSRF through user-supplied RPC URLs
Serves: FR-M1-059, FR-M1-062, FR-M1-063, FR-M3-013, FR-M3-024, FR-M2-030
Options: A) Sepolia and alternative RPC URLs must be `https:`. Resolve DNS and **refuse private, loopback, link-local, CGNAT, metadata and ULA addresses** at every connection, not only at save (DNS rebinding). Also: no redirects, 10 s timeout, 1 MiB response cap, and `eth_chainId` must equal 11155111 on save and before every broadcast. Local's URL is fixed to `http://hardhat-node:8545` and not editable. A self-hosted setting `CHAINOPS_ALLOW_PRIVATE_RPC=true` allows a LAN node (off on hosted). B) Format validation only.
Trade-offs: A closes SSRF into the VPS and Oracle metadata from api and worker. B lets "Test connection" probe internal services.
Recommendation: **A**, implemented once as a shared "safe RPC transport" used by M1 (Test connection), M2 (broadcast) and M3 (watchers).
Cross-module impact: M1, M2, M3 (shared helper, platform package).
Scope: NOW (rule #1, #3)
Needs owner decision: No
Status: Proposed

### I. Supply chain

### IMP-S-046 — ChainOps's own dependency supply chain
Serves: NFR-011, master prompt §3.1 Delivery
Options: A) Lockfile committed and frozen installs in CI and images. Dependabot for npm, Docker, GitHub Actions and the runner's pip requirements, with grouping and cooldown (default 3 days for version updates) [https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference, checked 2026-12-02]. `npm audit --audit-level=critical` blocks CI. Third-party Actions pinned by commit SHA. Base images pinned by digest. GitHub secret scanning with push protection turned on (ASSUMPTION: free for public repos). B) Renovate instead of Dependabot. C) Manual updates.
Trade-offs: A is free, built in and low effort. B is more flexible but needs another app. C drifts.
Recommendation: **A**.
Cross-module impact: Platform CI (platform agent).
Scope: NOW (rule #4)
Needs owner decision: No
Status: Proposed

---

## Draft top-risk list (≤ 20)

| # | Risk | Mitigation (items) | Accepted residual |
|---|---|---|---|
| R1 | Repo code escapes the run container to the hosted VPS | Rootless runner daemon, socket proxy, hardened spec, gVisor if the spike passes (S-005, S-006) | A kernel or runtime zero-day still escapes as the unprivileged runner user |
| R2 | Worker or proxy used to create a privileged container | Spec built in one tested function. Rootless daemon means "privileged" stays inside the user namespace (S-004–S-006) | The socket proxy cannot filter request bodies. A worker compromise is total compromise anyway |
| R3 | Run code reaches api, Postgres, hardhat-node (public account #0 key) or Oracle metadata | No Compose network, firewall drops, IMDS v1 off (S-010) | Misconfigured host firewall. The spike must test from inside a run |
| R4 | Abuse of the hosted VPS (mining, attack traffic during Build) | Invite-only sign-up, quotas, CPU and time limits, kill switch (S-015, S-007, S-009) | Up to 10 min of open egress per Build |
| R5 | Build secrets exfiltrated or leaked in logs | Per-exec env, none in Slither, streaming masker, no network after Build (S-012, S-009) | Repo code can transform a secret to beat masking; the secret belongs to that project |
| R6 | GitHub token leaked to the container or logs | Worker-side tarball, scoped to one repo and read-only, revoked after use (S-011, S-028) | Token valid for up to the checkout duration inside the worker |
| R7 | Deployer key leaked | Wallet key only in the worker, GCM + AAD, decrypt per sign, never returned or logged (S-016–S-019, S-021) | Host-level memory read or worker RCE exposes keys (test ETH only) |
| R8 | Signer used as a general signing oracle or to sign an unapproved deployment | Persisted-approval/source/chain/fingerprint/creation-only checks (S-022) | A bug in both M2 preflight and the signer checks together |
| R9 | Duplicate contract after a crash between sign and broadcast | Signed bytes persisted first, one in flight per wallet, reconcile by hash (S-023) | Slow deployments while a wallet is busy |
| R10 | Master or wallet key lost, so encrypted data is unrecoverable | Separate `.env` backup, documented recovery (S-017) | Test-ETH wallets lost; RPC/App re-entry |
| R11 | Forged or replayed webhook starts runs | Raw-body HMAC with constant-time compare, unique delivery ID in the same transaction as the run (S-026, S-027) | Replay after 30-day retention (GitHub only redelivers within 3 days) |
| R12 | Another org's GitHub installation linked by a spoofed callback | OAuth user verification, already-linked check (S-025) | none significant |
| R13 | Fresh public install hijacked at setup | Setup token from `.env`, one-time `state` (S-024) | Operator leaks `.env` |
| R14 | Account takeover by password guessing or reset abuse | argon2id, throttling, back-off, hashed single-use reset tokens, session revocation (S-032–S-034) | No MFA (LATER). Sign-up reveals that an email exists (spec AC) |
| R15 | CSRF or session theft | Same origin, `__Host-` HttpOnly Secure Lax cookie, Fetch-Metadata/Origin check, CSP (S-030, S-031, S-044) | Local http dev runs without `Secure` |
| R16 | Cross-tenant data access by ID swap | Scoped repositories, default-deny guard, ID-swap tests, RLS later (S-037, S-038) | A missed scope in a new query until review or tests catch it |
| R17 | Audit history edited or deleted | App role without UPDATE/DELETE, trigger (S-040) | Migrator-level DB access can still edit (hash chain LATER) |
| R18 | SSRF via RPC URL into the VPS or metadata | https only, IP-range block per connection, chain-ID check (S-045) | Self-hosters who turn on private RPC |
| R19 | Malicious artifacts, ABIs, Slither output or CSV harm users or the worker | Tar and JSON limits, schemas, no eval of repo files, CSV prefixing, no raw HTML (S-014, S-042–S-044) | Excel edge cases after re-saving a file |
| R20 | Compromised npm/pip/Docker dependency in ChainOps itself | Lockfiles, pinned digests and SHAs, Dependabot cooldown, audit gate (S-046) | Zero-day in a pinned dependency |

---

## Questions for the lead

1. **S-CTX / S-DEC2 not read.** This session has no Projects tool. Please check that nothing in them conflicts with IMP-S-015 (hosted sign-up), IMP-S-024 (App secrets in DB) or IMP-S-016 (two root keys).
2. **RCR candidates:** (a) FR-M1-014 default Node "20 LTS" (end of life; Hardhat 3 needs ≥ 22.13). (b) Deployment-Models ".env holds GitHub App details" versus storing them encrypted in the DB. (c) Hosted email verification (not in S-REQ). (d) Hosted "anyone signing up" versus invite-only. Should these go to Gate 1 as RCRs or as interpretations?
3. **FR-M1-037 wording.** I kept one container per run (exec per stage). If the owner prefers a container per stage sharing a volume (cleaner isolation), FR-M1-037 "inside that run container" needs an interpretation note.
4. **DB two-role convention** (migrator vs app) is needed for IMP-S-040. Please make sure the platform/data agent adopts it, including pg-boss schema ownership.
5. **Org deletion vs audit retention** (FR-M5-092 "removes its projects, members…" vs immutable audit, DEC-M5-003/011). Who decides, and is pseudonymizing acceptable?
6. **The blockchain library (viem/ethers) must be closed at Gate 1.** Key generation, signing and constructor encoding depend on it (IMP-S-019).
7. **The VPS architecture and kernel** (`uname -m`, cgroup version, kernel ≥ 5.6 for gVisor) decide IMP-S-002/005. Please add them to the Gate 1 facts to collect.
8. **New audit events** proposed here ("signing refused", "transaction signed", "Key replaced" with addresses). These need to go into the contracts agent's event catalogue.
