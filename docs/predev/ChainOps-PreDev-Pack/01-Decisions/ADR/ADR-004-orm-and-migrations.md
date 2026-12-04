# ADR-004 — ORM and migrations: Drizzle 0.45, ownership, naming, schemas

Status: Accepted (owner, 2026-12-03, Gate 1) · Amended by ADR-030 (4 Dec 2026): rule 5 rebases on `main`

Terms used here:
- **ORM**: the library the code uses to read and write the database. Here: Drizzle ORM.
- **drizzle-kit**: Drizzle's command-line tool. It compares the TypeScript table definitions with the last saved snapshot and writes a SQL migration.
- **Migration**: a SQL file that changes the database structure. Applied once, in order.
- **Journal**: drizzle-kit's file `meta/_journal.json`, which lists every migration in order. In Drizzle 0.45 / drizzle-kit 0.31 there is **one** journal for the whole repository.
- **Snapshot**: drizzle-kit's JSON copy of the schema after each migration (`meta/NNNN_snapshot.json`).
- **PostgreSQL schema**: a namespace inside one database (e.g. `governance.run_approvals`). Not the same as "table definition".
- **Forward-only**: we never write "down" migrations; a mistake is fixed by a new migration.

## Context
- ORM = **Drizzle 0.45.x stable only**, pinned exactly, **no release candidates**. Single migration journal → rule "one migration PR merged at a time; rebase and regenerate before merge"; `drizzle-kit check` in CI. Move to 1.0 only after GA, via a new ADR [Gate1 OQ-03, 2026-12-03].
- PostgreSQL everywhere, version 18 (ADR-006). pg-boss joins the caller's transaction through its Drizzle adapter (ADR-008).
- Five contributors change the schema in parallel. Evidence must be kept (runs, artifacts, approvals, deployments, Registry, audit) (S-REQ `05-Data/Database-Design.md` "Evidence-preserving migration criteria"; NFR-012).
- Requirements served: FR-M1-075, FR-M4-029, FR-M5-080, BR-011, NFR-008, NFR-012, DEC-M2-003, DEC-M3-003, ENT-001…035, Data-Ownership authority rules.

## Decision
1. **Libraries and versions** (pinned exactly):
   - `drizzle-orm@0.45.4` and `drizzle-kit@0.31.11` (current stable `latest` tags; re-checked 2026-12-03). Patch upgrades inside 0.45.x / 0.31.x are deliberate PRs. Pre-release tags (`rc`, `beta`) are forbidden.
   - Driver: `pg` (node-postgres), pinned exactly at scaffold time.
   - Drizzle 1.0: only after GA and a new ADR.
2. **Where table definitions live.** Each module defines its own tables in `apps/api/src/modules/<mX>/infra/tables/*.table.ts`, inside its own PostgreSQL schema object (`pgSchema('<schema>')`). Shared infrastructure (`src/platform/`) owns no tables (ASSUMPTION: if a platform-wide table such as idempotency records is needed, Phase 3 assigns it to a module schema).
3. **One migrations folder, one history.** `apps/api/db/migrations/` holds the SQL files and the `meta/` folder (journal + snapshots). One `apps/api/drizzle.config.ts` points `schema` at `./src/modules/*/infra/tables/*.table.ts`, sets `dialect: 'postgresql'`, `casing: 'snake_case'`, `migrations: { schema: 'drizzle', table: '__drizzle_migrations', prefix: 'index' }`.
4. **Generating a migration.** `pnpm db:generate --name <module>_<slug>` (wraps `drizzle-kit generate --name`). Result: `NNNN_<module>_<slug>.sql`, e.g. `0007_m4_add_run_approvals.sql`, plus a snapshot and a journal entry. `<module>` is `m1`…`m5`. One generated migration per PR, plus at most one hand-written migration for the same change. A hand-written migration (data fix, trigger, grant, cross-module foreign key) uses `drizzle-kit generate --custom --name …` so it is still in the journal.
5. **"One migration PR merged at a time".** Because there is one journal, two PRs that each add a migration will conflict (same `NNNN`, same parent snapshot). Rule:
   1. Before merge, rebase the branch on the latest `main`.
   2. If `main` gained a migration since you generated yours, **delete your generated SQL file, its snapshot and its journal entry** (take `meta/` from `main`), then run `pnpm db:generate` again. Commit the regenerated migration as `build(db): regenerate <module>_<slug> migration` (ADR-030 rule 2).
   3. Never hand-edit the journal or snapshots.
   4. Announce "migration PR ready" in the team channel; the next migration PR waits until this one is merged.
   Why regenerate (not just renumber): the Drizzle migrator applies only migrations whose journal timestamp is **later** than the last applied one, inside one transaction. A migration generated earlier but merged later would be **silently skipped** on databases that already applied the newer one (verified in `drizzle-orm@0.45.4` `pg-core/dialect.js` `migrate()`; `drizzle-kit check` also warns when journal timestamps do not strictly increase).
6. **CI checks** (wired in ADR-011): (a) `drizzle-kit check` — fails on snapshot collisions (two migrations with the same parent) or malformed snapshots; (b) apply all migrations to an empty PostgreSQL 18 container as the migrator role; (c) `pnpm db:generate` must print "No schema changes" — table files and migrations must match; (d) CODEOWNERS approvals (rule 9).
7. **Forward-only and safe.** No down migrations. No destructive change (drop/rename column or table, type narrowing, deleting rows) to evidence tables (runs, stages, artifacts, policy evaluations, approvals, deployment attempts, Registry, audit, watcher events, alerts) without an ADR. Because the migrator runs all pending migrations in **one transaction**, statements that cannot run in a transaction (e.g. `CREATE INDEX CONCURRENTLY`) are not used in MVP.
8. **Running migrations.** Only as a separate one-shot step: `pnpm db:migrate` locally, the Compose one-shot service `migrate` on hosted (ADR-011). Never from `api` or `worker` start-up, never concurrently. The step connects with the **migrator** role (ADR-006). It also installs/upgrades the pg-boss schema (ADR-006 rule 8).
9. **Migration ownership.** The module whose schema a migration changes owns it. A migration that touches another module's schema needs that owner's approval (CODEOWNERS on `apps/api/db/migrations/**` = lead + touching owner; the PR description names the schemas touched). In practice a migration touches one schema; cross-schema foreign keys are the only reason to touch two.
10. **PostgreSQL schemas per module.**

    | Schema | Owner | Holds |
    |---|---|---|
    | `platform` | M5 Platform & Access | users, sessions, orgs, memberships, invitations, projects, audit, notifications |
    | `pipeline` | M1 Pipeline & Execution | runs, stages, artifacts, environments, wallets, build variables, GitHub installation/repositories (final list Phase 3) |
    | `deploy` | M2 Deployment & Registry | deployment attempts, Registry |
    | `monitor` | M3 Monitoring & Alerts | watchers, events, rules, alerts, transactions |
    | `governance` | M4 Security & Governance | findings, policies, evaluations, run approvals |
    | `pgboss` | M1 (queue) | pg-boss's own tables (never touched directly) |
    | `drizzle` | lead | migration history table |

    Table-to-schema assignment is final in Phase 3 (`03-Shared-Data/Shared-Tables.md`). The schema `platform` holds **M5's tables**; it is unrelated to the code folder `src/platform/`.
11. **Cross-module foreign keys.** Allowed **only** to another module's primary key, with `ON DELETE RESTRICT` (no cascades across schemas). Never to a non-key column. No cross-schema views or triggers. The consumer declares the foreign key in a hand-written (`--custom`) migration instead of importing the provider's Drizzle table (the boundary lint forbids that import). ASSUMPTION: drizzle-kit leaves such foreign keys alone on later generates (it diffs code against its snapshot); confirmed in the scaffold PR, fallback = key-only table reference exported from the provider's `public/`.
12. **Naming.** Tables plural `snake_case` (`pipeline_runs`); columns `snake_case` (TypeScript properties camelCase, mapped by `casing: 'snake_case'`); foreign keys `<entity>_id`; booleans `is_` / `has_` / `allow_`; timestamps `<event>_at`; status columns `text` with a `CHECK` listing allowed codes (no PostgreSQL `ENUM` types); `jsonb` only for opaque evidence (receipts, raw logs, policy rule bodies), never for fields others filter on. Constraint names: `<table>_<cols>_key` (unique), `<table>_<col>_fkey`, `<table>_<col>_check`, indexes `<table>_<cols>_idx`. Details and examples: `02-Platform/Database-Conventions.md`.
13. **Row locks and raw SQL.** Use Drizzle's builder for row locks (`.for('update')`, `.for('update', { skipLocked: true })`). Raw SQL only through the `sql` tagged template (parameters are bound, never string-concatenated).

Accepts: IMP-X-019, IMP-X-020, IMP-X-021

## Options considered
- Drizzle 1.0 release candidate (the Phase 1 recommendation): per-migration folders without a shared journal. Rejected by the owner: stable releases only [OQ-03].
- Prisma (7.10 stable / 8.0 RC): good developer experience, but mid-major transition (agents may mix v7/v8 APIs) and no row-lock API in its docs.
- TypeORM 1.1: decorator entities and lazy relations encourage hidden queries; no pg-boss adapter.
- Kysely 0.29 + hand-written SQL: excellent builder, but no schema-diff migrations; more manual SQL for students.
- Plain SQL + node-pg-migrate: most manual work.
- Per-module migration histories (X-020 B): cannot express cross-module foreign keys safely. Lead writes all migrations (C): bottleneck.
- Everything in `public` with or without prefixes (X-021 B/C): ownership invisible in SQL, no schema-level grants.

## Consequences
- Positive: SQL-like code, built-in `FOR UPDATE SKIP LOCKED`, typed raw SQL, and pg-boss can join Drizzle transactions.
- Positive: ownership is visible in every qualified table name.
- Negative: migration PRs are serialized. With about one migration per module per week this is acceptable; heavy schema weeks need coordination in the team channel.
- Negative: regenerating after a rebase is a manual step; CI catches mistakes (rule 6) but does not fix them.
- Follow-ups: week-1 spike — Drizzle 0.45 + pg-boss `fromDrizzle(tx, sql)` + `FOR UPDATE SKIP LOCKED` on PostgreSQL 18 and on Neon (Spikes list, Phase 4). New ADR when Drizzle 1.0 is GA (LATER; trigger: GA release + migration-conflict pain).

## Security notes
- Raw SQL only with bound parameters (`sql` template), never string concatenation.
- Migrations run with the migrator role; the app role cannot change structure (ADR-006).
- Evidence tables are protected from destructive migrations by rule 7 and from in-app edits by grants (ADR-006, ADR-021).

## Verification
- CI on the scaffold PR: `drizzle-kit check`, migrate an empty PostgreSQL 18, and "no schema changes" all pass.
- Drill in week 1: two members generate migrations on separate branches; the second PR fails `drizzle-kit check` until it is rebased and regenerated.
- Spike (week 1): rollback of a Drizzle transaction also removes a pg-boss job sent with `fromDrizzle(tx, sql)`.

## Sources
- drizzle-orm `latest` 0.45.4 (published 2026-10-08), rc 1.0.0-rc.6; drizzle-kit `latest` 0.31.11 (published 2026-09-21) — https://registry.npmjs.org/drizzle-orm, https://registry.npmjs.org/drizzle-kit (re-checked 2026-12-03)
- drizzle-kit 0.31.11 package source (`bin.cjs`, `index.d.ts`): `_journal.json`; `check` aborts on snapshot collisions and malformed snapshots and warns on non-increasing journal timestamps; `generate --name`, `--custom`; config `migrations: { table, schema, prefix }` with prefixes `index|timestamp|supabase|unix|none`, default `index`; `casing: 'camelCase' | 'snake_case'`; "No schema changes, nothing to migrate" (checked 2026-12-03)
- drizzle-orm 0.45.4 package source `pg-core/dialect.js` `migrate()`: history table `drizzle.__drizzle_migrations`; applies only migrations newer than the last applied `created_at`; all in one transaction (checked 2026-12-03)
- drizzle-orm 0.45.4 `LockConfig { skipLocked }` in `pg-core/query-builders/select.types.d.ts` (checked 2026-12-02)
- Drizzle v1 changes (journal removed, per-migration folders) — https://orm.drizzle.team/docs/upgrade-v1 (checked 2026-12-02)
- Prisma 8.0.0-rc.36 / @prisma/client 7.10.1, typeorm 1.1.3, kysely 0.29.9 — npm registry; Prisma transactions page — https://prisma.io/docs/orm/prisma-client/queries/transactions (checked 2026-12-02)
- pg-boss 12.40.1 adapters `fromDrizzle`, `fromPrisma`, `fromKysely` — package `dist/adapters/*.d.ts` (checked 2026-12-02)
- Neon recommends direct connections for schema migrations — https://neon.com/docs/connect/connection-pooling (checked 2026-12-02)
- Discovery: `P1-Platform-and-Data.md` IMP-X-019…021.
