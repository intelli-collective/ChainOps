# Review Handoff - #140 run, stage and artifact tables with the status model

## 1. Phase

- Ticket: #140 / T-M1-009 - add run, stage and artifact tables with the status model
- Module: M1 Pipeline & Execution
- Developer: Trishan Fernando
- Development tool: Codex
- Date: 2026-12-06

## 2. Objective

Add T-17 through T-19 and the run and stage transition rules. This handoff covers the verified foundation while the allocation mechanism for run numbers is OPEN.

## 3. Implemented

- Added three M1-owned tables with project-scoped keys and forward-only migrations.
- Implemented pure run and stage transition rules and the canonical stage order.
- Added a database trigger that preserves recorded outcomes, config bindings, and finished runs.

## 4. Changed files

- A `apps/api/db/migrations/0010_m1_add_runs_stages_artifacts.sql`
- A `apps/api/db/migrations/0011_m1_run_integrity.sql`
- A `apps/api/db/migrations/meta/0010_snapshot.json`
- A `apps/api/db/migrations/meta/0011_snapshot.json`
- M `apps/api/db/migrations/meta/_journal.json`
- A `apps/api/src/modules/m1-pipeline/domain/run-status.spec.ts`
- A `apps/api/src/modules/m1-pipeline/domain/run-status.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/artifacts.table.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-runs.int.spec.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-runs.table.ts`
- A `apps/api/src/modules/m1-pipeline/infra/tables/pipeline-stages.table.ts`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md` - rules 1, 4, 6, 8 and 12.
- `docs/predev/03-Shared-Data/Shared-Tables.md` - SC-2 through SC-5, T-17 through T-19.
- `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` - SM-1, SM-2 and run, stage and artifact codes.
- `docs/predev/02-Platform/Database-Conventions.md` - DB-1, DB-2, DB-4, DB-7, DB-10, DB-14–15, DB-19 and DB-29–32.
- Requirements: M1.4.F02, FR-M1-051, BR-003 and BR-004.
- Not approved / open: LATER-M1-016 allocation strategy.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
| --- | --- | --- |
| #140 / AC-M1.4.F02 - all allowed and forbidden transitions | Met | Seven tests in `run-status.spec.ts` check all run-state pairs, stage status pairs in the tested run contexts, and the stage order. |
| #140 / AC-M1.4.F02 - an outcome cannot change once set | Met | The run transition matrix rejects outcome replacement. PostgreSQL rejects replacement and clearing before finish, and replacement after finish, in `pipeline-runs.int.spec.ts`. |
| #140 / FR-M1-051 - project-scoped run numbering | Partially met | The table enforces positive, per-project unique numbers. Allocation awaits the LATER-M1-016 owner decision. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
| --- | --- | --- | --- |
| `pnpm lint` | Workspace | PASS | 7 tasks successful. |
| `pnpm typecheck` | Workspace | PASS | 6 tasks successful. |
| `VITEST_MAX_WORKERS=1 pnpm test` | Unit | PASS | API 271, contracts 611, config 24, web 11. |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline/domain/run-status.spec.ts` | Status model | PASS | 7 tests. |
| `pnpm test:int --maxWorkers=1 --testTimeout=30000` | PostgreSQL 18 | PASS | 189 tests across 22 files. |
| `pnpm --filter @chainops/api exec drizzle-kit check` | Migration journal | PASS | No migration collisions. |
| `pnpm db:generate --name m1_check_run_schema` | Schema drift | PASS | No schema changes. |

- Coverage: UNAVAILABLE - coverage reporting was off.
- Not run, and why: E2E and Hardhat. #140 adds no browser flow or chain execution.
- Test limitations: Run creation, execution and allocation integration are outside this verified revision.

## 8. Known limitations and unfinished items

- OPEN (LATER-M1-016): DB-2 fixes the scope and uniqueness of run numbers. The deferred-decision file proposes a per-project counter. Confirm whether to use a transaction lock and the next number in existing run rows, or a dedicated private counter table. Recommendation: transaction lock, to keep the migration within the three ticket tables.
- Open questions for owners: M1 owner to decide LATER-M1-016 before completing the phase.

## 9. Git

- Base branch: main
- Base commit SHA: 6fe4aaae64ca6d4e8b222d5d84560feb51efbe68
- Implementation branch: 140-add-run-stage-tables
- Reviewed implementation commit SHA: 8a86acf7d42bbc9132339c202b08527653d67912
- Pushed to origin: no
- Working tree at handoff: clean at the implementation commit before adding this handoff
- PR: UNAVAILABLE - branch is local

## 10. Instructions for Claude's review

- Review range: `6fe4aaae64ca6d4e8b222d5d84560feb51efbe68...8a86acf7d42bbc9132339c202b08527653d67912`
- Focus first on: outcome immutability, stage rules and project-scoped foreign keys.
- Security surfaces touched (A-K from the security invariants): B (project binding), F (artifact evidence storage).
- Documentation consistency check needed: yes, compare T-17 through T-19 and SM-1/SM-2.
- Commands to re-run: focused run-status tests, PostgreSQL integration suite, and Drizzle Kit check.
- Out of scope, don't review: executor, HTTP routes, cross-module facades, and the still-open allocation strategy.
