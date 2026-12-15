# ChainOps — Security Decisions

Version: Phase 3 draft, 3 Dec 2026 (writer P3-SECURITY). For Gate 2.
Read with: ADR-015…021 (security), ADR-006, 008, 012, 017, 022, 024, 025, and `05-Security/Risk-List.md`.

## How to read this file

- One page per topic. Each page has the same six parts: **What is protected · Threats · Decision and key settings · What remains risky (accepted) · Verification / spike · Sources**.
- These pages **summarise** the ADRs. They do not add new rules. If a page and an ADR seem to differ, **the ADR wins**, and the difference belongs under "Conflicts for the lead" at the end.
- Labels: **DECIDED** (owner, Gate 1, 3 Dec 2026, or an accepted ADR) · **PROPOSED** (a default waiting for Gate 2) · **ASSUMPTION** (believed true, checked by a spike or test; we say what changes if wrong) · **OPEN** (a known unanswered question).
- Exact hardening values (limits, sizes, firewall rules) are **starting values**. The week-1 spikes confirm them (master prompt §2.2).
- Still OPEN for everything below: **F-1/F-2** — the VPS CPU architecture (`uname -m`), kernel, cgroup version and shape are not known. The design must work on amd64 **and** arm64. **F-6** — the hosted domain (`<HOSTED_DOMAIN>`). **OQ-18** — the hosted email provider.
- No secrets appear here. Values like `<CHAINOPS_DATA_KEY>` are placeholders.

### Words used on many pages

- **Untrusted code**: any code from a user's repository (install scripts, Hardhat config, tests, plugins). It runs only inside a run container.
- **Run container**: the fresh Docker container in which one pipeline run executes.
- **Worker**: the ChainOps background process (pg-boss jobs). Trusted code. A second entry point of `apps/api`.
- **Platform services**: `web`, `api`, `worker`, `postgres`, `hardhat-node`, `caddy` — the Compose stack.
- **Docker daemon / Docker socket**: the service that creates containers, and the file used to talk to it. Whoever controls it can usually become root on that machine.
- **Rootless Docker**: a Docker daemon that runs as an ordinary Linux user. "Root" inside it is only that unprivileged user on the host.
- **Socket proxy**: a small service in front of the Docker API that lets through only chosen API sections.
- **Cloud metadata**: Oracle's instance metadata service at `169.254.169.254` and `fd00:c1::a9fe:a9fe`. It can hand out instance details and credentials.
- **Egress**: outgoing network traffic.

---

## 1. Run sandbox

**What is protected.** The hosted VPS and everything on it: platform services, the database, `.env` (root keys), other runs' files, cloud metadata. Also each project's build secrets and the integrity of the artifacts it later deploys.

**Threats.**
- Repository code tries to escape the container to the host.
- It tries to reach the Docker socket, the database, `hardhat-node` (account #0's key is public), or cloud metadata.
- It exhausts CPU, memory, processes or disk (fork bomb, disk fill).
- It leaves a background process that outlives its stage (for example, one that swaps the compiled bytecode before extraction).
- It reads build secrets or the GitHub token and sends them out.

**Decision and key settings.** DECIDED — [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md); [Gate1 OQ-11…14].
- **Images.** One runner image per Node major: `chainops-runner:<release>-node22|node24|node26`. **Default Node 24.** Base `node:<major>-bookworm-slim` pinned by digest, built for amd64 and arm64. Slither `0.11.6` installed with `pip --require-hashes`. User `runner` (UID 10001); tools owned by root. Rebuilt monthly or on an advisory. Every run records image digest, Node, the repo's own Hardhat, Slither and solc versions (rules 1.1–1.8).
- **Compilers.** solc caches pre-warmed in the image (latest patch of each 0.8.x from 0.8.20). Other versions download **only during Build**. Slither uses `--hardhat-ignore-compile` and reads `build-info`. `solc-select` is present only as Slither's hash-pinned transitive dependency: it never downloads, installs or selects a compiler, and its executable is not on `PATH` (rules 2.1–2.4). Each stage gets a fresh copy of the pristine compiler cache on `/workspace`, checked against the image's SHA-256 manifest before the stage runs; a mismatch → **Execution error** (rule 2.5).
- **One container per run.** PID 1 is a `sh` loop that waits on `sleep`, as `runner`. Each stage is one `exec` as `runner`. Between stages the worker runs `kill -KILL -1` as `runner` to remove left-over processes (rules 4.1–4.2).
- **Hardening.** `User=runner`, `CapDrop=ALL`, `no-new-privileges`, default seccomp, `Privileged=false`, no devices, **no host bind mounts, no Docker socket**, no host PID/IPC/network namespace, no restart policy, no secrets in container `Env`. **Read-only root filesystem** with tmpfs `/tmp` and `$HOME` (`noexec,nosuid,nodev`) and a per-run `/workspace` volume; no writable-root fallback (rule 5.4, decided on SP-05a). Labels `chainops.managed`, `install_id`, `run_id`, `deadline`. The create request is built by **one M1 function** with no user-controlled fields, and a snapshot test fails if a forbidden field appears (rules 3.7, 5.1–5.5).
- **Limits** (starting values; recheck after F-2):

  | | Local | Hosted |
  |---|---|---|
  | CPU / memory (no swap) | 2 / 4 GB | 1 / 3 GB |
  | Processes / workspace disk | 512 / 3 GB | 256 / 2 GB |
  | Stage time (Checkout/Build/Test/Slither) | 2/9/9/9 min (rule 6.0) | same |
  | Whole run | 30 min | 20 min |
  | Logs | 5 MB/stage, 20 MB/run | same |
  | Artifacts | 50 MB/run | same |
  | Concurrent runs | 2 | 1 |

  Over any limit → **Execution error**. No automatic retry once Running (rules 6, 6.1).
- **Build secrets.** Passed as `Env` on each exec, **Build and Test only**. Masked in the log stream (value, base64 and URL-encoded forms, ≥ 4 characters). The unmasked log is never stored (rules 9.1–9.3).
- **Artifacts are pulled at the end of Build**, before any Test code runs. The tar is parsed in memory: regular files only, no `..`, no absolute paths, size caps. SHA-256 is taken over the stored bytes (rules 11.1–11.4).
- **Cancel / timeout.** Record reason → SIGKILL → remove container and volumes → write outcome once. A sweeper (every 10 min and at worker start) removes managed containers whose run is finished or past deadline + 5 min (rule 10).
- **Logs.** Demultiplexed, ANSI stripped, lines capped at 4 KB (rule 10.1).
- OPEN: the per-run disk-cap mechanism (rule 6.3) depends on the rootless-VPS spike.

**What remains risky (accepted).**
- A kernel or container-runtime zero-day still escapes — but only as the unprivileged user `chainops-runner`.
- Repository code can transform a secret (for example reverse it) to beat masking. Same as any CI.
- Code from Build/Test can change files a later stage reads (build-info, Slither inputs). The evidence then describes what the repository's own toolchain produced; the platform stays safe (ADR-021 rule 4.4).
- No `.git` folder and no submodules in runs (documented limit).
- Repository code can write to its own `/workspace` copy of the compiler cache. The manifest check before each stage catches a changed copy (rule 2.5). Whether a hostile Hardhat config can still affect a stage is verified by SP-09.

**Verification / spike.** SP-01 (sandbox network policy), SP-02 (rootless Docker + socket proxy on the VPS), SP-05a (offline Hardhat + Slither with a read-only root on amd64; done), SP-05b (arm64), SP-09 (hostile Hardhat config against the compiler cache). Tests: container-spec snapshot; malicious fixture (socket, metadata, hardhat-node, fork bomb, disk fill, surviving background process, secret echo) → all denied or Execution error; tar fixture with symlink/`..` rejected.

**Sources.** ADR-015 rules 1–11; FR-M1-013/014, FR-M1-017…020, FR-M1-032…047, FR-M1-050, FR-M1-052…054, FR-M1-076; NFR-003…006, NFR-011; DEC-M1-002, DEC-M1-003, DEC-M1-004, DEC-M1-013…015; IMP-S-001…003, S-006…008, S-012…014.

---

## 2. Docker control (laptop vs hosted VPS)

**What is protected.** Root on the host. Whoever can talk to a Docker daemon can usually start a privileged container and become root.

**Threats.**
- Untrusted code reaches a Docker socket.
- A bug in the worker (or a compromised worker) asks the daemon for a privileged container or a host mount.
- A container escape lands as root on the host.

**Decision and key settings.** DECIDED — [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rule 3; [Gate1 OQ-11].

| | Hosted VPS | Laptop (local / self-host dev) |
|---|---|---|
| Daemon for runs | **Separate rootless daemon** owned by user `chainops-runner` | Docker Desktop or Docker Engine as installed (the same daemon as the platform) |
| Daemon for platform | Normal (rootful) daemon | Same daemon |
| How the worker reaches it | Only through `tecnativa/docker-socket-proxy` with `CONTAINERS=1 POST=1 EXEC=1 NETWORKS=1 VOLUMES=1 ALLOW_START=1 ALLOW_STOP=1 ALLOW_RESTARTS=1`; everything else `0` (no BUILD, image writes, SECRETS, SWARM, SYSTEM, PLUGINS) | Same proxy, same container spec |
| Image pulls | Operator script, not the worker | Same |
| Limits enforced | Needs **cgroup v2 + systemd** (otherwise rootless ignores `--cpus/--memory/--pids-limit`) | Docker Desktop / Engine defaults |
| Promise to users | Escape lands as an unprivileged user that cannot read `.env` or the platform socket | **None.** Docs say: "a laptop install must not run repositories you do not trust." |

- `.env` and platform volumes are owned by root, mode 600. `chainops-runner` cannot read them (rule 3.4).
- The runner daemon's data directory sits on its own filesystem or quota (rule 3.4, 6.3).
- **gVisor is not adopted.** Only through a new ADR. Trigger: a container-escape advisory for the VPS kernel, or a spike showing ≤ 2× slowdown (rule 3.6).
- The socket proxy does **not** filter request bodies. So the one-function container spec + snapshot test (rule 3.7) is the real control against a privileged create.

**What remains risky (accepted).**
- Worker compromise = total compromise (it holds the wallet key anyway).
- On laptops there is no host isolation. A run shares the daemon with the platform.
- If F-1/F-2 show cgroup v1 and the operator cannot switch it, limits are not enforced under rootless. Then hosted runs must wait (ASSUMPTION: the VPS image can be switched to cgroup v2).
- ASSUMPTION: a socket-proxy image exists for arm64 (checked in SP-02).

**Verification / spike.** SP-02: on F-1's architecture — cgroup v2 present; limits enforced under rootless; proxy in front of the rootless socket; denied API sections return 403; `.env` unreadable by `chainops-runner`; disk-cap mechanism works. Test: container-spec snapshot test.

**Sources.** ADR-015 rules 3.1–3.7; ADR-012 security notes; NFR-004, NFR-005; IMP-S-004, IMP-S-005.

---

## 3. Network policy

**What is protected.** Platform services, the host, the private network and cloud metadata — from code running in a run container. Also the outside world, from a VPS used to attack it.

**Threats.**
- Test code calls `api`, `postgres`, `worker:3002` or `hardhat-node:8545` (sends transactions as the shared Local deployer).
- Code reads cloud metadata (`169.254.169.254`) to get instance credentials.
- Code sends build secrets out during Test or Slither.
- The VPS is used for scanning, spam or attacks.

**Decision and key settings.** DECIDED — [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rule 7; [Gate1 OQ-12].

| Stage | Container network |
|---|---|
| Checkout | None (the worker pushes the source in) |
| Build (install + compile) | Dedicated **egress-only bridge** on the runner daemon |
| Test, Slither, Cleanup | **None** — worker runs `docker network disconnect` before Test |

- Run containers **never** join the Compose network.
- **Always blocked** from runs: api, web, worker, postgres, **hardhat-node**, host addresses, loopback, RFC 1918, CGNAT `100.64.0.0/10`, link-local `169.254.0.0/16` (incl. `169.254.169.254`), IPv6 ULA and link-local (incl. `fd00:c1::a9fe:a9fe`).
- **Enforcement on the VPS:** host firewall rules for the runner user (`OUTPUT -m owner --uid-owner chainops-runner`, IPv4 and IPv6). ASSUMPTION: rootful `DOCKER-USER` rules do not see rootless traffic, so owner-match is the right hook — proven in SP-01.
- Oracle **IMDS v1 turned off**. Port 8545 never published (ADR-012 rule 9).
- Allow-list egress proxy during Build: LATER (trigger: abuse seen on hosted, or operator request).
- Accepted consequence: tests cannot fork a live network; gas-price lookups in tests fail (gas units still reported).

**What remains risky (accepted).**
- Install scripts get **open internet for up to 10 minutes per Build** (hosted run quotas bound it, page 13).
- A misconfigured host firewall reopens everything above. SP-01 must test from inside a run, IPv4 and IPv6.
- Laptops: enforcement rule 7.5 is VPS-only. On Docker Desktop a Build container can reach the host through `host.docker.internal` (ASSUMPTION; see Conflicts C-1).
- ASSUMPTION: Oracle's VCN DNS resolver is also `169.254.169.254`. Blocking all of `169.254.0.0/16` for `chainops-runner` may break DNS during Build. SP-01 decides between "allow port 53 only to that address" and "give the runner daemon a public DNS server" (see Conflicts C-5).

**Verification / spike.** SP-01: from inside a run container — Build reaches `registry.npmjs.org` and `binaries.soliditylang.org`; after disconnect nothing is reachable; at all times api, postgres, worker:3002, hardhat-node:8545, host ports, `169.254.169.254` and `fd00:c1::a9fe:a9fe` are refused (IPv4 and IPv6); DNS works in Build. From outside: ports 5432, 3002, 8545 closed (`nmap`, ADR-012).

**Sources.** ADR-015 rules 7.1–7.6; ADR-012 rules 9 and security notes; ADR-011 rule 17; NFR-004, NFR-005; DEC-M1-015; IMP-S-009, IMP-S-010.

---

## 4. Checkout and tokens

**What is protected.** The user's GitHub repositories (read and write access) and the GitHub App's installation tokens.

**Threats.**
- The checkout token leaks into the container (`.git/config`, environment, logs) and is used to read or push to other repositories.
- A moving branch is checked out instead of the exact commit.
- A huge or crafted archive fills disk or writes outside the workspace.

**Decision and key settings.** DECIDED — [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rule 8; [ADR-018](../01-Decisions/ADR/ADR-018-github-integration-security.md) rule 4.
- The **worker** mints an installation token scoped to `repositories=[<repo>]`, `permissions={contents: read}`.
- It downloads `GET /repos/{owner}/{repo}/tarball/{sha}` (exact commit), strips the top folder, caps it at **100 MB** (PROPOSED), and streams it into the container with `PUT /containers/{id}/archive`.
- Then it **revokes** the token (`DELETE /installation/token`).
- The token **never** enters the container, `.git/config`, environment, logs or job payloads. The tarball redirect URL is never logged.
- Checkout tokens are **never cached**. API-use tokens (repo picker, status checks) are cached **in process memory only**, refreshed 5 min before expiry, never in PostgreSQL.
- Missing commit or access error → **Execution error**.

**What remains risky (accepted).**
- The token is valid inside the **worker** for the checkout duration (GitHub's maximum is 1 hour; we revoke after use).
- No `.git` and no submodules in runs.
- If revocation fails (network error), the token stays valid until GitHub's 1-hour expiry. It never left the worker.

**Verification / spike.** Integration test: after a run, the token is revoked (a call with it returns 401); container `env`, `/workspace` and stored logs contain no token. e2e log grep with a seeded fake token.

**Sources.** ADR-015 rule 8; ADR-018 rule 4; FR-M1-034; NFR-005, NFR-006; IMP-S-011, IMP-S-028.

---

## 5. Secrets and keys

**What is protected.** Deployer private keys (Sepolia), RPC URLs (often contain a provider API key), build secrets, GitHub App private key, webhook secret, client secret, and the two root keys.

**Threats.**
- A database leak or stolen backup reveals secrets.
- An api bug or api compromise decrypts a deployer key.
- A ciphertext is copied to another row or purpose and decrypted there.
- Secrets appear in logs, API responses, audit rows or job payloads.
- Root keys are lost, making data unrecoverable.

**Decision and key settings.** DECIDED — [ADR-016](../01-Decisions/ADR/ADR-016-secrets-and-keys.md); [Gate1 OQ-08, OQ-15, OQ-16].
- **Two root keys in `.env`**, 32 random bytes each: `CHAINOPS_WALLET_KEY=<CHAINOPS_WALLET_KEY>` (**worker only**) and `CHAINOPS_DATA_KEY=<CHAINOPS_DATA_KEY>` (api + worker). The api **refuses to start** if it receives the wallet key.
- **Subkeys:** `HKDF-SHA256(ikm=root, salt=<install_id>, info="chainops/v1/<purpose>", 32 bytes)`.

  | Purpose | Root | Who decrypts |
  |---|---|---|
  | `deployer-key` | wallet | M1 signer and M1 wallet-generation job, worker only |
  | `rpc-url` | data | M1 code only (RPC client factory) — api for "Test connection", worker for broadcast and watchers |
  | `build-secret` | data | M1 run job in the worker, at Queued → Running |
  | `github-app` | data | M1 GitHub integration code (api + worker) |

- **Encryption:** AES-256-GCM (Node `crypto`), random 96-bit IV, 128-bit tag. AAD = `<table>|<column>|<row_id>|<purpose>`. Envelope `v1.<kid>.<iv>.<ciphertext>.<tag>`. One shared helper; no module writes its own crypto.
- **Rotation:** `<CHAINOPS_DATA_KEY_PREVIOUS>` / `<CHAINOPS_WALLET_KEY_PREVIOUS>` + CLI `chainops keys rotate`.
- **Plaintext rules:** decrypt only where and when needed; **no caching of decrypted deployer keys**; secrets never in API responses (RPC URL shown as `•••• <last4>` at most), logs, errors, audit, notifications or job payloads. **Job payloads carry IDs only.**
- **Key generation:** `crypto.randomBytes(32)`, redrawn unless `1 ≤ k < n`; address and signing with viem 2.x; key buffer zeroed after use (best effort); generation is an M1 worker job.
- **RPC URLs never leave M1.** Other modules get a safe descriptor and an RPC client (`m1.rpc.clientFor(ctx, environmentId, 'deploy'|'monitor')`) with a method allow-list and masked errors.
- **Backups:** `.env` backed up **separately** from database dumps (owner's password manager + one sealed offline copy). Dumps hold ciphertext only (ADR-012 rule 18).
- **Loss of a root key:** Sepolia wallets unusable (test ETH lost); RPC URLs, build secrets, App secrets re-entered. Documented.

**What remains risky (accepted).**
- Worker remote code execution or a host memory read exposes keys (test ETH only).
- JavaScript cannot guarantee that key memory is wiped.
- An operator who leaks `.env` exposes everything (out of scope).
- Losing both `.env` copies loses the Sepolia wallets.
- ASSUMPTION: random 96-bit IVs stay far below the NIST safe count per key at our scale.

**Verification / spike.** Unit: round trip; decrypt fails on changed AAD, flipped tag byte, unknown `kid`; rotation. Boot test: api refuses to start with `CHAINOPS_WALLET_KEY`. Restore test: DB backup + separate `.env` backup on a clean machine, then sign a Sepolia test transaction. e2e log grep with seeded fake secrets.

**Sources.** ADR-016 rules 1–5; ADR-012 rules 16–18; FR-M1-017/019/020, FR-M1-059/062/063, FR-M1-064/065/071, FR-M3-024; BR-010; NFR-006, NFR-010; DEC-M1-006, DEC-M1-016, DEC-M1-020; IMP-S-016…019, IMP-C-033, IMP-C-034.

---

## 6. Signing

**What is protected.** The right to send a transaction from a deployer wallet. Only approved, fingerprint-checked contract deployments may be signed.

**Threats.**
- The signer is used as a general "sign anything" oracle (any `to`, any value).
- A run that was never approved, was rejected, or is only auto-approved is deployed to Sepolia.
- A swapped artifact (bytecode changed after the run) is deployed.
- A crash between signing and broadcast creates a second contract or a nonce collision.
- A removed member's queued deployment still goes through.

**Decision and key settings.** DECIDED — [ADR-017](../01-Decisions/ADR/ADR-017-signing-and-nonce.md); [ADR-022](../01-Decisions/ADR/ADR-022-governance-run-approval.md) rule 8; [ADR-025](../01-Decisions/ADR/ADR-025-deployment-lifecycle.md); [Gate1 OQ-20, OQ-27, OQ-29, OQ-32, OQ-38].
- **Boundary.** The signer lives in M1 `SignerModule`, registered **only in the worker app**, imported **only** by M2's deployment-submit module. The DI token is exported only from `@chainops/m1/signer-internal`; an ESLint `no-restricted-imports` rule (required CI check) allows that entry point from one folder only. The api never has the wallet key. The signer has no network endpoint.
- **Interface.** `signTransaction(environmentId, tx: UnsignedCreationTx, ctx: SignerCallContext)` — no `to` field exists; returns `{rawTransaction, txHash, from}`, never key material.
- **The signer re-reads persisted state itself** and refuses unless all pass (rule 3.2): attempt exists and waits for a signature; project not archived (`assertProjectActiveInTx`); **M4 gate** `m4.gate.checkRunForTarget` says allowed — Approved; System source allowed **only for Local (31337)**; **Sepolia needs Human**; branch is `main`; chain ID matches and is 31337 or 11155111; contract creation only; `tx.data` starts with the creation bytecode of a **Deployable** artifact of this run whose SHA-256 is **recomputed now**; `value` 0 unless constructor payable; gas ≤ cap; nonce equals M2's journaled nonce; wallet address and generation current.
- **Refusal** → typed `SignerError` code + audit **"signing refused"** → attempt Failed **"Blocked before signing"**. **Success** → audit **"transaction signed"**.
- **Permission re-check.** The M2 submit job calls `can(user, 'deployment.request', environment)` again right before signing (ADR-020 rule 6.2).
- **Nonce.** M2 allocates. Submissions are serialized per `<chainId>:<walletAddress>` (Local account #0 is shared by all projects). Order: re-check → write nonce → sign → **store raw signed bytes + hash** → only then broadcast. After a crash: rebroadcast the **same bytes**; never re-sign.
- **Key replacement** refused while any attempt for that wallet is Pending/Unknown; old key kept encrypted as "retired" and never used again (ADR-025 rule 9).

**What remains risky (accepted).**
- A bug in **both** M2's preflight and the signer at once.
- Worker compromise reaches keys in memory.
- Local account #0 is public — Local deployments are **not** a security boundary. That is why `hardhat-node` is unreachable from runs.
- A run rejected after an M2 attempt has already passed its pre-sign re-check is not recalled (ADR-022 rule 4.3).
- OPEN: gas-limit cap value (DEC-M2-007). PROPOSED default: the chain's latest block gas limit.
- ASSUMPTION: pg-boss `key_strict_fifo` blocks later jobs for the same key while one is failed or retrying (SP-10; see Conflicts C-3).

**Verification / spike.** Unit: one test per refusal row, each asserting the code and the audit event; auto-approved → Local signs, Sepolia refused. Architecture: ESLint rule + api boot test (signer token does not resolve). Crash tests after each step of ADR-017 rule 4.4 → at most one contract. Concurrency: two projects deploy to Local at once → sequential nonces. SP-10 (pg-boss per-wallet serialization).

**Sources.** ADR-017 rules 1–4; ADR-022 rules 2.5, 8; ADR-025 rules 2, 4, 9; BR-004, BR-006, BR-007, BR-010, BR-019, BR-020, BR-022, BR-023; FR-M1-053/056/070/071, FR-M2-006, FR-M2-022…031, FR-M2-037…039; NFR-007, NFR-010, NFR-014, NFR-020; DEC-M1-005, DEC-M1-011, DEC-M1-018, DEC-M2-003, DEC-M2-007; IMP-S-021…023, IMP-C-026…029.

---

## 7. GitHub (manifest, webhooks, dedup, tokens)

**What is protected.** The link between a ChainOps organization and a GitHub installation; the run trigger; the App's credentials.

**Threats.**
- A stranger claims a fresh public install at setup.
- A spoofed `installation_id` links another organization's repositories.
- A forged webhook starts runs; a captured delivery is replayed; a duplicate delivery creates a second run.
- Tokens are stored or logged.

**Decision and key settings.** DECIDED — [ADR-016](../01-Decisions/ADR/ADR-016-secrets-and-keys.md) rule 6 (setup and App secrets); [ADR-018](../01-Decisions/ADR/ADR-018-github-integration-security.md) (callback, webhooks, tokens); [Gate1 OQ-16, OQ-27].
- **Setup (manifest flow).** The setup page works only with a one-time `CHAINOPS_SETUP_TOKEN=<CHAINOPS_SETUP_TOKEN>` from `.env`, and turns itself off once an App exists. The manifest `state` is random, session-bound, single-use, 1-hour expiry. Returned App ID, PEM, webhook secret and client secret are stored **encrypted in the DB** (`github-app` purpose); `.env` values override. Only the App ID is ever logged.
- **Installation callback.** "Connect GitHub" opens GitHub's authorize page → ChainOps exchanges the code for a user access token and reads which installations that GitHub user can access: one → linked, none → the App's install page, several → the user chooses (rule 1.1, amended 2026-12-12, #153). An `installation_id` from the browser counts only if GitHub lists it. Linked only to the signed-in Org Owner/Admin's organization (`org.github.manage`), with a session-bound `state` (10 min, PROPOSED). Refused if already linked to another ChainOps organization. User token not stored.
- **Webhook signature.** `NestFactory.create(AppModule, { rawBody: true })`; `HMAC-SHA256(secret, req.rawBody)` compared with `X-Hub-Signature-256` using `crypto.timingSafeEqual` after a length check, **before** any parsed JSON is used. Route body limit **10 MB** (PROPOSED). Bad signature → **401**, no payload stored, rate-limited per IP; a metadata-only `invalid_signature` row (claimed ID in a non-unique column, capped 100/hour/install, G2-01 = B). Route is `@Public('github-webhook')` and exempt from CSRF and the session guard.
- **Dedup and replay.** Table `webhook_deliveries` with **unique `delivery_id`** (`X-GitHub-Delivery`). In **one transaction**: insert delivery → if push to `main` of an active project, create the run and enqueue its job. Unique conflict → **200**, only `duplicate_count` on the original row goes up. GitHub signs no timestamp, so this table **is** the replay window: **30 days** retention.
- Push to an archived project → stored as ignored "Project archived". Non-`main` push → stored as ignored.
- Answer within GitHub's **10 seconds**: verify, dedupe, write, enqueue; all work in jobs.
- **Tokens:** see page 4.

**What remains risky (accepted).**
- Replay of a delivery older than 30 days (GitHub redelivers only within 3 days; worst case a duplicate run of an old commit).
- A leaked webhook secret allows forged pushes (encrypted at rest).
- The 10 MB route limit is a small memory-pressure surface, bounded by the IP rate limit.
- ASSUMPTION: the manifest conversion code is single-use.

**Verification / spike.** SP-03 (raw-body webhook verification in NestJS 12 + Express). Tests: wrong signature → 401, no row; same delivery twice → one run; crash between insert and enqueue → nothing committed; spoofed `installation_id` → refused; already linked elsewhere → refused; setup page refuses without the token and after the App exists.

**Sources.** ADR-016 rule 6; ADR-018 rules 1–4; FR-M1-001, FR-M1-003…005, FR-M1-008, FR-M1-010, FR-M1-023, FR-M1-024, FR-M1-026…028, FR-M1-077, FR-M5-090; BR-023; NFR-001, NFR-008, NFR-009; DEC-M1-016; IMP-S-024…028.

---

## 8. Authentication and sessions

**What is protected.** User accounts and signed-in sessions.

**Threats.** Password guessing and credential stuffing; stolen or fixed session cookies; CSRF (another site makes the user's browser send a request); reset-token abuse; sessions that survive a password change or removal.

**Decision and key settings.** DECIDED — [ADR-019](../01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md) rules 1–6, 9; [Gate1 OQ-17, OQ-02].
- **Sessions:** server-side, table `sessions` (M5) stores the **SHA-256 of the token** only. Token = 32 random bytes. Idle expiry **7 days**, absolute **30 days**. `last_seen` written at most every 10 min. **Roles are never stored in the session.** New session at sign-in; sign-out deletes the row.
- **Cookie:** `__Host-chainops_session=<token>; HttpOnly; Secure; SameSite=Lax; Path=/`, no `Domain`. Browser calls `/api` on the **same origin** (Caddy routes it); CORS off. Local http dev: `CHAINOPS_COOKIE_SECURE=auto` drops `Secure` and the prefix; refused on the hosted profile.
- **CSRF:** one global guard on non-GET/HEAD/OPTIONS: allow if `Sec-Fetch-Site: same-origin`; if absent, only if `Origin` equals `CHAINOPS_PUBLIC_URL`; reject if both missing or `Origin: null`. No state change on GET. Exempt: the webhook route (HMAC).
- **Passwords:** argon2id **m = 19,456 KiB, t = 2, p = 1** via `@node-rs/argon2` 2.2.x (arm64 + x64 prebuilds). Length 8–128 with a number and a symbol. Re-hash on sign-in if parameters changed.
- **Throttling:** `@nestjs/throttler` in memory, **10 sign-in attempts/min per IP** (valid while there is one api instance — ASSUMPTION). Per-account counter in PostgreSQL: after 5 failures, wait 1 min, doubling to 15 min; **no permanent lock**. Error is always "Wrong email or password". `trust proxy` = the Caddy hop only.
- **Password reset:** 32-byte token, DB stores SHA-256, **30 min** (PROPOSED), single use, newer request voids older. Success **revokes all sessions**. Same response whether the email exists. Links use `CHAINOPS_PUBLIC_URL`, never the `Host` header.
- **Revocation:** password change revokes other sessions; org removal takes effect on the next request (roles read live).

**What remains risky (accepted).**
- No MFA (LATER).
- Sign-up reveals that an email exists (spec acceptance criterion).
- Local http dev runs without `Secure`.
- In-memory throttling is per process; a second api instance needs Redis storage (LATER).
- One DB lookup per request.

**Verification / spike.** Tests: cookie attributes on hosted; cross-site POST (`Sec-Fetch-Site: cross-site`, foreign `Origin`, `Origin: null`) rejected; removed member denied on next request; reset reuse fails; reset revokes all sessions; lockout back-off timing; throttler sees the client IP behind Caddy. Load check (SP-11): argon2id ≤ ~0.5 s per sign-in at 1 CPU on the VPS (after F-2).

**Sources.** ADR-019 rules 1–6, 9; FR-M5-002, FR-M5-004, FR-M5-013, FR-M5-023…030, FR-M5-057, FR-M5-075; NFR-001, NFR-002, NFR-004; DEC-M5-004, DEC-M5-006; IMP-S-029…034, IMP-S-036.

---

## 9. Email and sign-up mode

**What is protected.** Who can create an account (and so run code on the owner's VPS); the email channel used for resets, verification and invitations.

**Threats.** Strangers sign up on the hosted instance and run arbitrary code; email tokens leak through job rows or logs; invitation links are used by the wrong person; free email quotas are exhausted by abuse.

**Decision and key settings.** DECIDED — [ADR-019](../01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md) rules 7–9; [Gate1 OQ-10, OQ-18, OQ-36]; RCR-04/05 accepted.
- **Sign-up mode:** `CHAINOPS_SIGNUP_MODE=open|invite|closed`. **Hosted = invite.** Self-hosted default = open.
- **Email transport:** one `EmailSender` with `console` (local; the worker writes the link to its log) and `smtp` (`CHAINOPS_SMTP_HOST`, `_PORT`, `_USER`, `CHAINOPS_SMTP_PASSWORD=<CHAINOPS_SMTP_PASSWORD>`, `CHAINOPS_EMAIL_FROM`). Every email is a **pg-boss job**. Payloads carry IDs only; the **job creates the token**, stores only its hash, and puts the raw token only in the email. A retry makes a fresh token (PROPOSED).
- Templates: plain text + escaped HTML.
- **Email verification:** required on hosted, optional on self-hosted (`CHAINOPS_EMAIL_VERIFICATION=required|optional|off`). Unverified account can only resend verification and sign out. Token hashed, single use, 24 h (PROPOSED).
- **Invitations:** token from the link **and** a signed-in account whose email matches; 7-day expiry; hashed; single use; revoking voids both link and email tokens.
- OPEN: hosted email provider (OQ-18). Candidates checked: Resend free (100/day), Brevo free (300/day); both need SPF/DKIM on `<HOSTED_DOMAIN>` (F-6). Until chosen, config refuses `verification=required` with `transport=console` on hosted; invitations still work through the copyable link.

**What remains risky (accepted).**
- Until OQ-18, hosted email verification — and so any move to `open` sign-up — must wait (PROPOSED default in Progress Log).
- The invitation matching check trusts the signed-in account's email. If verification is not yet required on hosted, an account can claim any email; the invite token is still needed (see Conflicts C-6).
- Free provider caps bound how many resets, verifications and invitations hosted can serve per day.
- Console transport writes reset links to the worker log on local installs (by design for local only).

**Verification / spike.** Tests: invite acceptance with a different signed-in email fails; unverified hosted account cannot create an org; email job payload contains no token; retry voids the old token; hosted config refuses `required` + `console`.

**Sources.** ADR-019 rules 7–9; ADR-008 rule 13; FR-M5-093, BR-024; DEC-M5-005; Deployment-Models; RCR-04, RCR-05; IMP-S-015 (mode part), IMP-S-035, IMP-S-036.

---

## 10. Authorization

**What is protected.** Every project's and organization's data and actions, across tenants; governance settings; the approval decision.

**Threats.** Cross-tenant access by swapping an ID; a forgotten permission check on one route or one job; a stale role cached somewhere; Org Owner/Admin silently changing wallets or policy; a Developer approving their own run; actions on an archived project; a removed member's queued job.

**Decision and key settings.** DECIDED — [ADR-020](../01-Decisions/ADR/ADR-020-authorization.md); [Gate1 OQ-19 option C, OQ-20, OQ-25, OQ-32]; governance settings PM-only (confirmed 3 Dec).
- **One permission service** (M5): `can(actor, action, resource, attrs?) → Decision` and `assertCan(...)`. Used by the API guard **and** the workers. **Default-deny; failure to decide = denial.** Closed `PermissionAction` list in `packages/contracts`, each with `mutatesProject`.
- **Global guard** refuses every route without `@Requires(action, resolver)` or `@Public(reason)`. A route-enumeration test fails on an unmarked route.
- **Roles read live** on every check.
- **Split:** `can()` checks identity, membership, role, approver list, self-approval, archived state, org-ownership rules. The **owning module** checks business state and passes facts as `attrs`.
- **HTTP:** resource in an org/project the actor doesn't belong to → **404**; member denied → **403** with reason; archived → **409**.
- **Yes\* = option C:** Org Owner/Admin **read** all org projects + explicit matrix rows (org, members, GitHub, create project, invite, set project roles, archive/restore, audit view). **Writes** to settings, environments, wallets, policy need the **PM role**. Org roles never satisfy `run.approve`, `finding.acknowledge`, `run.start`, `deployment.request`.
- **Governance settings — PM only:** self-approval option, run-approver list, "Require human approval". `run.approve` (approve **or** reject) = PM or listed Developer; initiator with self-approval off → `SELF_APPROVAL_DISABLED`.
- **Archive:** `can()` refuses mutating actions with `PROJECT_ARCHIVED`. `assertProjectActiveInTx` (`FOR SHARE`) inside every long-work write; archive takes `FOR UPDATE` — they cannot race.
- **Jobs:** every handler starts with `permissions.forJob(payload)`; a job leading to a protected effect re-checks the actor **right before** the effect (mandatory now: M2 submit before signing).
- **Scoping:** every repository function takes a `ProjectScope` and puts it in every `WHERE`; linked IDs must belong to the same project (mismatch → 404). RLS is LATER.

**What remains risky (accepted).**
- A new query that forgets the scope, until review or the ID-swap test catches it.
- A push-run initiator matched by email may differ from the real pusher (only matters with self-approval on).
- No PostgreSQL row-level security in MVP (trigger: a cross-tenant bug, or hosted sign-up opening to `open`).

**Verification / spike.** Route-enumeration test; table-driven `can()` test for every action × role × condition in `04-Contracts/Permission-Catalogue.md`; ID-swap test per endpoint (→ 404, no effect); archive vs deployment race test; "member removed after Deploy now" → Failed "Blocked before signing", signer never called.

**Sources.** ADR-020 rules 1–7; ADR-008 rules 24–25; ADR-022 rules 4, 5.5; NFR-001, NFR-002; BR-001, BR-002, BR-006, BR-020…024; FR-M1-031, FR-M2-001, FR-M2-022/023, FR-M4-016, FR-M4-030…033, FR-M4-046…048, FR-M5-010, FR-M5-012, FR-M5-019, FR-M5-053/054, FR-M5-084, FR-M5-090…093; DEC-M5-001, DEC-M5-009, DEC-M5-013, DEC-M5-014, DEC-M4-009…011; IMP-S-037…039, IMP-C-005…009.

---

## 11. Audit integrity

**What is protected.** The audit trail — the evidence of who approved, deployed, signed, refused, archived and deleted what.

**Threats.** A buggy or compromised app connection edits or deletes history; secrets end up in audit details; delete operations wipe evidence.

**Decision and key settings.** DECIDED — [ADR-021](../01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md) rules 1–2; [ADR-006](../01-Decisions/ADR/ADR-006-database-hosting-and-connections.md) rule 7; [Gate1 OQ-25, OQ-38].
- **Two DB roles.** `chainops_migrator` owns all schemas and tables, used only by the one-shot migrate step; its URL is a separate secret not given to api/worker. `chainops_app` (api + worker) has `SELECT, INSERT` only on `audit_events` — no `UPDATE`, `DELETE`, `TRUNCATE`; no DDL anywhere.
- A **trigger** raises an error on `UPDATE` or `DELETE` of `audit_events`.
- Writes only through M5's `recordAudit(...)` / `recordAuditInTx(tx, …)`. Audit is written **in the same transaction** as the business change; if the audit insert fails, the change fails (ADR-008 rule 21).
- `details` accepts only a **typed schema per event type** — never a free-form request body.
- **Never logged or audited:** passwords and hashes; session, reset, verification, invitation tokens; cookies; `Authorization` headers; private keys; RPC URLs (host only); build-secret values; GitHub tokens, PEM, webhook and client secret; root keys; `DATABASE_URL`; `CHAINOPS_SETUP_TOKEN`. Logger redaction paths set once, centrally (ADR-009). Request-body logging off.
- Project and organization delete are **tombstones**; audit rows are kept.
- Hash chain: LATER (trigger: tamper evidence needed in the release report).

**What remains risky (accepted).**
- Anyone with the migrator credential (or DB superuser on the VPS) can still edit history.
- No tamper evidence in MVP.
- Encrypted wallet key material remains in DB backups until they expire, after a delete crypto-shreds it (ADR-024 security notes).

**Verification / spike.** DB test: app role's `UPDATE`/`DELETE`/`TRUNCATE` on `audit_events` fail; trigger blocks updates; app role cannot `CREATE TABLE`. e2e log grep: seeded fake secrets never appear in logs, audit rows, notifications, API responses or job payloads. Unit: logger redacts `password`, `privateKey`, `rpcUrl`.

**Sources.** ADR-021 rules 1–2; ADR-006 rule 7; ADR-008 rules 20–21; ADR-024 rule 3; FR-M5-018, FR-M5-079, FR-M5-080; NFR-006, NFR-010, NFR-018, NFR-020; DEC-M5-010, DEC-M5-011; IMP-S-040, IMP-S-041.

---

## 12. Untrusted input

**What is protected.** The worker and api (no repo code runs there), users' browsers (no script injection), users' spreadsheets (no formula injection), and internal network targets (no SSRF).

**Threats and decisions.** DECIDED — [ADR-021](../01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md) rules 3–6; [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rules 10–11; [ADR-016](../01-Decisions/ADR/ADR-016-secrets-and-keys.md) rule 5.

| Input | Threat | Decision and key settings |
|---|---|---|
| **ABIs / artifact JSON** | Huge or deeply nested JSON exhausts memory; script-like names render in the UI | Parsed with a size limit and a zod schema: known ABI types only; names `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`; ≤ 500 entries; depth ≤ 8. Bytecode hex only, size-capped; creation code over the EVM initcode limit refused at deploy (ASSUMPTION: EIP-3860, 49,152 bytes). Names shown as text only |
| **Constructor arguments** | Malformed values produce a wrong or malicious transaction | Validated per type (address checksum, integer range, `bytes` length, arrays ≤ 256); encoded **only** by viem's ABI encoder |
| **Repository files** | `hardhat.config.*` or any repo file executed on the worker | api and worker **never `require`, `import` or evaluate** any repository file. Artifact path comes from a ChainOps helper reading Hardhat's build-info |
| **Artifact tar** | Symlinks, `..`, absolute paths, devices escape the extraction folder | Parsed in memory: regular files only, no absolute paths, no `..`; size and count caps (50 MB/run, 10 MB/file, 2,000 files — sub-caps PROPOSED) |
| **Slither output** | Crafted JSON confuses the parser or hides findings | `--json <file>`, pulled (≤ 20 MB), schema-validated, every string treated as text; paths normalized to repo-relative and never opened on the worker. Missing/invalid/oversized → **Execution error, never "0 findings"** |
| **CSV export** | Cells starting `=`, `+`, `-`, `@` run as formulas | One shared `toCsvCell()`: quote every field, double embedded quotes, prefix `'` to cells starting with `=`, `+`, `-`, `@`, tab, CR, LF or their full-width forms |
| **Markdown / HTML** | Stored XSS through descriptions, names, messages | React escaping only; `dangerouslySetInnerHTML` banned by lint; Markdown renderer with raw HTML disabled. Links only `https:` (and `http:` for local explorers) from validated URLs, never `javascript:`. Hosted headers: CSP without `unsafe-eval`, `frame-ancestors 'none'`, HSTS, `nosniff` |
| **Logs / ANSI** | Escape sequences spoof the UI; `<script>` in log text; secrets in output | Exec stream demultiplexed; ANSI stripped at capture; lines ≤ 4 KB; size caps; secrets masked before storage; shown as `<pre>` text |
| **RPC URL (SSRF)** | "Test connection", broadcast or watchers call internal services or metadata | One **safe RPC transport** inside M1's client factory: `https:` only; DNS resolved and private, loopback, link-local (incl. `169.254.169.254`), CGNAT, ULA (incl. `fd00:c1::a9fe:a9fe`), unspecified refused **at every connection** (DNS rebinding); no redirects; 10 s timeout; 1 MB response cap; `eth_chainId` = 11155111 on save and before every broadcast. Local URL fixed to `http://hardhat-node:8545`. `CHAINOPS_ALLOW_PRIVATE_RPC=true` self-hosted only; refused on hosted |

**What remains risky (accepted).**
- Strict schemas may reject unusual but valid compiler output. Fix by widening the schema, never by bypassing it.
- Excel can still misbehave after a user re-saves a CSV.
- Self-hosters who enable private RPC accept SSRF inside their own LAN.
- Repo code can shape its own Slither inputs (page 1).

**Verification / spike.** Fixtures: 10,000-entry ABI, script-like names, deep nesting → rejected; Slither JSON missing/oversized/invalid → Execution error; log with `<script>` and ANSI renders inert; CSV `=HYPERLINK(...)` exported as text. SSRF tests: URLs resolving to `127.0.0.1`, `10.0.0.1`, `169.254.169.254`, `[fd00:c1::a9fe:a9fe]`, a redirect, and a DNS name that changes answer between save and use → all refused.

**Sources.** ADR-021 rules 3–6; ADR-015 rules 10–11; ADR-016 rule 5; FR-M1-010, FR-M1-042, FR-M1-043, FR-M1-052, FR-M1-059/062/063; FR-M2-010…012, FR-M2-030; FR-M3-013, FR-M3-024, FR-M3-038; FR-M4-001…005; FR-M5-087; BR-015; NFR-011; DEC-M3-013; IMP-S-042…045.

---

## 13. Hosted-instance abuse controls

**What is protected.** The owner's Oracle VPS (CPU, disk, network reputation), the Oracle account (no surprise bill), and the hosted instance's availability for the team.

**Threats.** Crypto-mining or attack traffic from Build stages; run floods that starve everyone; disk filled by artifacts or logs; Oracle idle reclaim or unexpected charges; direct exposure of internal ports; SSH brute force.

**Decision and key settings.** DECIDED — [ADR-019](../01-Decisions/ADR/ADR-019-authentication-sessions-email-signup.md) rule 8; [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rules 6–7; [ADR-012](../01-Decisions/ADR/ADR-012-hosting-oracle-vps.md); [Gate1 OQ-06, OQ-10, OQ-13].
- **Who can run code:** hosted sign-up = **invite** (page 9).
- **Quotas:** **1 concurrent run** on hosted; **20 runs per organization per day**; kill switch `CHAINOPS_RUNS_ENABLED=false` (new runs refused; webhooks stored as ignored "Runs disabled"). Checked at run admission (M1) with `QUOTA_EXCEEDED` / `RUNS_DISABLED`. PROPOSED extras: 5 queued runs per project; operator can suspend an org; sign-up rate limit per IP.
- **Per-run limits:** hosted 1 CPU / 3 GB / 256 processes / 2 GB workspace / 20 min (page 1). Network only during Build (page 3).
- **Disk:** runner daemon on its own filesystem or quota; `storage.disk_high` warning at 70 % (ASSUMPTION threshold).
- **Public surface:** only Caddy publishes ports (80, 443). Never published: postgres 5432, worker 3002, hardhat-node 8545, the run-daemon socket proxy. Oracle security list + host firewall allow inbound 22, 80, 443 only.
- **Host:** SSH key-only, no password, no root login (ASSUMPTION standard practice, written in the bootstrap script). IMDS v1 off.
- **Oracle account:** Pay-As-You-Go with a **$1 budget alert**; Always Free shapes only. ASSUMPTION: PAYG removes idle reclaim. Rebuild script + encrypted off-site backups + restore drill limit the damage if wrong.

**What remains risky (accepted).**
- Up to 10 minutes of open egress per Build, up to 20 builds per org per day. An invited user can still misuse it; the kill switch and org suspension are the response.
- F-2 (VPS shape) unknown: limits and concurrency may need re-tuning.
- In-memory throttling restarts with the api.
- ASSUMPTION about PAYG and idle reclaim is not stated by Oracle.

**Verification / spike.** SP-02 (limits enforced on the VPS); SP-01 (egress only in Build). Tests: 21st run of the day → `QUOTA_EXCEEDED`; kill switch → `RUNS_DISABLED` and webhook stored as ignored. From outside: `nmap` shows only 22/80/443. Budget alert test notification received. Restore drill before the first public demo.

**Sources.** ADR-019 rule 8; ADR-015 rules 6–7; ADR-012 rules 1–3, 6–9, 14, security notes; FR-M1-041; NFR-004, NFR-012; DEC-M1-002; RCR-04, RCR-05; IMP-S-015, IMP-S-007, IMP-X-054, IMP-X-055.

---

## 14. Supply chain

**What is protected.** ChainOps's own code and images — from a compromised npm, pip, Docker or GitHub Actions dependency — and the runner image that every run uses.

**Threats.** A malicious or hijacked package version installed by CI or baked into an image; a moving base-image tag; a third-party Action changed after review; a secret committed to the repository.

**Decision and key settings.** DECIDED — [ADR-021](../01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md) rule 7; [ADR-015](../01-Decisions/ADR/ADR-015-run-sandbox.md) rules 1.2–1.8; ADR-011; [ADR-004](../01-Decisions/ADR/ADR-004-orm-and-migrations.md) rule 1; [ADR-008](../01-Decisions/ADR/ADR-008-jobs-pg-boss.md) rule 1.
- Lockfile committed; **frozen installs** in CI and images.
- Exact pins for core libraries (for example `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, `pg-boss@12.40.1`); no release candidates.
- **Dependabot** for npm, Docker, GitHub Actions and the runner's pip requirements; grouped; **3-day cooldown** for version updates.
- `npm audit --audit-level=critical` **blocks CI**.
- Third-party Actions pinned by **commit SHA**. Base images pinned by **digest**. Hosted Compose pins ChainOps images by digest.
- Runner image: Slither via `pip --require-hashes`; rebuilt monthly or on an advisory; old image removed only when no queued or running run references it.
- GitHub **secret scanning with push protection** (ASSUMPTION: free for public repositories; F-5 repo visibility OPEN). `.env` is git-ignored; `.env.example` holds placeholders only.

**What remains risky (accepted).**
- A zero-day in a pinned dependency.
- The repo's **own** dependencies (installed during Build) are untrusted by design — the sandbox, not the supply-chain rules, protects against them.
- If F-5 makes the repository private, secret scanning may not be free (fallback: a pre-commit secret scan — PROPOSED).

**Verification / spike.** CI: Dependabot config present; audit gate fails on a seeded critical advisory; a lint check fails on an Action not pinned by SHA (PROPOSED). Image build in CI for amd64 and arm64 (SP-05).

**Sources.** ADR-021 rule 7; ADR-015 rules 1.2–1.8; ADR-011; ADR-004 rule 1; ADR-008 rule 1; NFR-011; IMP-S-046, IMP-S-003.

---

## Untrusted code isolation checklist

Master prompt §7: "The decided approach keeps untrusted code away from: the Docker socket, platform services, deployer keys, other runs' files, the host, and cloud metadata." One row per target. "Hosted" is the promise; laptops give no host-isolation guarantee (page 2).

| Target | Mechanism that blocks it (hosted) | Laptop status | ADR | Proved by |
|---|---|---|---|---|
| **Docker socket** | No socket mount and no host bind mounts in the container spec (one M1 function + snapshot test). The worker reaches only a socket proxy for the **separate rootless** run daemon; the platform daemon's socket is never reachable from runs. Firewall blocks host addresses, so a TCP Docker API is unreachable too | Same spec (no socket mount); the proxy fronts the shared daemon | ADR-015 rules 3.1–3.2, 3.7, 5.2, 7.4 | Container-spec snapshot test; malicious fixture tries `/var/run/docker.sock` and `tcp://<host>:2375`; **SP-02**, **SP-01** |
| **Platform services** (api, postgres, hardhat-node; also web, worker:3002) | Run containers never join the Compose network; they live on another daemon; host firewall (`--uid-owner chainops-runner`, IPv4+IPv6) drops host, private and ULA ranges; no network at all from Test onward; postgres, 3002 and 8545 never published | Not guaranteed during Build (see Conflicts C-1); no network from Test onward | ADR-015 rules 7.1–7.5; ADR-012 rule 9; ADR-011 rules 14–17 | **SP-01**: from inside a run, api, postgres:5432, worker:3002, hardhat-node:8545 refused in every stage |
| **Deployer keys** | Keys never enter a run container. Only the worker has `CHAINOPS_WALLET_KEY`; decryption only inside the M1 signer, which has no network endpoint; DB (where ciphertext lives) unreachable from runs; `.env` root-owned mode 600, unreadable by `chainops-runner` | Same app rules; the laptop's own `.env` is not protected from a host escape | ADR-016 rules 1–3; ADR-017 rule 1; ADR-015 rules 3.4, 5.3 | Boot test (api refuses wallet key); ESLint signer-import rule; **SP-02** (`.env` unreadable as `chainops-runner`); e2e log grep |
| **Other runs' files** | One fresh container per run; per-run workspace volume, removed with the container; no host mounts; checkout tokens scoped to one repo and revoked; stored artifacts and logs live on the platform volume, never mounted into runs; sweeper removes orphans | Same | ADR-015 rules 4.1, 5.2, 6.3, 8, 10.2–10.3, 11 | Malicious fixture lists `/`, other volumes and `docker volume ls` (no socket) → nothing from other runs; sweeper test; **SP-02** |
| **The host** | Rootless daemon (container root = unprivileged user), `CapDrop=ALL`, `no-new-privileges`, default seccomp, non-root `runner`, no privileged, no devices, no host namespaces; cgroup v2 limits on CPU, memory, pids; per-run disk cap; firewall blocks host addresses and loopback | **Not protected** — documented: "must not run repositories you do not trust" | ADR-015 rules 3, 5, 6, 7.4 | **SP-02** (limits enforced, fork bomb, disk fill); **SP-01** (host ports refused); malicious fixture |
| **Cloud metadata** (`169.254.169.254`, `fd00:c1::a9fe:a9fe`) | Firewall drops link-local and ULA for `chainops-runner`; IMDS v1 off; the SSRF-safe RPC transport refuses these addresses for platform-side RPC calls too | Not applicable on most laptops (no metadata service) | ADR-015 rules 7.4–7.5; ADR-012 security notes; ADR-021 rule 6 | **SP-01** (IPv4 and IPv6, HTTP to metadata refused from inside a run; DNS still works — C-5); SSRF unit tests |

---

## Conflicts for the lead

Differences found between ADRs, or between an ADR and a Gate 1 decision. None changes a security decision; each needs a one-line fix or a Gate 2 note.

- **C-1 — Laptop network isolation vs Gate 1 OQ-12.** Gate 1 says platform services and metadata are "never reachable" with no profile limit. ADR-015 rule 7.5 enforces this only on the VPS; on laptops the Build stage can probably reach host-published ports (for example `postgres` on `127.0.0.1:5432` in `compose.dev.yaml`, ADR-011 rule 15) through `host.docker.internal` on Docker Desktop (ASSUMPTION). Suggest: state in ADR-015 that OQ-12's "never" is a **hosted** guarantee, and add a laptop row to SP-01 to document what is reachable. **Fixed with a doc note (lead, 12 Dec 2026, #108):** see SP-08 and SET-03a. The dev ports stay on `127.0.0.1`. Docker Desktop is still to be measured.
- **C-2 — Sweeper scheduling.** ADR-015 rule 10.3 says the orphan sweeper is "a pg-boss cron job". ADR-008 rule 7 says modules never call pg-boss cron directly; periodic work goes through `QueueService.every` (no pg-boss cron on the `neon` profile). Suggest: ADR-015 rule 10.3 → "registered with `QueueService.every` (ADR-008 rule 7)".
- **C-3 — Submit job failure vs per-wallet blocking.** ADR-017 rule 4.3 says a failed job for a wallet key blocks that key's later jobs (`key_strict_fifo`). ADR-008 rule 16 sets `m2.submit-deployment` `retryLimit` 0, and rule 17 makes refusals (permission denied, archived) throw `NonRetryableJobError`, which marks the job **failed**. Together, an ordinary "Blocked before signing" outcome could block the wallet's queue until someone clears the job. Suggest: business refusals in the submit job **complete** the job after writing Failed "Blocked before signing"; only an ambiguous broadcast leaves the key blocked. Confirm in SP-10.
- **C-4 — RPC client factory name.** ADR-014 rule 5 calls it `rpcClients.forEnvironment(environmentId)`; ADR-016 rule 5.2 and ADR-017 rule 4.4e call it `m1.rpc.clientFor(ctx, environmentId, purpose)`. The `purpose` parameter matters for the method allow-list. Suggest: ADR-014 follows ADR-016.
- **C-5 — Oracle DNS vs link-local block.** ADR-015 rule 7.4 blocks all of `169.254.0.0/16` for the runner user. ASSUMPTION: Oracle's VCN DNS resolver is `169.254.169.254`, so Build may lose DNS (npm, solc downloads). Not a contradiction between ADRs but a gap. Suggest SP-01 decides: allow only UDP/TCP 53 to that address, or set a public DNS server on the rootless daemon. Also confirm RootlessKit keeps host loopback disabled (its default).
- **C-6 — Hosted email verification vs Gate 1.** Gate 1 OQ-10 says "email verification on hosted". ADR-019 rule 7.5 makes `required` impossible on hosted until the OQ-18 provider exists. Until then, invitation acceptance (rule 9.4) trusts an unverified account email; the invitation token is still required. Already listed as a PROPOSED default in the Progress Log; Gate 2 should confirm "hosted opens to invited users before OQ-18" or "hosted waits for OQ-18".
- **C-7 — Minor wording.** ADR-009 rule 10 masks app-log secrets as `[REDACTED]`; ADR-015 rule 9.2 masks run-log secrets as `***`. Both are fine (different logs); `Logging-and-Health.md` should say so to avoid an agent "fixing" one to match the other.
