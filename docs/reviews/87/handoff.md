# Review Handoff - #87 add Drizzle client, Tx type and base schema migration

## 1. Phase

- Ticket: #87 / T-P-008 - add Drizzle client, Tx type and base schema migration
- Module: shared platform infrastructure
- Developer: Trishan
- Development tool: Codex
- Date: 2026-12-05

## 2. Objective

Provide one Drizzle connection service and transaction type for the API and worker, plus a one-shot migrator and the first module-schema migration.

## 3. Implemented

- Application and migration pools enforce separate roles on each new connection. Startup and pool acquisition use bounded backoff. The application pool closes on shutdown.
- The shared database service exports `Tx` and `withTransaction`.
- A journaled custom migration creates the five module schemas, grants schema usage, and sets default app DML privileges on future migrator-owned tables.
- Root commands expose migration generation and execution. The API package includes the SQL and journal for the image's migrate entry point.

## 4. Changed files

Paths below are from the diff between the base and implementation commits in §9.

- M `apps/api/package.json`
- M `apps/api/src/app.module.ts`
- M `apps/api/src/main.ts`
- M `apps/api/src/migrate.spec.ts`
- M `apps/api/src/migrate.ts`
- M `apps/api/src/platform/platform.module.ts`
- M `apps/api/src/worker.module.ts`
- M `apps/api/src/worker.ts`
- M `apps/api/tsconfig.json`
- M `apps/api/vitest.config.ts`
- A `apps/api/db/bootstrap-schema.ts`
- A `apps/api/db/migrations/0000_platform_base_schemas.sql`
- A `apps/api/db/migrations/meta/0000_snapshot.json`
- A `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/drizzle.config.ts`
- A `apps/api/src/platform/db/database.int.spec.ts`
- A `apps/api/src/platform/db/database.pool.spec.ts`
- A `apps/api/src/platform/db/database.pool.ts`
- A `apps/api/src/platform/db/database.service.ts`
- M `package.json`
- M `pnpm-lock.yaml`
- M `pnpm-workspace.yaml`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-004-orm-and-migrations.md`, rules 1–10 and 12
- `docs/predev/01-Decisions/ADR/ADR-006-database-hosting-and-connections.md`, rules 3, 5, 7 and 10–12
- `docs/predev/02-Platform/Database-Conventions.md`, DB-16, DB-29–38, DB-44–46
- `docs/predev/02-Platform/Configuration-List.md`, database URL names and role bootstrap
- `docs/predev/02-Platform/Testing-Conventions.md`, TST-01–05 and TST-07
- `docs/predev/03-Shared-Data/Shared-Tables.md`, §1 schema ownership
- `docs/predev/07-Development-Plan/Spike-Results/SP-06.md`, regenerate-on-rebase rule and follow-up for CI
- Requirements: DB-31 and Shared Tables §1 as cited in #87
- Not approved / open: none

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #87 AC1 | Met | `pnpm test:int` ran `pnpm db:migrate` twice on freshly provisioned PostgreSQL 18. It verified schema ownership and matching migration journal rows. |
| #87 AC2 | Met | The integration test checked permitted DML on a future table, denied DDL with SQLSTATE 42501, and rejected the app role at the migrate entry point. |
| #87 AC3 | Met | `pnpm --filter @chainops/api exec drizzle-kit check` passed. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm install --frozen-lockfile` | Workspace dependencies | PASS | Frozen install completed with build-script declarations. |
| `pnpm lint` | Workspace | PASS | 7 tasks succeeded. |
| `pnpm typecheck` | Workspace | PASS | 6 tasks succeeded. |
| `pnpm test` | Workspace unit tests | PASS | 636 tests passed across the API, contracts and config packages. |
| `pnpm test:int` | Disposable PostgreSQL 18 | PASS | 3 tests passed, including repeat migration, app-role grants and transaction rollback. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration history | PASS | Migration history accepted. |
| `pnpm db:generate` | Migration drift | PASS | No schema changes. |
| `git diff --check` | Tracked working-tree changes | PASS | No whitespace errors. |

- Coverage: UNAVAILABLE - coverage was not enabled.
- Not run: Compose stack or image build, since Compose setup is #86. Product E2E tests did not apply.
- Limitations: verification ran on the implementation changes before committing. The commit hooks also passed typecheck. The PostgreSQL fixture provisions both roles and revokes database-level `CREATE` and `TEMPORARY` from `PUBLIC`.
- Failures: an initial lint run flagged missing config file inclusions and an overloaded test mock. The first retry test used a timer that Vitest did not advance. These were corrected and rerun.
- Flaky tests: none observed on the final implementation.
- Untested acceptance criteria: none.

## 8. Known limitations and unfinished items

- ASSUMPTION: #86 provisions both roles, grants database `CREATE` to the migrator, and revokes database-level `CREATE` and `TEMPORARY` from `PUBLIC` during Compose initialization. The integration fixture tests under that provisioning. If #86 changes the provisioning, re-run the DDL checks against it.
- #99 owns pg-boss installation, queue creation and queue privileges. HTTP and job-level error mapping await shared platform wiring.
- Open questions for owners: none.

## 9. Git

- Base branch: main
- Base commit SHA: `5e44f80f2a602b84b5054ffa78293f2834d2c2d4`
- Implementation branch: `87-add-drizzle-database-foundation`
- Reviewed implementation commit SHA: `8fa8afa8a9dd1642e8fdd85d611320ff1a661728`
- Pushed to origin: no
- Working tree at handoff: implementation committed, with this handoff recorded separately.
- PR: UNAVAILABLE - no PR opened.

## 10. Instructions for Claude's review

- Review range: `5e44f80f2a602b84b5054ffa78293f2834d2c2d4...8fa8afa8a9dd1642e8fdd85d611320ff1a661728`
- Focus first on: role verification, default privileges, and preservation of the migration journal on rerun.
- Security surfaces touched (A-K from the security invariants): database credential handling and role separation.
- Documentation consistency check needed: yes, compare role provisioning and migrator boundaries with ADR-006.
- Commands to re-run: `pnpm test:int` and `pnpm --filter @chainops/api exec drizzle-kit check`.
- Out of scope, don't review: Compose role provisioning, pg-boss, and business module tables.

## Fix round 1

- Previous reviewed SHA: `8fa8afa8a9dd1642e8fdd85d611320ff1a661728`
- New reviewed SHA: `13e848662b7a8207618f4b2850884d3eeb626374` (a `fixup!` commit for `8fa8afa` plus a docs commit; autosquash before merge). The commands below were re-run on this commit. Not pushed.
- Base: unchanged.
- Tool: Claude Code (the same tool that wrote the review).

| Finding | What changed | Paths | Test evidence |
| --- | --- | --- | --- |
| R87-01 | The five schemas are declared for drizzle-kit. Migrations rebuilt: generated `0000_platform_base_schemas`, `--custom` `0001_platform_app_grants`. The unmerged old `0000` was deleted and regenerated; `meta/` was formatted with Prettier. | `apps/api/db/**` | `[#87] applies a module's first table migration on top of the base migrations`; `[#87 AC1]` now expects 2 journal rows |
| R87-02 | Both database privilege statements added to the configuration list. The #86 ticket is not yet updated. | `docs/predev/02-Platform/Configuration-List.md` | Documentation only |
| R87-03 | Migrate, API and worker failures print the root cause name, code and message, with database URLs removed. | `apps/api/src/platform/db/describe-error.ts`, `migrate.ts`, `main.ts`, `worker.ts` | `describe-error.spec.ts`; `[DB-37] main.js / worker.js exits with the cause` |
| R87-04 | No retry on a closed pool, a wrong role or a pool-wait timeout. ASSUMPTION: one 10 s pool wait is enough; if waits should retry, drop the message check. | `apps/api/src/platform/db/database.pool.ts` | `[DB-45] does not retry` cases (pool-wait case uses a mocked error with pg-pool's message) |
| R87-05 | Added retry exhaustion, no-retry, session timeout and start-up failure tests. | `database.pool.spec.ts`, `database.int.spec.ts` | See below |

| Command | Result | Key output |
| --- | --- | --- |
| `pnpm lint` | PASS | 7 tasks |
| `pnpm typecheck` | PASS | 6 tasks |
| `pnpm test` | PASS | 607 contracts, 24 config, 11 api |
| `pnpm test:int` | PASS | 8 tests |
| `pnpm --filter @chainops/api exec drizzle-kit check` | PASS | accepted |
| `pnpm db:generate` | PASS | no schema changes |
| `git diff --check` | PASS | tracked files |

- Not run: image build, Compose, coverage (not enabled), CI (branch not pushed).
- Schemas touched: platform (M5), pipeline (M1), governance (M4), deploy (M2), monitor (M3).
