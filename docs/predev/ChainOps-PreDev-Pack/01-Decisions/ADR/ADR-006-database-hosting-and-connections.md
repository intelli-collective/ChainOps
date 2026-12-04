# ADR-006 — Database hosting and connections: hosted Compose Postgres, Neon dev/demo, profiles, cold start, DB roles

Status: Accepted (owner, 2026-12-03, Gate 1)

Terms used here:
- **Compose `postgres`**: the PostgreSQL container started by Docker Compose next to `api` and `worker`.
- **Neon**: a hosted PostgreSQL service. Its Free plan gives **100 CU-hours per project per month**. A **CU-hour** is one compute unit kept awake for one hour.
- **Scale to zero**: Neon suspends a compute after 5 minutes with no active queries. The next query wakes it; this wait is a **cold start**.
- **Direct endpoint / pooled endpoint**: Neon gives two connection hosts. The pooled one (`-pooler`) goes through PgBouncer in transaction mode; the direct one connects straight to PostgreSQL.
- **Connection pool**: a set of open database connections a process reuses.
- **DB role**: a PostgreSQL login with its own permissions.
- **DB profile**: the value of `DB_PROFILE` (`standard` or `neon`), which switches timer and polling settings to suit the database.

## Context
- Hosted instance: Compose `postgres` (PostgreSQL 18) on the Oracle VPS, nightly off-site backups. Neon Free: team dev/demo only, separate Neon projects per purpose. One `DATABASE_URL` + `DB_PROFILE=neon|standard`. No keep-alive job [Gate1 OQ-04, 2026-12-03; S-DEC2]. This supersedes S-DEC2 §3a "database stays on Neon" for the hosted instance only.
- Watchers poll RPC in memory and write to the database only on events and checkpoints (≤ every 30 min) [Gate1 OQ-05]. Sessions and login counters are in PostgreSQL [Gate1 OQ-17].
- Compose `postgres` stays available for self-hosters (DECIDED, master prompt §3.1). Local dev on Windows/macOS/Linux with Docker Desktop.
- The audit table must be append-only for the app (IMP-S-040, accepted in ADR-021); it needs the two-role convention defined here.
- Requirements served: FR-M1-074, FR-M1-075, FR-M3-012 (as changed by RCR-02), NFR-008, NFR-011, NFR-015, SYS-003, BR-013, DEC-M1-014, Q-09.

## Decision
### Where each database runs
1. **Hosted instance:** Compose `postgres` service, image `postgres:18-alpine` (multi-arch amd64/arm64), on the Oracle VPS, data on a named Docker volume. Not published on any host port. `DB_PROFILE=standard`. Backups: nightly encrypted off-site dump (ADR-012).
2. **Local development and self-hosting:** the same Compose `postgres` service, enabled by default. In local dev its port is bound to `127.0.0.1` only. `DB_PROFILE=standard`.
3. **CI and integration tests:** a throwaway `postgres:18-alpine` container (Testcontainers, ADR-010). Never Neon.
4. **Neon Free (team dev/demo only):** one Neon project **per purpose**, each with its own 100 CU-hour budget, e.g. `<NEON_PROJECT_TEAM_DEV>` (shared integration database) and `<NEON_PROJECT_DEMO>` (demos). A member who wants a personal Neon database creates a separate project. Rules: created on PostgreSQL 18; autoscaling max **0.25 CU**; `DB_PROFILE=neon`; **no keep-alive job**; do not leave a watcher running against Neon when not demoing; read real CU-hour use in the Neon console after week 2.
5. Every component reads the database location only from `DATABASE_URL` (and the migrator URL, rule 7). Code never branches on "is this Neon?" except through `DB_PROFILE`.

### DB profiles
6. `DB_PROFILE` changes **only** timers and polling, never business behaviour:

   | Setting | `standard` (hosted, local, CI, self-host) | `neon` (Neon dev/demo) |
   |---|---|---|
   | pg-boss polling, supervise, monitor, heartbeat, cron | responsive values (ADR-008) | long intervals (≈ 1 h backstop), no pg-boss cron, LISTEN/NOTIFY off, API → worker "nudge" (ADR-008) |
   | Timers that query the database (schedulers, health checks) | allowed | none more often than hourly; container health checks must not query the DB (ADR-009) |
   | TLS to the database | not required inside the Compose network | required (`sslmode=require` in the URL) |
   | Connection retry and timeouts | rules 10–12 (same) | rules 10–12 (same) |

   Exact pg-boss values are owned by ADR-008.

### Roles and connections
7. **Two database roles.**
   - `chainops_migrator` — owns every schema (`platform`, `pipeline`, `deploy`, `monitor`, `governance`, `pgboss`, `drizzle`) and every table. Used **only** by the one-shot migrate step. Its URL is a separate secret (PROPOSED name `DATABASE_MIGRATOR_URL`; final name in the Configuration List, ADR-009).
   - `chainops_app` — used by `api` and `worker` through `DATABASE_URL`. Has `USAGE` on the schemas and `SELECT, INSERT, UPDATE, DELETE` on module tables, **except** audit tables, where it has `SELECT, INSERT` only (ADR-021). No `CREATE`, `ALTER`, `DROP`, `TRUNCATE` anywhere. Has the DML and `EXECUTE` rights pg-boss needs in schema `pgboss`.
   - Grants are written in hand-written (`--custom`) migrations, plus `ALTER DEFAULT PRIVILEGES` so new tables get the same grants.
   - Compose creates both roles at first start from an init script; on Neon the team creates them once with SQL. Passwords are placeholders in docs (`<DB_APP_PASSWORD>`, `<DB_MIGRATOR_PASSWORD>`), never committed.
8. **pg-boss schema ownership.** The migrate step installs and upgrades pg-boss's schema as `chainops_migrator` (pg-boss started with `migrate: true` in the migrate step only, then stopped), and creates every queue there. `api` and `worker` start pg-boss with `migrate: false` and `createSchema: false`. Queues do not use pg-boss's per-queue `partition: true` option in MVP (it would make the app run `CREATE TABLE`). ASSUMPTION: the exact grant list pg-boss 12.40.1 needs at run time is confirmed in the week-1 pg-boss spike; if the app role needs more, the grant migration changes, not this rule.
9. **Endpoint.** On Neon, use the **direct** endpoint for everything (app, pg-boss, migrations). Do not use the pooled endpoint: PgBouncer transaction mode forbids session features (`SET`, `LISTEN/NOTIFY`, SQL `PREPARE`, session advisory locks) that pg-boss and migrations need, and with three long-lived processes we stay far below the connection limit. Because everything uses the direct endpoint, a separate `DATABASE_URL_DIRECT` (listed in ADR-009) is not needed by this ADR; it may stay as an optional override if the app later moves to the pooler. OPEN for the lead: align ADR-009's variable list (`DATABASE_URL_DIRECT`) with rule 7's migrator URL.
10. **Pool sizes (per process, maximum).** `api`: app pool 10, pg-boss pool 5. `worker`: app pool 10, pg-boss pool 5. Migrate step: 1. Total ≤ 31, well below Neon's ~105 usable connections at 0.25 CU and PostgreSQL's default `max_connections` of 100 on Compose.
11. **Cold-start tolerance** (both profiles, same code):
    - `connectionTimeoutMillis` 10 000.
    - Connect retry: up to 5 attempts with exponential backoff 0.5 s → 1 s → 2 s → 4 s → 8 s, at start-up and when acquiring a connection fails.
    - Start-up does not fail on the first refused connection; it fails only after retries are used up (then the container restarts).
    - If the database is still unreachable after retries during a request, the API returns `503` problem+json with a `Retry-After` header (format ADR-007). Job handlers throw `UnavailableError` and let pg-boss retry (ADR-008).
12. **Session timeouts** (set per connection on connect):
    - `statement_timeout`: 30 s for `api`, 5 min for `worker`.
    - `idle_in_transaction_session_timeout`: 60 s (on Neon an idle-in-transaction session counts as active and blocks scale to zero).
    - HTTP request timeout in the API: 30 s.
    - Values are ASSUMPTIONS, tunable through config.
13. **Never** open a database transaction around a network call (RPC, Docker, GitHub, email). Read, close the transaction, call out, then write in a new transaction.

### Budget check (Neon dev/demo)
14. With the `neon` profile, no active watcher and team activity of about 6 h/day, the estimate is about 56 CU-hours/month per Neon project, within 100. A single always-awake compute at 0.25 CU uses about 182 CU-hours/month and would be suspended around day 17 — the reason the hosted instance is not on Neon. These numbers are ASSUMPTIONS; replace them with the Neon console figures after week 2.

Accepts: IMP-X-027, IMP-X-028, IMP-X-029

## Options considered
- Hosted on Neon with the tuned profile, accepting that monitoring stops when the budget runs out (X-027 B): breaks 24/7 monitoring (RCR).
- Hosted on Neon with monitoring redesigned to touch the database rarely (X-027 C): still near the limit and fragile.
- Neon paid plan (X-027 D): excluded by "free resources only".
- Pooled endpoint for app queries, direct for pg-boss and migrations (X-028 B), or pooled for everything (C): pooler limits without benefit at our connection count.
- Every member develops on Neon (X-029 B): one 100 CU-hour budget shared by five laptops; tests interfere. Mixed per member (C): inconsistent setups.
- One role for everything: no defence against a buggy or compromised app editing audit history or schema.

## Consequences
- Positive: the hosted instance can run 24/7 at zero cost; Neon is used where its budget fits.
- Positive: same code and same retry rules everywhere; only timers change with the profile.
- Positive: the app role cannot change structure or edit audit rows.
- Negative: the team runs its own backups and restore drills for the hosted database (ADR-012).
- Negative: Neon dev/demo has slower background job pickup (backstop polling; nudge needed), so it is not suitable for long watcher tests.
- Follow-ups: pg-boss spike (grants, `fromDrizzle`, Neon idle measurement for 24 h); Neon console review after week 2; env var names in the Configuration List (ADR-009); backups (ADR-012).

## Security notes
- Hosted `postgres` is never published to a host port; only `api`, `worker`, the migrate step and the backup job (ADR-012) reach it on the Compose network.
- Two roles: the migrator credential exists only in the migrate step's environment, not in `api` or `worker`.
- Neon connections use TLS. Database URLs and passwords are secrets: `.env` only, never in the repository, logs or job payloads.
- Residual risk: anyone holding the migrator credential can still edit history; tamper evidence (hash chain) is LATER (ADR-021).

## Verification
- Week-1 spike: worker idle on Neon for 24 h with `DB_PROFILE=neon`; Neon "active time" shows the compute suspending.
- Integration test: stop the database container, send an API request → `503` with `Retry-After`; restart → requests succeed without restarting `api`.
- Integration test: as `chainops_app`, `UPDATE` or `DELETE` on the audit table fails; `CREATE TABLE` fails.
- Scaffold check: `docker compose up` on a clean machine starts `postgres`, runs migrate as migrator, then `api` and `worker` as app.

## Sources
- Neon Free: 100 CU-hours per project per month; compute suspended for the rest of the period when used up; scale to zero after 5 min, cannot be turned off; up to 100 projects; 6-hour restore window — https://neon.com/pricing (checked 2026-12-02)
- Neon compute lifecycle: suspends "if there are no active queries for 5 minutes"; activation "generally takes a few hundred milliseconds"; idle-in-transaction counts as active — https://neon.com/docs/introduction/compute-lifecycle (checked 2026-12-02)
- Neon pooling: PgBouncer transaction mode, unsupported session features, `max_connections` 112 at 0.25 CU (105 usable), direct connections for migrations and LISTEN — https://neon.com/docs/connect/connection-pooling (checked 2026-12-02)
- Neon roles created with SQL and `GRANT` — https://neon.com/docs/manage/database-access (checked 2026-12-02)
- pg-boss 12.40.1: Node ≥ 22.12, PostgreSQL ≥ 13 — https://www.npmjs.com/package/pg-boss; default timers (polling 2 s, supervise/monitor/queue cache 60 s, cron monitor 30 s, heartbeat 30 s) from `dist/attorney.js`; `useListenNotify` "will not work through PgBouncer in transaction pooling mode" from `types.d.ts` (checked 2026-12-02)
- pg-boss 12.40.1 `MaintenanceOptions { supervise, migrate, createSchema }` in `dist/types.d.ts`; `create_queue()` uses the shared job table unless `partition` is true (`dist/plans.js`) (checked 2026-12-03)
- `postgres:18-alpine` amd64 and arm64/v8 builds — https://hub.docker.com/_/postgres (checked 2026-12-02)
- Discovery: `P1-Platform-and-Data.md` IMP-X-027…029, IMP-X-038; `P1-Security.md` IMP-S-040 (two-role convention).
