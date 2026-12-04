# ChainOps — Security Risk List

Version: Phase 3 draft, 3 Dec 2026 (writer P3-SECURITY). For Gate 2.
Read with: `05-Security/Security-Decisions.md` (one page per topic) and ADR-015…021.
Builds on the draft list of 20 in `01-Decisions/discovery/P1-Security.md`, updated for the Gate 1 decisions.

## How to read this list

- This is a **top-risk list** for a student project, not a full threat model.
- **L / I** = likelihood / impact, each **L**ow, **M**edium or **H**igh. Ratings are **after** the mitigation is built, for the **hosted** instance unless the row says otherwise.
- **Residual accepted** = what is still possible and the team accepts for this project. Most deployer keys are for test networks only (Local Hardhat, Sepolia), so the money at risk is test ETH.
- **Owner module**: M1 Pipeline & Execution, M2 Deployment & Registry, M3 Monitoring & Alerts, M4 Security & Governance, M5 Platform & Access, **Lead** = platform/hosting work.
- **Verified by**: a spike (SP-xx, table at the end) or a test named in the ADR.
- Labels: DECIDED · PROPOSED · ASSUMPTION · OPEN. **F-1/F-2** (VPS architecture, kernel, cgroup, shape) are still **OPEN**; several ratings depend on them.

## Risks

### Run sandbox

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-01 | Repository code escapes the run container to the hosted VPS | L / H | Separate **rootless** run daemon; `CapDrop=ALL`, `no-new-privileges`, default seccomp, non-root `runner`, no host mounts, no host namespaces (ADR-015 rules 3, 5) | A kernel or runtime zero-day still escapes, but only as unprivileged `chainops-runner`. gVisor not adopted (new ADR if triggered) | M1 | SP-02; malicious fixture |
| R-02 | Worker bug or compromise creates a privileged container or a host mount through the socket proxy | L / H | Container spec built by **one** M1 function with no user fields + snapshot test; proxy allows only listed API sections; rootless daemon keeps "privileged" inside a user namespace (ADR-015 rules 3.2, 3.7) | The proxy cannot filter request bodies. Worker compromise is total compromise anyway | M1 | Snapshot test; SP-02 |
| R-03 | Run code reaches api, postgres, worker:3002, hardhat-node (public account #0 key) or cloud metadata | M / H | No Compose network; separate daemon; host firewall by runner UID (IPv4 + IPv6); no network from Test on; IMDS v1 off; ports never published (ADR-015 rule 7; ADR-012 rule 9) | A misconfigured firewall reopens it. ASSUMPTION: rootless traffic is matched by `--uid-owner`. Laptops not covered (C-1) | M1 + Lead | SP-01, SP-08 |
| R-04 | Resource exhaustion: fork bomb, memory, disk fill, endless test | M / M | cgroup v2 limits (hosted 1 CPU / 3 GB / 256 pids / 2 GB disk / 20 min); stage timeouts; runner data on its own filesystem; kill sequence + sweeper (ADR-015 rules 3.5, 6, 10) | If the VPS stays on cgroup v1, rootless ignores limits → hosted runs must wait. Disk cap method OPEN until SP-02 | M1 | SP-02; fixture |
| R-05 | Build secrets exfiltrated or shown in logs | M / M | Secrets as per-exec `Env`, Build and Test only, never Slither or container-create; streaming masker (raw, base64, URL forms); unmasked log never stored; no network after Build (ADR-015 rule 9) | Repo code can transform a secret to beat masking, and can send it out during Build. The secret belongs to that project | M1 | Secret-echo fixture; e2e log grep |
| R-06 | Background process from Build/Test survives into a later stage and alters bytecode or Slither input | M / M | `kill -KILL -1` as `runner` between stages; artifacts extracted at **end of Build** before Test code runs; SHA-256 over stored bytes (ADR-015 rules 4.2, 11) | Repo code can still shape its own Slither inputs; the evidence describes the repo's own toolchain (ADR-021 rule 4.4) | M1 + M4 | Fixture: process surviving a stage |
| R-07 | Crafted artifact tar or JSON (symlink, `..`, huge or deep JSON) harms the worker | L / M | In-memory tar parse, regular files only, caps; zod schemas with size and depth limits; never `require` repo files (ADR-015 rule 11; ADR-021 rules 3–4) | Strict schema may reject unusual valid output (widen the schema, never bypass) | M1 | Tar and ABI fixtures |
| R-08 | GitHub checkout token leaks into the container, `.git/config`, logs or job payloads | L / H | Worker downloads tarball of the exact SHA; token scoped to one repo, `contents: read`; revoked after use; never cached (ADR-015 rule 8; ADR-018 rule 4) | Token lives in worker memory for the checkout; if revoke fails, it expires within 1 hour | M1 | Revocation test; log grep |
| R-09 | Laptop user runs an untrusted repository and it reaches the host or local services | M / M | Same container spec; docs say "a laptop install must not run repositories you do not trust" (ADR-015 rule 3.3) | **No host isolation on laptops** — accepted and documented | M1 | SP-08 (documents what is reachable) |

### Keys and signing

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-10 | Deployer key leaked (DB leak, api bug, logs) | L / M | Wallet root key only in the worker; HKDF subkeys; AES-256-GCM with row-bound AAD; decrypt per signature; no caching; never returned or logged (ADR-016 rules 1–4) | Worker RCE or host memory read exposes keys — test ETH only | M1 | Crypto unit tests; api boot test; log grep |
| R-11 | Signer used as a general signing oracle, or signs an unapproved / Sepolia-without-human run | L / H | Signer only in worker, one import path (ESLint, CI); re-reads persisted M4 gate: Approved, System → Local only, Sepolia needs Human, `main` only; creation tx only; artifact re-hashed; chain, value, gas, nonce, wallet generation checked (ADR-017 rules 1–3; ADR-022 rule 8) | A bug in **both** M2 preflight and the signer. A run rejected after its attempt passed the re-check is not recalled | M1 + M2 + M4 | One test per refusal row; architecture test |
| R-12 | Duplicate contract or nonce collision after a crash or concurrent deployments | M / M | M2 allocates nonce; per `<chainId>:<wallet>` serialization (`key_strict_fifo`); store signed bytes before broadcast; rebroadcast same bytes, never re-sign (ADR-017 rule 4; ADR-025 rule 4) | Deployments on one wallet run one at a time. ASSUMPTION: `key_strict_fifo` behaviour; a failed job may block the wallet (C-3) | M2 | Crash tests; SP-10 |
| R-13 | Root key (`.env`) lost → Sepolia wallets, RPC URLs, App secrets unrecoverable | L / M | `.env` backed up separately (password manager + sealed offline copy); documented recovery; restore drill (ADR-016 rule 2.6–2.7; ADR-012 rules 18–19) | Losing both copies loses test-ETH wallets; RPC URLs and App re-entered | Lead + M1 | Restore drill (DB + `.env` on clean machine, sign Sepolia test tx) |
| R-14 | Removed member's queued deployment still signs, or an archived project deploys | L / M | Submit job re-checks `can()` and `assertProjectActiveInTx` right before signing; archive takes `FOR UPDATE` (ADR-020 rules 5–6; ADR-025 rule 2.5) | None significant | M2 + M5 | "Removed after Deploy now" test; archive race test |

### Webhooks and GitHub

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-15 | Forged, replayed or duplicate webhook starts runs | L / M | HMAC-SHA256 on the **raw body**, constant-time compare, before parsing; unique `delivery_id` inserted in the same transaction as the run; 30-day retention (ADR-018 rules 2–3) | Replay of a delivery older than 30 days (duplicate run of an old commit at worst). Leaked webhook secret allows forged pushes | M1 | SP-03; dedup and crash tests |
| R-16 | Another organization's GitHub installation linked by a spoofed callback | L / H | OAuth user verification of `installation_id`; session-bound single-use `state`; refuse if already linked elsewhere (ADR-018 rule 1) | None significant | M1 + M5 | Spoofed-callback test |
| R-17 | Fresh public install hijacked at setup (stranger creates the GitHub App first) | L / H | One-time `CHAINOPS_SETUP_TOKEN` from `.env`; setup page off once an App exists; manifest `state` single-use, 1 h (ADR-016 rule 6) | Operator leaks `.env` | M1 | Setup-page tests |

### Authentication

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-18 | Account takeover by password guessing or reset abuse | M / M | argon2id (19 MiB, t=2, p=1); 10/min per IP; per-account back-off to 15 min, no permanent lock; hashed single-use 30-min reset tokens (PROPOSED); reset revokes all sessions (ADR-019 rules 4–6) | No MFA (LATER). Sign-up reveals that an email exists (spec AC). In-memory throttling per process | M5 | Lockout and reset tests; SP-11 |
| R-19 | CSRF or session theft | L / M | Same-origin `/api`; `__Host-` HttpOnly Secure SameSite=Lax cookie; Fetch-Metadata / Origin guard; no state change on GET; CSP (ADR-019 rules 2–3; ADR-021 rule 5.5) | Local http dev runs without `Secure` | M5 | Cross-site POST tests; cookie attribute test |
| R-20 | Invitation or verification link used by the wrong person; tokens leak via job rows or logs | M / L | Tokens hashed, single-use, expiring; created **inside** the email job (payload IDs only); invite needs matching signed-in email (ADR-019 rules 7.2, 9) | Until OQ-18, hosted email verification can't be required, so the email match trusts an unverified address (C-6) | M5 | Invite-mismatch test; job-payload grep |

### Authorization

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-21 | Cross-tenant data access by ID swap, or a route/job without a permission check | M / H | One `can()` service, default-deny; guard refuses unmarked routes; `ProjectScope` in every `WHERE`; linked IDs checked; jobs call `permissions.forJob` (ADR-020 rules 1, 6, 7; ADR-008 rule 24) | A new query that forgets the scope until review or the ID-swap test finds it. No RLS (LATER) | M5 (service) + every module (queries) | Route-enumeration test; ID-swap test per endpoint; `can()` table test |
| R-22 | Governance bypass: Owner/Admin changes wallets/policy without PM; Developer self-approves; non-PM changes approver list or "Require human approval" | L / M | Yes\* option C (writes need PM, audited role change); governance settings PM-only; `SELF_APPROVAL_DISABLED`; org roles never satisfy `run.approve` (ADR-020 rules 2–3; ADR-022 rule 5.5) | Push-run initiator matched by email may differ from the real pusher (matters only with self-approval on) | M5 + M4 | `can()` table test rows for each case |
| R-23 | Audit history edited or deleted; secrets end up in audit details | L / M | App role has `SELECT, INSERT` only on audit; trigger blocks UPDATE/DELETE; typed `details` per event; central redaction (ADR-021 rules 1–2; ADR-006 rule 7) | Migrator or DB superuser can still edit; no hash chain (LATER) | M5 + Lead | DB role test; log grep |

### Hosting and untrusted input

| ID | Risk | L / I | Mitigation (ADR) | Residual accepted | Owner | Verified by |
|---|---|---|---|---|---|---|
| R-24 | Hosted VPS abused (mining, attack traffic during Build, run floods) | M / M | Hosted sign-up = invite; 1 concurrent run; 20 runs/org/day; kill switch; per-run CPU/time limits; egress only in Build (ADR-019 rule 8; ADR-015 rules 6–7) | Up to 10 min open egress per Build. An invited user can still misuse it; response = kill switch / suspend org | M1 + M5 + Lead | Quota tests; SP-01, SP-02 |
| R-25 | SSRF via RPC URL into the VPS, Compose network or metadata | L / H | Safe RPC transport: `https:` only; private/loopback/link-local/CGNAT/ULA refused **per connection**; no redirects; caps; chain-ID check; Local URL fixed (ADR-021 rule 6; ADR-016 rule 5) | Self-hosters who enable `CHAINOPS_ALLOW_PRIVATE_RPC` (refused on hosted) | M1 | SSRF tests incl. DNS rebinding |
| R-26 | XSS or CSV formula injection from repo-derived text (names, Slither descriptions, logs) | L / M | React escaping; `dangerouslySetInnerHTML` banned; Markdown without raw HTML; ANSI stripped; one `toCsvCell()` helper; CSP (ADR-021 rule 5) | Excel edge cases after a user re-saves a CSV | M4 (findings UI) + all UI owners; M5 (CSV) | Rendering and CSV fixtures |
| R-27 | Internal ports exposed, VPS reclaimed or broken, backups leak | L / M | Only Caddy public (80/443); SSH key-only; IMDS v1 off; PAYG + $1 alert; encrypted off-site backups, key not on VPS; rebuild script + restore drill (ADR-012) | ASSUMPTION: PAYG removes idle reclaim (not stated by Oracle). Encrypted key material stays in backups after a delete until they expire (ADR-024) | Lead | `nmap` check; restore drill; budget-alert test |
| R-28 | Compromised npm/pip/Docker/Action dependency in ChainOps itself | L / H | Lockfile + frozen installs; exact pins; digests and SHAs; Dependabot security updates only (version bumps are deliberate PRs, ADR-001 rule 3); `npm audit` critical gate; secret scanning (ADR-021 rule 7; ADR-011) | Zero-day in a pinned dependency. Secret scanning free only if the repo is public (F-5 OPEN) | Lead | CI audit-gate test |
| R-29 | Single repo admin: if the lead's account is locked or unavailable, nobody can change the ruleset or settings, and lead-path PRs (CODEOWNERS) cannot merge | L / M | Accepted by the owner 4 Dec 2026 (no second admin). Lead keeps 2FA recovery codes offline; if the lead is away > 1 day, the lead temporarily adds a second CODEOWNER | Lead |

**Total: 29 risks** (R-01…R-29). Ratings change when F-1/F-2 are known (R-01, R-03, R-04, R-24 most of all).

## Week-1 spikes

A **spike** is a small throwaway experiment in week 1 of development that answers one question before real code depends on it. Each spike writes a short result note (pass/fail, measured values, what changed) into the Phase 4 spike folder. "Blocks" = work that must not merge before the spike passes.

| ID | Spike | Question it answers | Pass criteria | Owner | Blocks |
|---|---|---|---|---|---|
| SP-01 | **Sandbox network policy** | Does the per-stage network plan hold on the VPS, from inside a real run container? | Build reaches `registry.npmjs.org` and `binaries.soliditylang.org` and DNS works; after `network disconnect` nothing is reachable; in **every** stage api, postgres:5432, worker:3002, hardhat-node:8545, host ports, `169.254.169.254` and `fd00:c1::a9fe:a9fe` are refused (IPv4 and IPv6); firewall rules survive reboot; decides the Oracle DNS question (C-5) | M1 + Lead | Hosted runs; M1 stage-runner network code; hosted launch |
| SP-02 | **Rootless Docker + socket proxy on the VPS (cgroup v2)** | Can a separate rootless daemon on F-1's architecture enforce limits and stay isolated, controlled only through the proxy? | `stat -fc %T /sys/fs/cgroup` = `cgroup2fs`; `--cpus/--memory/--pids-limit` enforced (fork bomb and memory hog stopped); proxy image runs on the arch and denies BUILD/SYSTEM/IMAGES-write (403); `.env` unreadable by `chainops-runner`; per-run disk cap works (`--storage-opt size` or measured fallback); ChainVault fixture finishes within OQ-13 hosted limits | M1 + Lead | Hosted runs; M1 Docker client code; final limit values (with F-2) |
| SP-03 | **Raw-body webhook verification in NestJS** | Does NestJS 12 + Express with `rawBody: true` give the exact bytes for HMAC, with a larger limit only on the webhook route? | Real (or smee-relayed) GitHub push verifies; one changed byte → 401; push > 100 KB accepted on the webhook route; other routes keep the 100 KB default; signature check runs before any parsed field is used; response < 10 s with a cold Neon dev database | M1 | M1 webhook ingress; run triggering |
| SP-04 | **pg-boss on Neon (idle compute) and on Compose Postgres** | Do the `neon` profile timers let Neon scale to zero, and does pg-boss 12.40.1 work as the app role on PostgreSQL 18? | Neon: worker idle 24 h with `DB_PROFILE=neon` → console active time near scenario N2 (≈ 2–3 CU-h/day or less), compute shown suspending; startup during a cold start succeeds with retries. Compose PG 18: migrate step creates schema + queues as `chainops_migrator`; worker works jobs as `chainops_app` with the planned grants only; queue names with `.`, `-`, `.dead` work; SIGTERM mid-job → graceful stop | Lead (M1 queue owner) | Queue registry publication (Phase 3 list); DB grant migration; Neon dev usage rules |
| SP-05 | **solc / Hardhat / Slither on arm64** | Do runner images build and work on arm64 (and amd64) without run-time compiler downloads? | Images build for both arches in CI; Hardhat 2 and Hardhat 3 fixtures compile **offline** from the pre-warmed cache; Slither `--hardhat-ignore-compile` gives the same findings as a Slither-driven compile on ChainVault; read-only root filesystem works with a writable cache copy (else rule 5.4 falls back); timings recorded (Hardhat 2 solcjs fallback) | M1 (+ M4 for Slither) | Runner image release; ADR-015 rule 5.4 decision; M4 scan stage |
| SP-06 | **Drizzle 0.45 migration workflow with parallel branches** | Does "one migration PR at a time; rebase and regenerate" catch every conflict before merge? | Two branches each add a migration; after the first merges, the second fails `drizzle-kit check` (or the "No schema changes" check) until regenerated; regenerated migration applies on a DB that already has the first; a stale (older-timestamp) migration is shown to be **skipped** if not regenerated, proving why the rule exists; CI catches it | Lead | All module migrations; CI migration jobs |
| SP-07 | **In-transaction pg-boss send with a Drizzle tx** | Does `boss.send(..., { db: fromDrizzle(tx, sql) })` commit and roll back together with Drizzle writes? | Rollback → neither the domain row nor the job exists; commit → both exist; works as the app role; works with `FOR UPDATE SKIP LOCKED` in the same transaction; audit + domain row + job in one transaction succeed or fail together | Lead (M1 queue owner) | Outbox pattern in every module; webhook ingress (R-15); deployment request (R-14) |
| SP-08 | **Laptop Docker Desktop reachability** | On a laptop, what can a Build-stage run container reach? | Documented result for Docker Desktop (Windows/macOS) and Docker Engine (Linux): reachability of `host.docker.internal`, `127.0.0.1`-published postgres, api, hardhat-node; result decides the C-1 fix (doc note vs dev-port change) | M1 | Local setup docs (Phase 4); C-1 resolution |
| SP-09 | **Malicious-repo fixture end-to-end** | Does a hostile repository get stopped at every isolation point? | Fixture tries: Docker socket path and TCP API, metadata, hardhat-node, postgres, fork bomb, disk fill, background process across stages, secret echo, symlinked artifact, oversized Slither JSON → each denied or ends as Execution error; no secret in stored logs; host and other runs untouched | M1 | Opening hosted to invited users |
| SP-10 | **pg-boss per-wallet serialization (`key_strict_fifo`)** | Does a failed, retrying or active submit job block later jobs for the same `<chainId>:<wallet>` key, and how is a block cleared? | Two jobs, same key → strictly sequential; different keys → parallel; behaviour of a failed job (`retryLimit` 0) recorded; agreed fix for C-3 shown working (business refusal completes the job, wallet not blocked) | M2 | M2 submit job; Local multi-project deployments |
| SP-11 | **argon2id cost on the VPS** | Is argon2id (19 MiB, t=2, p=1) fast enough on the hosted shape? | `@node-rs/argon2` prebuild loads on F-1's arch; ≤ ~0.5 s per hash at 1 CPU; 10 parallel sign-ins do not starve a running build | M5 | Hosted sign-in; parameter confirmation |

**Total: 11 spikes.** The seven required by the brief are SP-01…SP-07. SP-08…SP-11 cover risks R-09, R-01/R-03 (end to end), R-12 and R-18.

### Spike dependencies on open facts
- SP-01, SP-02, SP-05 (arm64 half), SP-11 need **F-1/F-2** (VPS access, architecture, kernel, shape). If F-1 is amd64, SP-05's arm64 half still runs in CI (images stay multi-arch).
- SP-03 needs a GitHub App on a test account and a smee channel; hosted webhook testing also needs **F-6** (`<HOSTED_DOMAIN>`).
- SP-04 (Neon half) needs a Neon project `<NEON_PROJECT_TEAM_DEV>`.
