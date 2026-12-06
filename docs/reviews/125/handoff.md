# Review Handoff - #125 add GitHub installation, repository and delivery tables

## 1. Phase

- Ticket: #125 / T-M1-002 - add GitHub installation, repository and delivery tables
- Module: M1 Pipeline & Execution
- Developer: Trishan Fernando
- Development tool: Codex
- Date: 2026-12-06

## 2. Objective

Add T-13 through T-15 so the GitHub setup and webhook tickets can persist link metadata and deduplicate verified deliveries.

## 3. Implemented

- Added the installation, repository and delivery tables with UUIDv7 primary keys and database timestamps.
- Enforced one active link per GitHub installation and one repository per ChainOps project. GitHub IDs use bigint.
- Backed verified delivery deduplication with a unique key. Invalid-signature rows have a separate, optional claimed ID and constrained metadata. The duplicate display result stays out of persisted rows.
- Added a generated migration and a custom migration for the cross-schema foreign keys.

## 4. Changed files

Current set after Fix round 3 (`git diff --name-status d3633c7...46c26b7`); T-13 is delivered by #126:

- A `apps/api/db/migrations/0014_m1_add_github_ingress_tables.sql`
- A `apps/api/db/migrations/0015_m1_github_ingress_foreign_keys.sql`
- A `apps/api/db/migrations/meta/0014_snapshot.json`
- A `apps/api/db/migrations/meta/0015_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m1-pipeline/infra/tables/github-ingress.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/repositories.table.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/webhook-deliveries.table.ts`
- M `docs/predev/03-Shared-Data/Shared-Tables.md`

## 5. Approved references

- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-13, T-14 and T-15.
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - §20 and §23. Repository access uses the existing shared `GithubRepoAccess` type.
- `docs/predev/01-Decisions/ADR/ADR-018-github-integration-security.md` - rules 1.3, 2.4, 3.1, 3.3 and 3.7.
- `docs/predev/02-Platform/Database-Conventions.md` - DB-1, DB-4, DB-14–15, DB-19 and DB-29–32.
- Requirements: M1.1.F01, M1.1.F02, FR-M1-023, FR-M1-027 and NFR-009.
- Not approved / open: §21 repository-access naming is marked proposed in the shared enum document. The implementation uses the existing contract values `all` and `selected`.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #125 - migrations-check | Met locally | Drizzle Kit check and no-drift generation passed, and the full integration suite applied the migrations to a fresh PostgreSQL 18 database. The named GitHub workflow is tracked in #118. |
| #125 / AC-M1.3.F02 - duplicate delivery ID rejected | Met | `rejects a duplicate verified delivery ID` verifies PostgreSQL returns 23505 and leaves the original row intact. |
| ADR-018 rules 2.4 and 3.7 - invalid-signature metadata separation | Met | `keeps invalid-signature claims separate from the verified dedup key` and `refuses verified keys or body-derived metadata on invalid-signature rows` use the migrated database. |
| T-13/T-14 - installation and repository uniqueness | Met | `reserves an external installation ID until its active link is removed` also verifies the one-repository-per-project constraint and bigint round trips. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint` | Workspace | PASS | 7 tasks successful. |
| `pnpm typecheck` | Workspace | PASS | 6 tasks successful. |
| `VITEST_MAX_WORKERS=1 pnpm test` | Unit | PASS | API 273, contracts 611, config 24, web 11. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/modules/m1-pipeline/infra/tables/github-ingress.int.spec.ts` | #125 on PostgreSQL 18 | PASS | 4 tests passed. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` | Full integration suite | PASS | 204 tests across 26 files. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration journal | PASS | No collisions. |
| `pnpm db:generate --name m1_check_github_ingress` | Schema drift | PASS | No schema changes. |

- Coverage: UNAVAILABLE - coverage reporting was off.
- Not run, and why: E2E and Hardhat. This ticket adds only storage and constraints.
- Test limitations: Database constraints are verified. A live GitHub callback, request signature checks, invalid-signature rate cap, duplicate counters and retention are application behavior for later work.

## 8. Known limitations and unfinished items

- Waiting on #126 and #138 for the installation callback and webhook serving path.
- Open questions for owners: none for this storage scope.

## 9. Git

- Base branch: main
- Base commit SHA: d2308548296d1799104dbe296ba5385f2f96ecc9
- Implementation branch: 125-add-github-ingress-tables
- Reviewed implementation commit SHA: eb465de167de77347116303b27560b9940e784e7
- Pushed to origin: no
- Working tree at handoff: clean at the implementation commit
- PR: UNAVAILABLE - branch is local

## 10. Instructions for Claude's review

- Review range: `d2308548296d1799104dbe296ba5385f2f96ecc9...eb465de167de77347116303b27560b9940e784e7`
- Focus first on: PostgreSQL deduplication, claimed-ID separation and cross-schema constraints.
- Security surfaces touched (A-K from the security invariants): H (GitHub metadata storage), K (deduplication).
- Documentation consistency check needed: yes, T-13 to T-15 and ADR-018 rules 2.4 and 3.
- Commands to re-run: focused #125 PostgreSQL suite, Drizzle Kit check and no-drift generation.
- Out of scope, don't review: callback, webhook controller, crypto, retention workers and trigger-to-run workflow.

## Fix round 1

- Previous reviewed SHA: `eb465de167de77347116303b27560b9940e784e7`
- New implementation SHA: `f32cb725d3d10304f93e0b5a1b926707beb002b9`

| Finding | Change | Evidence |
|---|---|---|
| R125-01 | Added a partial unique index for connected GitHub repository IDs and documented the owner decision in T-14. | `allows a GitHub repository to be linked again after its previous project disconnects` |
| R125-02 | Added a database trigger preventing changes to the project/repository binding. | `reserves an external installation ID until its active link is removed` checks both immutable columns. |
| R125-03 | Added negative cases for commit SHA, duplicate count, invalid-row repository/commit/run metadata, and a claimed ID on verified rows. | `refuses verified keys or body-derived metadata on invalid-signature rows` |
| R125-04 | Branded the webhook delivery primary key as `WebhookDeliveryId`. | API typecheck. |

Commands re-run: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test --filter @chainops/api` PASS (273 tests); `pnpm test:int --maxWorkers=1 --testTimeout=30000` PASS (205 tests / 26 files); `pnpm --filter @chainops/api exec drizzle-kit check` PASS; `pnpm db:generate --name m1_repository_identity_drift` PASS (no schema changes).

Unresolved review findings: none. The project-delete action that disconnects the repository remains an ASSUMPTION from the owner decision and needs a follow-up alongside #126.

## Fix round 2

- Previous reviewed SHA: `f32cb725d3d10304f93e0b5a1b926707beb002b9`
- New base SHA: `268f6321e1bea9aaf946c8396729e02d51434b7c` (previous base: `d2308548296d1799104dbe296ba5385f2f96ecc9`)
- New implementation SHA: `bb5370d4eaaf8a9d651abb78b0649c7b93f8301a`
- Range-diff pair: old `d230854...f32cb72`; new `268f632...bb5370d`.

| Finding | Change | Evidence |
|---|---|---|
| R125-05 | Rebased onto current main, discarded the colliding unmerged migrations, and regenerated ingress SQL/snapshots as `0013` plus custom foreign keys and trigger as `0014`. | Drizzle check, no-drift generation and full integration suite. |
| R125-06 | Added the required `[AC-M1.1.F02]` test ID. The raw fixture insert remains for a second platform project; moving this into shared M5 test fixtures is outside this ticket’s approved module scope. | The new repository relink integration test; existing suite setup. |

Commands: `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm test --filter @chainops/api` PASS (279 tests); `pnpm test:int --maxWorkers=1 --testTimeout=30000` PASS (210 tests / 28 files); `pnpm --filter @chainops/api exec drizzle-kit check` PASS; `pnpm db:generate --name m1_github_ingress_drift` PASS (no schema changes).

R125-06 remains a Low warning for the raw SQL fixture setup; all other review findings are fixed. The project-delete disconnect behavior remains the previously recorded ASSUMPTION and follow-up for #126/M5.

## Fix round 3

- Previous reviewed SHA: `bb5370d4eaaf8a9d651abb78b0649c7b93f8301a` (base `268f6321e1bea9aaf946c8396729e02d51434b7c`)
- New base SHA: `d3633c7263c4667112d17b280ae851d6365f9090`
- New implementation SHA: `8e16e89ef2276dde65ffcd27f4e1c2d72b12d60f`
- Range-diff pair: old `268f632...f6f93e0`; new `d3633c7...4527ea5`.

| Finding | Change | Evidence |
|---|---|---|
| R125-07 | Kept #126's `github-installations.table.ts` and T-13 migration; #125 now generates only T-14/T-15 tables as `0014` and adds only the project FK and immutable binding trigger in custom `0015`. Removed duplicate T-13 assertions from this phase. Updated #125's issue scope and served requirements. | `0014_m1_add_github_ingress_tables.sql` creates only `repositories` and `webhook_deliveries`; the focused ingress suite passes. |
| R125-06 | Requirement ID is present. The test's raw `platform.projects` insert remains; shared M5 fixture changes are outside this ticket's module scope. | `[AC-M1.1.F02] allows a GitHub repository to be linked again after its previous project disconnects`. |

Commands: `pnpm lint` PASS; `pnpm typecheck` PASS; focused `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/modules/m1-pipeline/infra/tables/github-ingress.int.spec.ts` PASS (5 tests); `pnpm --filter @chainops/api exec drizzle-kit check` PASS; `pnpm db:generate --name m1_github_ingress_drift` PASS (no schema changes).

Full integration command `pnpm test:int --maxWorkers=1 --testTimeout=30000` was run twice and failed both times. The latest run had 4 failing files and 39 failed tests, plus one worker `SIGABRT`; failures included duplicate fixture user IDs (`23505 users_pkey`) in M5 tests. The #125 ingress integration file passed in the focused run. This remains unresolved and needs a green full-suite run before merge.

R125-06 remains a Low warning pending owner acceptance or a later shared-fixture improvement. The project-delete disconnect behavior remains the recorded ASSUMPTION and follow-up alongside #126/M5.

## Fix round 4

- Previous reviewed SHA: `8e16e89ef2276dde65ffcd27f4e1c2d72b12d60f` (base `d3633c7`)
- New implementation SHA: `46c26b78a481bfe9be1999d11093d6558e538775` (base `d3633c7`). Commit message reworded only; `git diff 8e16e89 46c26b7` is empty (identical tree).

| Finding | Change | Evidence |
|---|---|---|
| R125-08 | §4 now lists the real file set. Code commit reworded to `feat(m1): add github repository and delivery tables` (keeps `Refs #125`); the PR uses the same title. | `git diff --name-status d3633c7...46c26b7`; empty `git diff 8e16e89 46c26b7` |
| R125-09 | Draft PR opened to `main` with `Closes #125`. | PR link in review round 5 |
| R125-06 | Accepted as Low by Trishan Fernando (M1 owner), 2026-12-06; replace the raw `platform.projects` insert when shared fixtures gain a second project. | Owner decision |
| R125-10 | Trishan Fernando (M1 owner), 2026-12-06: #125 may merge when its full integration result matches `main`'s; the pre-existing failures are tracked in a separate issue. | Owner decision; issue link in review round 5 |

