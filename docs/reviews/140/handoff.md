# Review Handoff - #140 run, stage and artifact tables with the status model

## 1. Phase

- Ticket: #140 / T-M1-009 - add run, stage and artifact tables with the status model
- Module: M1 Pipeline & Execution
- Developer: Trishan Fernando
- Development tool: Codex
- Date: 2026-12-06

## 2. Objective

Add T-17 through T-19, enforce the run and stage transition rules, and allocate run numbers per project.

## 3. Implemented

- Added three M1-owned tables with project-scoped keys and forward-only migrations.
- Implemented pure run and stage transition rules and the canonical stage order.
- Added a database trigger that preserves recorded outcomes, config bindings, and finished runs.
- Added project-scoped number allocation. The creator inserts the run in the same Read Committed transaction that acquires the lock.

## 4. Changed files

- A `apps/api/db/migrations/0010_m1_add_runs_stages_artifacts.sql`
- A `apps/api/db/migrations/0011_m1_run_integrity.sql`
- A `apps/api/db/migrations/meta/0010_snapshot.json`
- A `apps/api/db/migrations/meta/0011_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m1-pipeline/domain/run-status.spec.ts`
- A `apps/api/src/modules/m1-pipeline/domain/run-status.ts`
- A `apps/api/src/modules/m1-pipeline/infra/run-number.repository.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/artifacts.table.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-runs.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-runs.table.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-stages.table.ts`
- A `docs/reviews/140/handoff.md` (initial handoff committed before the allocator).

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rules 1, 4, 6, 8 and 12.
- `docs/predev/03-Shared-Data/Shared-Tables.md` - SC-2 through SC-5, T-17 through T-19.
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - SM-1, SM-2 and run, stage and artifact codes.
- `docs/predev/02-Platform/Database-Conventions.md` - DB-1, DB-2, DB-4, DB-7, DB-10, DB-14–15, DB-19 and DB-29–32.
- Requirements: M1.4.F02, FR-M1-051, BR-003 and BR-004.
- Owner decision, 2026-12-06: LATER-M1-016 uses a transaction-scoped per-project advisory lock and the next number from existing rows.
- Not approved / open: none.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #140 / AC-M1.4.F02 - all allowed and forbidden transitions | Met | Seven tests in `run-status.spec.ts` check all run-state pairs, stage status pairs in the tested run contexts, and the stage order. |
| #140 / AC-M1.4.F02 - an outcome cannot change once set | Met | The run transition matrix rejects outcome replacement. PostgreSQL rejects replacement and clearing before finish, and replacement after finish, in `pipeline-runs.int.spec.ts`. |
| #140 / FR-M1-051 - project-scoped run numbering | Met | PostgreSQL tests verify start at 1 for each project, four concurrent inserts with distinct consecutive numbers, and reuse after rollback. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint` | Workspace | PASS | 7 tasks successful. |
| `pnpm typecheck` | Workspace | PASS | 6 tasks successful. |
| `VITEST_MAX_WORKERS=1 pnpm test` | Unit | PASS | API 271, contracts 611, config 24, web 11. |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline/domain/run-status.spec.ts` | Status model | PASS | 7 tests. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` | PostgreSQL 18 | PASS | 191 tests across 22 files, including the four run-table and numbering tests. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration journal | PASS | No migration collisions. |
| `pnpm db:generate --name m1_check_run_schema` | Schema drift | PASS | No schema changes. |

- A preliminary full integration run hit stale dependency links after the temporary worktree was recreated. A frozen-lockfile install resolved it, and the complete rerun passed.
- Coverage: UNAVAILABLE - coverage reporting was off.
- Not run, and why: E2E and Hardhat. #140 adds no browser flow or chain execution.
- Test limitations: The PostgreSQL tests perform real inserts. The webhook ingress and worker will call the allocator when their own entry points land.

## 8. Known limitations and unfinished items

- The run creator must use Read Committed and insert the assigned number in the same transaction. Locking and reading are separate statements so a waiting transaction sees the committed insert.
- Open questions for owners: none.

## 9. Git

- Base branch: main
- Base commit SHA: d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2
- Implementation branch: 140-add-run-stage-tables
- Reviewed implementation commit SHA: a9e7e4d7e4e94e340ab61745f56c4b60c18a93dc
- Pushed to origin: pending at the time of this update
- Working tree at handoff: clean at the implementation commit before refreshing this handoff
- PR: UNAVAILABLE - draft creation follows this commit

## 10. Instructions for Claude's review

- Review range: `d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2...a9e7e4d7e4e94e340ab61745f56c4b60c18a93dc`
- Focus first on: outcome immutability, stage rules, project-scoped foreign keys and number allocation across transactions.
- Security surfaces touched (A-K from the security invariants): B (project binding), F (artifact evidence storage), K (concurrent allocation and rollback).
- Documentation consistency check needed: yes, compare T-17 through T-19 and SM-1/SM-2.
- Commands to re-run: focused run-status tests, PostgreSQL integration suite, and Drizzle Kit check.
- Out of scope, don't review: executor, HTTP routes, and cross-module facades.


## Rebase before draft PR

- Previous range: `6fe4aaae64ca6d4e8b222d5d84560feb51efbe68...4d66d4241a5f07af8899d3809de91239100fe19b`.
- The commits added to main were documentation only. Application source, migrations, package files and tests match the revision that passed the full suite above.
- `pnpm test:int --maxWorkers=1 --testTimeout=30000 src/modules/m1-pipeline/infra/tables/pipeline-runs.int.spec.ts` — PASS, 4 tests after rebasing.
- `pnpm --filter @chainops/api exec drizzle-kit check` — PASS after rebasing.
