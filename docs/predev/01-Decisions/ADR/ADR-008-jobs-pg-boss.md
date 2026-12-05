# ADR-008 — Jobs: pg-boss, polling budget, queues, retries, in-transaction enqueue, correlation, job authorization

Status: Accepted (owner, 2026-12-03, Gate 1) — routine items accepted with the recommendation [Gate1 routine, IMP-X-037…043, IMP-C-002, IMP-C-030]. Accepted with OPEN parts: (a) the `neon` profile values are ASSUMPTIONS until the week-1 pg-boss spike measures Neon active time; (b) runtime confirmation that pg-boss accepts our queue names (spike item, see rule 12). **Amended by the lead (5 Dec 2026, #99):** rules 7 and 8, built-in pg-boss cron is off on both profiles (SP-04a narrower grants).

Terms used here:
- **pg-boss**: a Node.js job-queue library that stores jobs as rows in PostgreSQL. Queue = PostgreSQL + pg-boss, owned by M1 (DECIDED, master prompt §1.3).
- **Job**: one unit of background work, stored as a row and processed by the worker.
- **Producer / worker**: the producer inserts jobs; the worker process fetches and runs them.
- **Polling**: the worker asking the database "any new jobs?" on a timer. Every poll is a query.
- **Nudge**: a direct internal HTTP call from `api` to `worker` saying "a job was just added to queue X, fetch now".
- **Outbox**: writing "work to do later" in the same database transaction as the business change, so neither can be lost alone.
- **Dead-letter queue**: a queue that receives jobs that failed all retries, so they are visible instead of lost.
- **CU-hour** (Neon): compute units × hours the Neon database is awake. Neon Free gives 100 per project per month.
- **DB profile**: `DB_PROFILE=neon|standard`, chosen per install, which selects timer values (Gate1 OQ-04).

## Context
- FR-M1-072…076, NFR-008 (retries, leases, unique job keys; no duplicate runs or deployments), BR-011, BR-019 (never blind-retry a broadcast), DEC-M1-001, DEC-M1-014, DEC-M5-009, DEC-M5-011, FR-M5-069 (notifications use M1's queue), NFR-018, INT-002/003/004, XMOD-001.
- Gate 1: hosted instance uses Compose `postgres` (PostgreSQL 18) on the VPS; Neon Free is for team dev/demo only, in separate Neon projects; one `DATABASE_URL` plus `DB_PROFILE=neon|standard`; no keep-alive job [Gate1 OQ-04, 2026-12-03]. Watchers are a loop inside the worker, **not** pg-boss jobs; pg-boss only starts, stops and recovers them [Gate1 OQ-05; RCR-02]. Email is sent as a pg-boss job [Gate1 OQ-18 safe default]. Wallet generation is a worker job [Gate1 OQ-15]. Drizzle 0.45.x is the ORM [Gate1 OQ-03].
- Neon Free facts: 100 CU-hours per project per month; compute suspends after 5 minutes without active queries and cannot be turned off; when CU-hours run out, compute is suspended for the rest of the month; open idle connections do not keep it awake.
- pg-boss 12.40.1 facts (package source): Node ≥ 22.12; default schema `pgboss`; default worker polling 2 s (minimum 0.5 s); supervise, monitor and queue-cache timers 60 s (maximum 24 h); instance heartbeat 30 s (1–3600 s); cron monitor 30 s (1–45 s); flow 5 s; `useListenNotify` default off; `notifyWorker(workerId)` exists; `send()`/`publish()` accept `{ db }` to insert inside the caller's transaction, with a `fromDrizzle(tx, sql)` adapter; queue names must match `/^[\w.\-/]+$/`.

## Decision

### A. Setup (IMP-X-037, IMP-C-030)
1. Pin `pg-boss` **12.40.1** exactly. Schema `pgboss`. Drizzle never manages or diffs that schema (ADR-004).
2. **One `PgBoss` instance per process**, created only inside M1's `QueueService` (`apps/api/src/platform/queue/`, owned by M1). No other file imports `pg-boss`.
3. **Migrate step** (one-shot, role `chainops_migrator`, ADR-006 rules 7–8): starts pg-boss with `migrate: true`, installs or upgrades the `pgboss` schema, creates or updates every queue and its dead-letter queue from the queue registry in `packages/contracts/src/jobs/` (each queue: name, payload schema, options, owning module), then stops. No `partition: true` queues in MVP.
   **Worker process** (role `chainops_app`): `migrate: false`, `createSchema: false`, `supervise: true`; registers handlers; refuses to start if a registry queue is missing (run the migrate step).
4. **API process**: producer only — `migrate: false`, `supervise: false`, `schedule: false`, never calls `work()`.
5. Modules register handlers through `QueueService.register(queueName, handler)`; they never create queues or instances. A module owns the handlers and payload schemas of its own queues; M1 owns the mechanism.
6. **Shutdown**: on SIGTERM, stop HTTP intake, then `boss.stop({ graceful: true, timeout: 30000 })`. Compose `stop_grace_period: 45s` for `api` and `worker`. Long jobs (pipeline runs) use pg-boss heartbeats (`heartbeatSeconds`, minimum 10) so an interrupted job is detected and reconciled.
7. **Periodic work** (sweeps, cleanup of expired idempotency keys, watcher recovery) is registered with `QueueService.every(name, intervalSeconds, handler)`. The wrapper runs it with in-process timers in the worker, never pg-boss cron (amended 5 Dec 2026): in `standard` one timer per task; in `neon` one timer that fires all due tasks **at the same moment** (rule 10). Modules never call `boss.schedule()` directly.

### B. Polling budget per DB profile (IMP-X-038)
8. Values (ASSUMPTIONS to confirm in the week-1 spike):

| pg-boss 12.40.1 setting | pg-boss default | `standard` (Compose Postgres: local, CI, hosted, self-host) | `neon` (Neon Free dev/demo) |
|---|---|---|---|
| `pollingIntervalSeconds` (per queue) | 2 | 2 for `m1.*` and `m2.*` queues; 5 for others | 86 400 (backstop only) — jobs are fetched by nudge or by the aligned hourly sweep |
| `useListenNotify` | off | off | off (its listener heartbeat runs every 10 s and would keep Neon awake) |
| Nudge from `api` to `worker` after commit | — | on | on |
| `superviseIntervalSeconds` | 60 | 60 | 3600 |
| `monitorIntervalSeconds` | 60 | 60 | 3600 |
| `queueCacheIntervalSeconds` | 60 | 60 | 3600 |
| `maintenanceIntervalSeconds` | 86 400 | 86 400 | 86 400 |
| `instanceHeartbeatSeconds` | 30 | 30 | 3600 (maximum allowed) |
| `flowIntervalSeconds` | 5 | 5 | 3600 (flows not used in MVP) |
| `bamIntervalSeconds` | 60 | 60 | 3600 |
| `schedule` (pg-boss cron; its monitor runs every ≤ 45 s) | true | **false** (amended 5 Dec 2026) — periodic work runs from the worker's in-process timers | **false** — periodic work runs from the worker's hourly in-process sweep |
| `persistQueueStats` | false | false | false |
| Readiness DB ping (ADR-009) | — | at most every 10 s | at most every 10 min, only when called |

9. **Nudge**: after the transaction that inserted a job commits, the API calls `POST http://worker:3002/internal/queue/nudge` with `{ "queue": "<name>" }`. The worker calls `boss.notifyWorker(workerId)` for that queue. The internal port 3002 is never published by Compose or Caddy. A lost nudge only delays the job until the next sweep (`neon`) or poll (`standard`).
10. **Aligned sweep (`neon` only)**: once an hour the worker's timer nudges every registered queue and runs due periodic tasks together, so the database wakes once, not once per queue. Without alignment, ~15 queues polling hourly at different offsets would keep Neon awake almost all the time.
11. The watcher loop (ADR-023) does not use pg-boss polling. It polls the RPC in memory and writes only on events and checkpoints (at most every 30 minutes) [Gate1 OQ-05].

**Monthly Neon compute-hour estimate for team dev usage** (ASSUMPTIONS: compute fixed at 0.25 CU by setting autoscaling max to 0.25; month = 730 h; "awake" = any query in the last 5 minutes; team active ~6 h/day; each member's laptop and CI use Compose/Testcontainers Postgres, not Neon):

| # | Scenario (one Neon project each) | Awake h/month | CU-h/month | vs 100 CU-h |
|---|---|---|---|---|
| N1 | Shared dev project, `neon` profile; api+worker connected to Neon only during team sessions | ~180 + ~8 (5-min tails) ≈ 188 | ~47 | Fits (47 %) |
| N2 | N1, but the worker left running 24/7; hourly wake-ups aligned (1–2 per idle hour) | ~188 + 45…90 ≈ 233…278 | ~58…70 | Fits (58–70 %) |
| N3 | N2 with timers **not** aligned (one wake per queue per hour) | ~730 | ~182 | **Exceeded** around day 16 |
| N4 | N2 + one watcher loop running all month (checkpoint every 30 min → ~2 wakes per idle hour) | ~188 + ~240 ≈ 430 | ~107 | **Exceeded** around day 28 |
| N5 | Same app accidentally run with `DB_PROFILE=standard` against Neon | 730 | 182.5 | **Exceeded** around day 16 |
| N6 | Separate demo project: ~4 demos × 3 h per month | ~13 | ~3 | Fits |
| N7 | Laptops and CI on Compose/Testcontainers Postgres | 0 on Neon | 0 | — |

Rules that follow (PROPOSED by this ADR):
- 11a. The app refuses to start with `DB_PROFILE=standard` when `DATABASE_URL`'s host ends in `.neon.tech` (prevents N5). ASSUMPTION: Neon hostnames end in `neon.tech`; check in the spike.
- 11b. On the shared Neon dev project, stop the worker when nobody is working (`docker compose stop worker`) until the spike shows N2 behaviour; do not leave a watcher running for days (N4). Long watcher tests use Compose Postgres.
- 11c. Read real usage from the Neon console at the end of week 2 and adjust.

### C. Queue naming and payloads (IMP-X-039, IMP-C-030)
12. **Queue name = `<module>.<verb-noun>`**, lowercase, kebab-case after the dot. `<module>` is `m1`…`m5` or `platform`. Examples (illustrative; the binding list is Phase 3 `04-Contracts/Jobs-and-Events.md`): `m1.execute-run`, `m1.sweep-orphan-containers`, `m1.generate-wallet`, `m2.submit-deployment`, `m2.confirm-deployment`, `m3.start-watcher`, `m3.stop-watcher`, `m3.recover-watchers`, `m5.deliver-notification`, `m5.send-email`. The dead-letter queue of `x` is `x.dead`. pg-boss 12.40.1 accepts letters, digits, `_`, `.`, `-`, `/` (source regex `/^[\w.\-/]+$/`); **spike item**: create and work a queue with these names on PostgreSQL 18 before Phase 3 publishes the list. Fallback separator: `_`.
13. **Payload** = IDs only plus an envelope, validated by a Zod schema in `packages/contracts/src/jobs/`:
    `{ v: 1, correlationId, actor: { kind: 'user', userId } | { kind: 'system', component }, orgId, projectId?, ...entityIds }`.
    Never secrets, never RPC URLs, never copied state such as "approved: true". A breaking payload change bumps `v` (consumer handles both) or creates a new queue.

### D. Retries, expiry, retention, dead letters (IMP-X-040)
14. Defaults for every queue (a queue may override with a written reason in the registry):
    `retryLimit` 3, `retryBackoff` true, `retryDelay` 5 s, `retryDelayMax` 300 s, `expireInSeconds` 900, `deleteAfterSeconds` 7 days, `deadLetter` `<name>.dead`.
15. Pipeline runs: `m1.execute-run` uses `expireInSeconds` = whole-run limit + 10 min margin (hosted 20 + 10 min, local 30 + 10 min; ADR-015) and heartbeats. The queue may retry up to 3 times **before** a run is Running; once Running, no automatic retry [Gate1 OQ-13].
16. Chain effects: `m2.submit-deployment` has `retryLimit` 0. M2 reconciles instead of retrying (BR-019; ADR-017/025).
17. Non-retryable errors (validation, permission denied, archived project, not found in scope) are thrown as `NonRetryableJobError`; the wrapper marks the job failed with no retry. **Exception (lead, 3 Dec):** an expected domain refusal that the handler has already recorded as a business outcome (e.g. M2 "Blocked before signing", ADR-017/025) **completes** the job normally. It is not a job failure, so it never blocks a `key_strict_fifo` queue (ADR-017 rule 4.3). Only technical failures mark the job failed.
18. Dead-letter queues have no handler. A script `pnpm jobs:dead` lists them; the worker logs `job.dead_lettered` at `warn`. The pg-boss dashboard is never exposed publicly (if used, only through an SSH tunnel).

### E. In-transaction enqueue = outbox (IMP-X-042, IMP-C-002)
19. **Shared transaction handle.** A cross-module write that must commit with the caller takes an explicit `tx: Tx` as its **first** parameter and its name ends in `InTx` (for example `recordAuditInTx(tx, ctx, event)`). `Tx` is the Drizzle transaction type exported from `apps/api/src/platform/db`. No hidden transactions through async-local storage. Reads may take an optional `tx`. Parameter order is `(tx, ctx, input)`, as in ADR-002 rule 8.
20. **pg-boss is the outbox.** In one transaction: domain rows + `AuditService.recordInTx(tx, …)` + `QueueService.sendInTx(tx, queue, payload, options)`. `sendInTx` calls `boss.send(queue, payload, { ...options, db: fromDrizzle(tx, sql) })`. There is no separate outbox table.
21. If the audit insert fails, the business change fails (audit is mandatory evidence; DEC-M5-011 coupling, see ADR-021).
22. Never "fire and forget after commit" for work that must happen. The nudge (rule 9) is only a speed-up, never the delivery.
23. Consumers are idempotent: they dedupe by business keys or `singletonKey` (for example `singletonKey: <deploymentId>`), because pg-boss delivers at least once.

### F. Job authorization re-checks (IMP-X-041)
24. Every handler starts with `const ctx = await permissions.forJob(payload)` (M5 permission service, ADR-020). It reloads the actor's current memberships, re-checks the action (or the documented system action for `kind: 'system'`), checks the project is not archived (except jobs that implement archive/restore), and verifies every payload ID belongs to `payload.projectId`.
25. Handlers never trust payload flags; they re-read state (for example the signer re-reads the persisted approval, ADR-017).

### G. Correlation IDs (IMP-X-043)
26. The `api` accepts `X-Request-Id` from Caddy or creates a UUIDv7. It is kept in request context (`nestjs-cls`), written to every log line, returned in Problem Details as `correlationId` (ADR-007), copied into every job envelope `correlationId`, into audit `details.correlationId`, and onto run containers as a label. Handlers restore it into their context; child jobs inherit it.

Accepts: IMP-X-037, IMP-X-038, IMP-X-039, IMP-X-040, IMP-X-041, IMP-X-042, IMP-X-043, IMP-C-002, IMP-C-030

## Options considered
- Each module creates its own pg-boss instance: multiplies polling, connections and maintenance timers.
- pg-boss defaults everywhere: keeps Neon awake 24/7 (N5) and exhausts 100 CU-h mid-month.
- `neon` values everywhere: slow and pointless on Compose Postgres.
- `useListenNotify` on: faster pick-up, but its 10-second listener heartbeat defeats scale-to-zero on Neon and it needs a session connection; nudge + polling is one simpler path for both profiles.
- Separate outbox table + relay job: textbook, but duplicates what pg-boss's in-transaction insert already gives.
- Send after commit: loses notifications and jobs on a crash.
- Implicit transactions through async-local storage: hides which calls are inside a transaction.
- Trust the API's check at enqueue time: a removed member's queued job would still run (violates Shared-Services rule).
- Queue names `<module>.<aggregate>.<action>` (discovery proposal): replaced by the Gate 1 brief's `<module>.<verb-noun>` form.

## Consequences
- Positive: one place sets polling cost, names, retries and transactions; jobs and business rows commit together; one correlation ID follows push → run → approval → deploy → Registry → watcher → alert → notification.
- Negative: on `neon`, a lost nudge can delay a job up to one hour (acceptable for dev/demo). Handlers cost one or two extra queries for re-authorization.
- The `pgboss` schema is owned by `chainops_migrator`; the app role gets only the DML/`EXECUTE` rights pg-boss needs (ADR-006 rule 8; exact grants confirmed in the spike).
- Follow-ups: Phase 3 queue list and payloads (`Jobs-and-Events.md`); week-1 **pg-boss spike** (see Verification); M3 confirms watcher start/stop queue names in ADR-023.

## Security notes
- The nudge endpoint is internal-only (Compose network); it carries only a queue name and cannot run arbitrary jobs.
- Payloads contain IDs only, so job tables and logs never hold secrets.
- Re-authorization in every handler stops stale permissions; system actors are limited to documented components (ADR-020).

## Verification (week-1 pg-boss spike, PostgreSQL 18 and Neon)
1. `sendInTx` then roll back → the job does not exist; commit → it exists.
2. Queue names with `.` and `-` (and `.dead`) are created, sent and worked.
3. With `DB_PROFILE=neon` and the worker idle for 24 h, Neon's console shows the active time; compare with N2.
4. Startup during a Neon cold start succeeds with connection retries (ADR-006).
5. SIGTERM during a job → graceful stop, then the job is retried or reconciled.
6. Unit test: every queue in the registry has a payload schema, a dead-letter queue, and an owner module.

## Sources
- pg-boss 12.40.1 package source (`dist/attorney.js` defaults, limits and `assertObjectName` regex; `dist/types.d.ts` options `heartbeatSeconds`, `deadLetter`, `retryDelayMax`, `singletonKey`, `persistQueueStats`; `dist/index.d.ts` `notifyWorker`, `fromDrizzle`; `dist/adapters/drizzle.d.ts` example `boss.send('my-queue', data, { db: fromDrizzle(tx, sql) })`; `package.json` engines node ≥ 22.12.0) — https://www.npmjs.com/package/pg-boss (checked 2026-12-02, re-checked 2026-12-03).
- Neon Free plan (100 CU-hours per project per month; suspend after 5 min; suspended for the rest of the period when exhausted) — https://neon.com/pricing and https://neon.com/docs/introduction/compute-lifecycle (checked 2026-12-02).
- nestjs-cls 7.1.0 (npm, checked 2026-12-02).
- Discovery: `P1-Platform-and-Data.md` IMP-X-027, IMP-X-037…043, IMP-D-024/025; `P1-Contracts.md` IMP-C-001, IMP-C-002, IMP-C-030.
