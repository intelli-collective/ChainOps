# Spikes — SP-01 … SP-11 (tickets T-SP-01 … T-SP-11)

**Purpose:** turn the 11 week-1 spikes of `05-Security/Risk-List.md` into time-boxed tickets with clear pass/fail and a fallback.
**Read with:** `05-Security/Risk-List.md` (risks R-01…R-28, spike table), the ADR named per spike, `07-Development-Plan/Deferred-Decisions/`.
Labels: **DECIDED** (cited) · **PROPOSED** (this file: time-boxes, steps, sprint, fallbacks unless an ADR states them) · **ASSUMPTION** · **OPEN**.

Terms: **Spike** = a small throwaway experiment that answers one question before real code depends on it. Spike code is **not merged** into `apps/` or `packages/`; only the result note is (PROPOSED: `docs/predev/07-Development-Plan/Spike-Results/SP-xx.md`, commit `docs(<scope>): record SP-xx result`). **Time-box** = the most time allowed; when it runs out, record what is known and apply the fallback. **F-1/F-2** = VPS architecture/kernel and shape facts, still OPEN (Risk-List).

## Summary and timing (PROPOSED)

| Ticket | Spike | Who (suggested) | Time-box | Sprint | Blocks |
|---|---|---|---|---|---|
| T-SP-07 | In-transaction pg-boss send with a Drizzle tx | Lead (M1) | ½ day | **S1 — must** | outbox in every module |
| T-SP-06 | Drizzle migration workflow with parallel branches | Lead (M1) | ½ day | **S1 — must** | every module's first migration |
| T-SP-04a | pg-boss on Compose PostgreSQL 18 (app/migrator roles) | Lead (M1) | ½ day | **S1 — must** | queue registry, DB grants |
| T-SP-03 | Raw-body webhook verification in NestJS | M1 | ½ day | **S1 — must** | push → run |
| T-SP-05a | Runner image: Hardhat + Slither offline on amd64 (laptop) | M1 (+ M4) | 1 day | **S1 — must** | run stages, M4 scan stage |
| T-SP-10 | pg-boss per-wallet serialization (`key_strict_fifo`) | M2 | ½ day | **S1 — must** | M2 submit job (S2 core) |
| T-SP-08 | Laptop Docker Desktop reachability | M1 | ½ day | S2 | local setup docs, G2-02 note |
| T-SP-04b | pg-boss on Neon (idle compute) | Lead (M1) | ½ day (+24 h idle wait) | S2 | Neon dev usage rules |
| T-SP-05b | Runner image on arm64 (CI native runner) | M1 (+ M4) | ½ day | S2–S3 | hosted runs on Ampere |
| T-SP-11 | argon2id cost on the VPS | M5 | ½ day | S3 (needs VPS) | hosted sign-in |
| T-SP-01 | Sandbox network policy on the VPS | M1 + Lead | 1 day | S3 (needs VPS) | hosted runs |
| T-SP-02 | Rootless Docker + socket proxy (cgroup v2) on the VPS | M1 + Lead | 1 day | S3 (needs VPS) | hosted runs, limit values |
| T-SP-09 | Malicious-repo fixture end to end | M1 | 1 day | S3 (after SP-01/02) | opening hosted to invited users |

SP-04 and SP-05 are split into a localhost half (needed for the core flow) and a Neon/arm64 half (needed later). **Sprint-1 must-finish: SP-03, SP-04a, SP-05a, SP-06, SP-07, SP-10** — the core flow on localhost (push → … → audit) depends on each of them. SP-01, SP-02, SP-09, SP-11 need F-1/F-2 (VPS access) and do not block `v0.1.0`.

---

## SP-01 — Sandbox network policy (T-SP-01)
- **Question:** does the per-stage network plan hold on the VPS from inside a real run container?
- **Why:** R-03 (run code reaches api/postgres/worker/hardhat-node/metadata), R-24 (abuse), ADR-029 R-23 (Oracle DNS on 169.254.169.254).
- **Time-box:** 1 day. **Who:** M1 + Lead.
- **Steps:** 1) Bring up the hosted Compose plus the rootless run daemon on the VPS. 2) Start a Build-stage container; `curl` `registry.npmjs.org` and `binaries.soliditylang.org`; resolve DNS. 3) `network disconnect`; repeat → all refused. 4) In every stage try api, `postgres:5432`, `worker:3002`, `hardhat-node:8545`, host ports, `169.254.169.254`, `fd00:c1::a9fe:a9fe` (IPv4 and IPv6). 5) Reboot; repeat step 4.
- **Pass:** Build reaches the two registries and DNS works; after disconnect nothing is reachable; every platform/metadata target refused in every stage; rules survive reboot; DNS choice recorded (resolver port 53 only, or public resolver).
- **Fail:** any target reachable, or rules lost after reboot.
- **Confirms:** ADR-015 rule 7 (network per stage), ADR-012 rule 9, ADR-029 R-23.
- **If it fails:** hosted runs stay off (`CHAINOPS_RUNS_ENABLED=false` on hosted) until fixed; localhost demo is unaffected. Firewall design changes go to the lead as an ADR-015 amendment.

## SP-02 — Rootless Docker + socket proxy on the VPS (T-SP-02)
- **Question:** can a separate rootless daemon on the VPS enforce limits and stay isolated, controlled only through the proxy?
- **Why:** R-01 (container escape), R-02 (privileged container via proxy), R-04 (resource exhaustion).
- **Time-box:** 1 day. **Who:** M1 + Lead.
- **Steps:** 1) `stat -fc %T /sys/fs/cgroup`. 2) Install the rootless daemon as `chainops-runner`; start `tecnativa/docker-socket-proxy` for it. 3) Run a fork bomb and a memory hog with `--cpus/--memory/--pids-limit`. 4) Call BUILD/SYSTEM/IMAGES-write through the proxy. 5) Try reading `.env` as `chainops-runner`. 6) Try `--storage-opt size`, else measure a fallback. 7) Run the ChainVault fixture under hosted limits.
- **Pass:** `cgroup2fs`; limits enforced; proxy returns 403 on the denied sections; `.env` unreadable; a per-run disk cap works; ChainVault finishes within OQ-13 hosted limits.
- **Fail:** cgroup v1, limits ignored, proxy image missing for the arch, or disk cap impossible.
- **Confirms:** ADR-015 rules 3 (3.2 proxy sections), 6 (limits), 6.3 (disk).
- **If it fails:** hosted runs must wait (Risk-List R-04: rootless on cgroup v1 ignores limits); disk cap uses the measured fallback; final limit values set with F-2.

## SP-03 — Raw-body webhook verification in NestJS (T-SP-03)
- **Question:** does NestJS 12 + Express with `rawBody: true` give the exact bytes for HMAC, with a larger body limit only on the webhook route?
- **Why:** R-15 (forged or replayed webhook starts runs).
- **Time-box:** ½ day. **Who:** M1.
- **Steps:** 1) Minimal Nest app with `NestFactory.create(AppModule, { rawBody: true })`. 2) Webhook route computes HMAC-SHA256 over `req.rawBody`, `timingSafeEqual` with `X-Hub-Signature-256`, before reading any parsed field. 3) Send a real (smee-relayed) GitHub push from a test App. 4) Change one byte → expect 401. 5) Send > 100 KB to the webhook route and to another route. 6) Time the response against a cold Neon dev DB.
- **Pass:** real push verifies; one changed byte → 401; > 100 KB accepted on the webhook route only; others keep 100 KB; response < 10 s cold.
- **Fail:** raw bytes differ from what GitHub signed, or the larger limit leaks to all routes.
- **Confirms:** ADR-018 rule 2; Repository-Structure `main.ts` (`rawBody: true`).
- **If it fails:** ASSUMPTION fallback — a route-scoped raw body parser (Express `raw` middleware) registered for the webhook path only; record the exact setup in the result note.

## SP-04 — pg-boss on Compose PostgreSQL 18 (T-SP-04a) and on Neon (T-SP-04b)
- **Question:** does pg-boss 12 work as the app role on PostgreSQL 18 with schema created by the migrate step, and does the `neon` profile let Neon scale to zero?
- **Why:** R-21/R-23 depend on correct roles; Neon CU-hour budget (ADR-008 scenario N2/N5).
- **Time-box:** ½ day each (04b adds a 24 h idle wait). **Who:** Lead (M1 queue owner).
- **Steps (04a):** 1) Migrate step as `chainops_migrator` creates the pg-boss schema and queues. 2) Worker starts pg-boss with `migrate: false, createSchema: false` as `chainops_app`. 3) Send/work jobs on names with `.`, `-` and `.dead`. 4) SIGTERM mid-job → graceful stop.
  **Steps (04b):** 1) Worker idle 24 h with `DB_PROFILE=neon`. 2) Read Neon active time; check compute suspends. 3) Start during a cold start; retries succeed. 4) `DB_PROFILE=standard` with a Neon URL → app refuses (JOB-20).
- **Pass:** 04a — all steps work with only the planned grants; 04b — active time near scenario N2 (≈ 2–3 CU-h/day or less) and suspend visible.
- **Fail:** the app role needs extra grants; names rejected; Neon never suspends.
- **Confirms:** ADR-006 rule 8 and DB-39 (migrate step installs pg-boss), ADR-008 rules 8–11a, JOB-19/20.
- **If it fails:** 04a — add the missing grants in a `--custom` migration (lead approves). 04b — team dev uses Compose PostgreSQL only; Neon stays a demo option with the worker stopped.

## SP-05 — solc / Hardhat / Slither runner image (T-SP-05a amd64/laptop, T-SP-05b arm64)
- **Question:** do runner images build and work without run-time compiler downloads, on amd64 now and arm64 for hosting?
- **Why:** R-01/R-06 (offline, read-only toolchain), core flow stages Build/Test/Slither.
- **Time-box:** 05a 1 day, 05b ½ day. **Who:** M1 (+ M4 for Slither).
- **Steps:** 1) Build `docker/runner` with `NODE_MAJOR=24`, pinned Hardhat and Slither, pre-warmed solc cache. 2) Compile Hardhat 2 and Hardhat 3 fixtures **offline**. 3) Run Slither with `--hardhat-ignore-compile` and compare with a Slither-driven compile on ChainVault. 4) Run with a read-only root filesystem and a writable cache copy. 5) Record timings. 6) (05b) Build the same on a native arm64 CI runner.
- **Pass:** offline compile works; same Slither findings both ways; read-only root works; both arches build (05b).
- **Fail:** compiler download needed at run time, findings differ, or read-only root breaks tools.
- **Confirms:** ADR-015 rule 5.4 (pre-warmed cache, read-only root), ADR-011 rule 11 (multi-arch), ADR-001 rule 13.
- **If it fails:** ADR-015 rule 5.4 fallback (writable root for the toolchain path); Hardhat 2 uses the solcjs fallback; if findings differ, Slither compiles itself (slower) and M4 records it.

## SP-06 — Drizzle migration workflow with parallel branches (T-SP-06)
- **Question:** does "one migration PR at a time; rebase and regenerate" catch every conflict before merge?
- **Why:** broken `main` from two migrations (Risk-List SP-06; DB-31).
- **Time-box:** ½ day. **Who:** Lead.
- **Steps:** 1) Two branches each add a table and run `pnpm db:generate`. 2) Merge the first. 3) Rebase the second → `drizzle-kit check` / "no schema changes" check must fail. 4) Delete and regenerate → applies on a DB that has the first. 5) Show that an un-regenerated older-timestamp migration is skipped. 6) Confirm the CI `migrations-check` job catches it.
- **Pass:** steps 3–6 behave as described.
- **Fail:** the stale migration passes CI.
- **Confirms:** ADR-004 rule 5, DB-29…32, ADR-030 rule 6.4.
- **If it fails:** add a CI step comparing journal order with `main` (lead), and a `migration` label so only one such PR is open at a time.

## SP-07 — In-transaction pg-boss send with a Drizzle tx (T-SP-07)
- **Question:** does `boss.send(..., { db: <adapter over the Drizzle tx> })` commit and roll back together with Drizzle writes?
- **Why:** R-14, R-15 and every "change + audit + job in one transaction" rule (JOB-06, DB-16).
- **Time-box:** ½ day. **Who:** Lead.
- **Steps:** 1) In one Drizzle transaction: insert a row, write an audit row, send a job through the adapter. 2) Throw → nothing exists. 3) Commit → all three exist. 4) Repeat as the app role and with `FOR UPDATE SKIP LOCKED` in the same transaction.
- **Pass:** all-or-nothing in every case.
- **Fail:** the job survives a rollback, or the adapter cannot reuse the transaction's connection.
- **Confirms:** ADR-008 rule 19 (`…InTx`), ADR-002 rule 6, JOB-06/07.
- **If it fails:** stop and ask the lead — a fallback (own outbox table drained by the worker) changes ADR-008 and needs an ADR amendment.

## SP-08 — Laptop Docker Desktop reachability (T-SP-08)
- **Question:** on a laptop, what can a Build-stage run container reach?
- **Why:** R-09 (laptop isolation), ADR-029 R-22 / Gate 2 G2-02 (accepted risk on laptops).
- **Time-box:** ½ day. **Who:** M1 (one Windows, one macOS or Linux laptop).
- **Steps:** From a Build container through the socket proxy: try `host.docker.internal`, `127.0.0.1`-published postgres, api, hardhat-node; record per OS.
- **Pass:** a documented table per OS (this spike documents; it cannot "fail" the design).
- **Confirms:** ADR-015 rule 3.3, SET-03/SET-03a.
- **If something unexpected is reachable:** add it to the laptop warning in Local-Setup; consider binding dev ports differently (lead decides).

## SP-09 — Malicious-repo fixture end to end (T-SP-09)
- **Question:** is a hostile repository stopped at every isolation point?
- **Why:** R-01…R-07 together.
- **Time-box:** 1 day. **Who:** M1.
- **Steps:** one fixture repo tries: Docker socket path and TCP API, metadata, hardhat-node, postgres, fork bomb, disk fill, background process across stages, secret echo, symlinked artifact, oversized Slither JSON.
- **Pass:** each attempt is denied or ends as Execution error; no secret in stored logs; host and other runs untouched.
- **Fail:** any attempt succeeds.
- **Confirms:** ADR-015 (rules 3–11), ADR-021 rules 3–4.
- **If it fails:** do not open hosted to invited users; fix the failing control first (M1), re-run.

## SP-10 — pg-boss per-wallet serialization (T-SP-10)
- **Question:** does a failed, retrying or active submit job block later jobs on the same `<chainId>:<wallet>` key, and how is a block cleared?
- **Why:** R-12 (duplicate contract or nonce collision), ADR-029 R-16.
- **Time-box:** ½ day. **Who:** M2.
- **Steps:** 1) Queue with `key_strict_fifo`; two jobs same key → order; different keys → parallel. 2) A job that fails with `retryLimit` 0 → record behaviour. 3) A business refusal that **completes** the job → next job runs.
- **Pass:** strictly sequential per key, parallel across keys, refusal does not block.
- **Fail:** a completed or refused job still blocks, or ordering is not strict.
- **Confirms:** ADR-017 rule 4, ADR-025 rule 4, ADR-029 R-16.
- **If it fails:** ASSUMPTION fallback — serialize in the handler with a PostgreSQL transaction-level advisory lock on the wallet key; needs an ADR-017 amendment (stop and ask the lead).

## SP-11 — argon2id cost on the VPS (T-SP-11)
- **Question:** is argon2id (19 MiB, t=2, p=1) fast enough on the hosted shape?
- **Why:** R-18 (password guessing), hosted availability.
- **Time-box:** ½ day. **Who:** M5.
- **Steps:** 1) Load `@node-rs/argon2` prebuild on F-1's arch. 2) Time one hash at 1 CPU. 3) 10 parallel sign-ins while a build runs.
- **Pass:** prebuild loads; ≤ ~0.5 s per hash; builds not starved.
- **Fail:** no prebuild, or hashes far slower.
- **Confirms:** ADR-019 rule 4.
- **If it fails:** keep the parameters and limit concurrent hashing (queue sign-ins); lowering parameters needs an ADR-019 change (stop and ask).

## Not a numbered spike
- ADR-011 rule 9 spike item — whether a `pull_request_review`-triggered check updates the required status on the head commit — is verified inside the CI ticket T-P-003.
- ADR-008 rule 12 item — create and work all 21 queues — is part of T-SP-04a step 3.
