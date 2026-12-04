# Database Conventions

Purpose: rules for every table, column, query and migration, so five modules build one consistent database.
Scope: IDs, time, chain numbers and identifiers, naming, PostgreSQL schemas and ownership, cross-module rules, archive/tombstone, migrations (Drizzle 0.45), DB roles, DB profiles (Neon dev/demo vs standard), cold start, connection limits. Not in scope: the fields of shared tables and shared enums (Phase 3, `03-Shared-Data/`), pg-boss queue settings (ADR-008), backups (ADR-012).
Read with: ADR-004 (ORM and migrations), ADR-005 (IDs, time, numbers), ADR-006 (hosting and connections), ADR-002 (module boundaries), ADR-021 (audit append-only).

Status: every rule is DECIDED through the ADR it cites, unless marked PROPOSED or ASSUMPTION.

Terms:
- **PostgreSQL schema**: a namespace in the database, e.g. `governance` in `governance.run_approvals`.
- **Owner module**: the only module that defines, writes and reads a table directly.
- **Migration**: a SQL file in `apps/api/db/migrations/` that changes structure; applied once, in order.
- **Journal**: drizzle-kit's `meta/_journal.json`, one list of all migrations (Drizzle 0.45 / drizzle-kit 0.31).
- **Evidence table**: a table whose rows prove what happened (runs, stages, artifacts, policy evaluations, approvals, deployment attempts, Registry, audit, watcher events, alerts).
- **Migrator role / app role**: the two database logins (`chainops_migrator` changes structure; `chainops_app` reads and writes data).
- **DB profile**: `DB_PROFILE=standard|neon`, which changes timers only.

Versions (ADR-004): `drizzle-orm@0.45.4`, `drizzle-kit@0.31.11`, PostgreSQL 18, driver `pg`. Re-checked 2026-12-03.

---

## A. IDs

**DB-1. Primary key is `id uuid default uuidv7()`.**
✅ `id: uuid().primaryKey().default(sql\`uuidv7()\`)`
❌ `id: serial().primaryKey()` or `default gen_random_uuid()` (v4)
Why: unique across tenants, time-ordered, safe in URLs. — ADR-005 rules 1, 4

**DB-2. Human numbers are extra columns with a scoped unique key, never the primary key.**
✅ `run_number integer not null` + `unique (project_id, run_number)`
❌ `run_number` as primary key, or a global sequence across projects
Why: UI shows per-project numbers; joins use UUIDs. — ADR-005 rule 3

**DB-3. Composite primary keys only for pure join tables nobody references.**
✅ `primary key (project_id, user_id)` on a run-approver list row
❌ composite key on a table that another table needs to reference
Why: keeps foreign keys simple. — ADR-005 rule 2

## B. Time

**DB-4. Every timestamp is `timestamptz`, named `<event>_at`, set by the database.**
✅ `created_at timestamptz not null default now()`
❌ `created timestamp` or `createdAt: new Date()` set in Node
Why: one clock (the database) for api and worker; no time-zone bugs. — ADR-005 rules 5, 6

**DB-5. Chain time and record time are separate columns.**
✅ `block_time timestamptz not null, indexed_at timestamptz not null default now()`
❌ one `time` column used for both
Why: chain time and our processing time differ and both matter. — ADR-005 rule 7

**DB-6. Durations are integer milliseconds named `<thing>_ms`.**
✅ `duration_ms integer not null`
❌ `duration interval` or `duration_seconds numeric`
Why: one unit everywhere. — ADR-005 rule 8

**DB-7. Immutable evidence tables have no `updated_at`.**
✅ `governance.policy_evaluations` with `created_at` only
❌ `updated_at` on an evidence table
Why: evidence rows are never updated. — ADR-005 rule 10

## C. Chain numbers and identifiers

**DB-8. Wei/fees/balances are `numeric(78,0)`; gas, block numbers, nonces, indexes and chain IDs are `bigint`; TypeScript mode is `bigint`.**
✅ `value_wei: numeric({ precision: 78, scale: 0, mode: 'bigint' })`, `block_number: bigint({ mode: 'bigint' })`
❌ `value: doublePrecision()` or `bigint({ mode: 'number' })` for block numbers
Why: exact values; no silent precision loss. — ADR-005 rules 11–12

**DB-9. Addresses and hashes are lowercase `0x`-hex `text` with a `CHECK`.**
✅ `address text not null check (address ~ '^0x[0-9a-f]{40}$')`; `tx_hash text check (tx_hash ~ '^0x[0-9a-f]{64}$')`
❌ checksum-cased address stored as given, or `bytea`
Why: equality and unique checks just work; checksum casing is for display only. — ADR-005 rules 16–17

**DB-10. Artifact SHA-256 is 64 lowercase hex characters without `0x`.**
✅ `sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$')`
❌ `sha256 text` holding `0xABC…` or base64
Why: one fingerprint format [OQ-30]. — ADR-005 rule 18

**DB-11. Unique keys on chain data include the environment or the attempt, never `(chain_id, tx_hash)` alone.**
✅ `unique (environment_id, tx_hash)`
❌ `unique (chain_id, tx_hash)`
Why: the Local Hardhat chain can be reset and reuse hashes (DEC-M2-006). — ADR-005 rule 20

## D. Ownership and cross-module rules

**DB-12. A module reads and writes only tables in its own schema. No cross-module selects, joins, views or raw SQL.**
✅ M2 calls `this.runs.getRunSummaries(ctx, runIds)` (M1 facade)
❌ M2 runs `sql\`select * from pipeline.pipeline_runs where id = ${id}\``
Why: modules own their data; schemas can evolve without breaking others. — ADR-002 rule 5, ADR-004

**DB-13. Each module's tables live in its own PostgreSQL schema.**
✅ `export const governance = pgSchema('governance'); export const runApprovals = governance.table('run_approvals', …)`
❌ `pgTable('run_approvals', …)` (lands in `public`)
Why: ownership visible in SQL; schema-level grants possible. Schemas: `platform` (M5), `pipeline` (M1), `deploy` (M2), `monitor` (M3), `governance` (M4), `pgboss`, `drizzle`. — ADR-004 rule 10

**DB-14. Cross-module foreign keys point only at the other module's primary key, with `ON DELETE RESTRICT`.**
✅ `run_id uuid not null references pipeline.pipeline_runs(id) on delete restrict`
❌ `references pipeline.pipeline_runs(run_number)` or `on delete cascade` across schemas
Why: referential integrity without coupling to the provider's other columns; no hidden cross-module deletes. — ADR-004 rule 11

**DB-15. Never import another module's Drizzle table object. Declare a cross-module foreign key in a hand-written (`--custom`) migration owned by the consumer module.**
✅ `0009_m4_fk_run_approvals_run.sql`: `alter table governance.run_approvals add constraint run_approvals_run_id_fkey foreign key (run_id) references pipeline.pipeline_runs(id) on delete restrict;`
❌ `import { pipelineRuns } from '../../m1-pipeline/infra/tables/pipeline-runs.table.js'` to call `.references()`
Why: the boundary lint forbids `infra/` imports. drizzle-kit generates from the code-vs-snapshot diff, so a foreign key added in custom SQL is not dropped by later generates. ASSUMPTION: confirmed in the scaffold PR; if it fails, the fallback is a key-only table reference exported from the provider's `public/`. — ADR-001 rule 9, ADR-004 rules 4, 11

**DB-16. Pass the transaction explicitly; one business change + its audit + its jobs commit in one transaction.**
✅ `await db.transaction(async tx => { await repo.insertInTx(tx, row); await audit.recordInTx(tx, ctx, ev); await queue.sendInTx(tx, q, p) })`
❌ audit written after the business transaction commits
Why: no partial state; pg-boss is the outbox. — ADR-002 rule 6, ADR-008

## E. Naming and types

**DB-17. Tables plural snake_case; columns snake_case; TypeScript properties camelCase (mapped by `casing: 'snake_case'`).**
✅ table `pipeline_runs`, column `run_number`, TS `runNumber`
❌ table `PipelineRun`, column `runNumber`
Why: one style; Drizzle maps it automatically. — ADR-004 rule 12

**DB-18. Foreign keys `<entity>_id`; booleans `is_` / `has_` / `allow_`; actors `<role>_user_id`.**
✅ `environment_id`, `allow_self_approval`, `decided_by_user_id`
❌ `env`, `selfApproval`, `decider`
Why: readable joins and obvious meaning. — ADR-004 rule 12

**DB-19. Status-like columns are `text` + `CHECK` with the exact codes from Phase 3 `Shared-Enums-and-States.md`; no PostgreSQL `ENUM` types.**
✅ `status text not null check (status in ('pending_approval','approved','rejected'))`
❌ `create type approval_status as enum (…)` shared by modules
Why: adding a value is a simple migration; codes stay owned by one module. — ADR-004 rule 12

**DB-20. `jsonb` only for opaque evidence; never for fields others filter or join on.**
✅ `receipt jsonb` (raw transaction receipt)
❌ `details jsonb` holding `projectId` that queries filter on
Why: filterable data needs real columns, types and constraints. — ADR-004 rule 12

**DB-21. Constraint and index names follow PostgreSQL's default pattern.**
✅ `pipeline_runs_project_id_run_number_key`, `run_approvals_run_id_fkey`, `pipeline_runs_status_check`, `alerts_project_id_state_idx`
❌ `uq1`, `fk_runs`, `idx_new`
Why: readable errors and stable migrations. — ADR-004 rule 12

## F. Archive, delete and evidence

**DB-22. No generic soft-delete column on any table.**
✅ project archive state: `archived_at timestamptz null, archived_by_user_id uuid null`
❌ `deleted_at` / `is_deleted` added to `pipeline_runs`
Why: forgotten filters leak data; runs are never deleted. — ADR-005 rules 21–22

**DB-23. Archive state lives only on the project; other modules ask M5, never join `platform.projects`.**
✅ `await this.permissions.can(ctx, 'run.start', { projectId })` (denies when archived)
❌ `where not exists (select 1 from platform.projects where archived_at is not null …)` in M1
Why: one place enforces BR-023. — ADR-005 rules 22, 24

**DB-24. Project/organization deletion is a tombstone on that one row (fields: ADR-024, Phase 3); evidence rows are never deleted.**
✅ project row marked as tombstoned; its runs, approvals, Registry and audit rows stay
❌ `delete from pipeline.pipeline_runs where project_id = $1`
Why: evidence must be kept [OQ-25]. — ADR-005 rule 23

## G. Queries

**DB-25. Row locks through Drizzle's builder; queue-style picking uses `SKIP LOCKED`.**
✅ `tx.select().from(t).where(…).for('update', { skipLocked: true })`
❌ `sql.raw(\`select … for update\`)`
Why: typed, consistent locking (approvals, attempts, checkpoints). — ADR-004 rule 13

**DB-26. Raw SQL only with the `sql` tagged template; never string concatenation; never `sql.raw` with input.**
✅ `sql\`select … where id = ${id}\``
❌ `sql.raw(\`select … where id = '${id}'\`)`
Why: prevents SQL injection. — ADR-004 rule 13

**DB-27. Every query on project data filters by `project_id` (and organization where relevant) from `ctx`, even when the ID is a UUID.**
✅ `where(and(eq(t.id, id), eq(t.projectId, ctx.projectId)))`
❌ `where(eq(t.id, id))` only
Why: tenant isolation; a guessed or leaked ID from another project returns nothing. — ADR-002 rule 10, ADR-020

**DB-28. No network call inside an open transaction.**
✅ commit → call RPC → new transaction to write the result
❌ `db.transaction(async tx => { await rpc.send(…) })`
Why: long transactions hold locks and keep Neon awake. — ADR-006 rule 13

## H. Migrations (Drizzle 0.45 / drizzle-kit 0.31, single journal)

**DB-29. Generate migrations only with `pnpm db:generate --name <module>_<slug>`; one generated migration per PR (plus at most one `--custom` migration for grants or cross-module foreign keys of the same change).**
✅ `pnpm db:generate --name m4_add_run_approvals` → `0007_m4_add_run_approvals.sql`
❌ hand-writing `0007_x.sql` and editing `meta/_journal.json`
Why: journal and snapshots must stay consistent. — ADR-004 rules 3–4

**DB-30. Hand-written SQL (grants, triggers, data fixes) uses `--custom`, so it is still in the journal.**
✅ `pnpm db:generate --custom --name m5_audit_append_only_grants`
❌ running `GRANT …` manually on the hosted database
Why: every environment gets the same changes in the same order. — ADR-004 rule 4

**DB-31. One migration PR merged at a time: rebase on `main`, and if `main` gained a migration, delete yours (SQL + snapshot + journal entry) and regenerate before merge.**
✅ `git rebase origin/main` → `git checkout origin/main -- apps/api/db/migrations/meta` → remove your `.sql` → `pnpm db:generate --name …`
❌ renaming `0007_…` to `0008_…` by hand, or merging two migration PRs the same day without regenerating
Why: one journal conflicts in parallel; a migration with an older timestamp than the last applied one is **silently skipped** by the migrator. — ADR-004 rule 5 [Gate1 OQ-03]

**DB-32. CI must pass `drizzle-kit check`, a full migrate on empty PostgreSQL 18, and "no schema changes" after generate.**
✅ green `db-check` job
❌ merging with "snapshot … is a collision"
Why: catches parallel-migration mistakes before merge. — ADR-004 rule 6

**DB-33. Forward-only; no destructive change to evidence tables without an ADR.**
✅ add a nullable column, backfill, then add `not null` in a later migration
❌ `alter table pipeline.pipeline_runs drop column commit_sha`
Why: evidence must survive schema changes (NFR-012). — ADR-004 rule 7

**DB-34. No statements that can't run in a transaction (e.g. `CREATE INDEX CONCURRENTLY`).**
✅ `create index … on …` (plain)
❌ `create index concurrently …`
Why: the Drizzle migrator applies all pending migrations in one transaction. — ADR-004 rule 7

**DB-35. Migrations run only in the one-shot migrate step, as the migrator role; never from `api` or `worker` start-up.**
✅ `pnpm db:migrate` locally; Compose `migrate` service on hosted
❌ `await migrate(db, …)` inside `main.ts`
Why: no concurrent migrations; the app role cannot change structure. — ADR-004 rule 8, ADR-006 rule 7

**DB-36. Every migration needs the lead's approval (CODEOWNERS, ADR-030 r5.3); a migration touching another module's schema also tags that owner. The PR lists the schemas touched.**
✅ PR body: "Schemas touched: governance (owner M4), FK to pipeline (owner M1 approved)"
❌ M3 adds a column to `deploy.registry_entries` in its own PR without M2's review
Why: ownership; CODEOWNERS enforces review. — ADR-004 rule 9

## I. Roles, profiles and connections

**DB-37. `api` and `worker` connect as `chainops_app`; only the migrate step uses `chainops_migrator`.**
✅ `DATABASE_URL=postgres://chainops_app:<DB_APP_PASSWORD>@postgres:5432/chainops`
❌ `api` configured with the migrator credential "to make it work"
Why: the app cannot alter schema or edit audit rows. — ADR-006 rule 7

**DB-38. New tables get app grants through default privileges; audit tables get `SELECT, INSERT` only.**
✅ `alter default privileges in schema governance grant select, insert, update, delete on tables to chainops_app`; audit: `revoke update, delete, truncate … from chainops_app`
❌ `grant all on all tables in schema platform to chainops_app`
Why: least privilege; append-only audit (ADR-021). — ADR-006 rule 7

**DB-39. pg-boss's schema and queues are installed by the migrate step; `api`/`worker` start pg-boss with `migrate: false, createSchema: false`; no `partition: true` queues.**
✅ `new PgBoss({ …, migrate: false, createSchema: false })` in `api` and `worker`
❌ `new PgBoss(DATABASE_URL)` with defaults in `api`
Why: the app role has no DDL rights. — ADR-006 rule 8

**DB-40. Code never checks "is this Neon?"; it reads `DATABASE_URL` and `DB_PROFILE` only. `DB_PROFILE` changes timers, never business behaviour.**
✅ `const intervals = profileIntervals[config.DB_PROFILE]`
❌ `if (DATABASE_URL.includes('neon.tech')) skipAudit()`
Why: same behaviour on every database. — ADR-006 rules 5–6

**DB-41. Hosted, local, CI and self-host use `standard` on Compose/Testcontainers `postgres:18-alpine`; Neon (team dev/demo only) uses `neon`, one Neon project per purpose, autoscaling max 0.25 CU.**
✅ `.env` for the demo: `DB_PROFILE=neon`, `DATABASE_URL=<NEON_DEMO_DIRECT_URL>`
❌ running CI tests or a 24/7 watcher against the shared Neon project
Why: Neon Free has 100 CU-hours per project per month and suspends compute when they are used [OQ-04]. — ADR-006 rules 1–4

**DB-42. With `DB_PROFILE=neon`, nothing queries the database on a timer more often than hourly (no keep-alive, no DB health checks on a timer).**
✅ container liveness check that does not touch the database
❌ a `setInterval(() => db.execute(sql\`select 1\`), 60_000)` "keep warm" loop
Why: every timed query keeps Neon awake and spends CU-hours; no keep-alive job (S-DEC2). — ADR-006 rule 6

**DB-43. On Neon use the direct endpoint, never the `-pooler` endpoint; TLS required.**
✅ `postgres://chainops_app:<PASSWORD>@<NEON_DIRECT_HOST>/chainops?sslmode=require`
❌ `@<NEON_HOST>-pooler…`
Why: pg-boss and migrations need session features the transaction pooler forbids. — ADR-006 rule 9

**DB-44. Pool maxima per process: app 10, pg-boss 5; migrate step 1.**
✅ `new Pool({ max: 10, connectionTimeoutMillis: 10_000 })`
❌ `max: 50` "just in case"
Why: total stays ≤ 31, far below Neon (~105 usable at 0.25 CU) and Compose (`max_connections` 100). — ADR-006 rule 10

**DB-45. Tolerate cold starts: 10 s connect timeout, 5 retries with backoff 0.5→8 s; after that, API → 503 + `Retry-After`, job → throw `UnavailableError`.**
✅ `withDbRetry(() => pool.connect(), { attempts: 5, baseMs: 500, maxMs: 8000 })`
❌ crash the process on the first `ECONNREFUSED`
Why: Neon wakes in a few hundred ms; Compose may start slower than `api`. — ADR-006 rule 11

**DB-46. Set per-connection timeouts: `statement_timeout` 30 s (api) / 5 min (worker); `idle_in_transaction_session_timeout` 60 s.**
✅ on connect: `set statement_timeout = '30s'; set idle_in_transaction_session_timeout = '60s'`
❌ no timeouts (a stuck transaction holds locks forever)
Why: protects locks and lets Neon scale to zero. Values are ASSUMPTIONS, tunable. — ADR-006 rule 12

---

OPEN / ASSUMPTION summary:
- ASSUMPTION (DB-15): cross-schema foreign keys in custom migrations survive later `drizzle-kit generate` runs — confirmed in the scaffold PR.
- ASSUMPTION (DB-39): exact pg-boss run-time grants — confirmed in the week-1 pg-boss spike.
- ASSUMPTION (DB-46, DB-45): timeout and retry values — tune after week 2.
- Field-level shared tables, idempotency keys and state codes — Phase 3 `03-Shared-Data/`.
