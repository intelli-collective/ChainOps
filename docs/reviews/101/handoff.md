# Review Handoff - #101 test(platform): add Testcontainers harness, fixtures and stand-in layout

## 1. Phase
- Ticket: #101 / T-P-012 - test(platform): add Testcontainers harness, fixtures and stand-in layout
- Module: platform (shared infra; reviewer: lead)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Let every module write integration tests on a real PostgreSQL and consume other modules through
stand-ins from day one: shared container + migrations, per-test isolation, fixed-ID fixtures,
stand-in layout and a contract-suite helper.

## 3. Implemented
- Vitest `integration` project global setup: one `postgres:18-alpine` container per run, `chainops_app` / `chainops_migrator` roles as in #87, migrations applied once via `src/migrate.ts`, app URL handed to tests with `provide`/`inject`.
- Test-only `chainops_test.isolation_probe` table, created in the test container only (no migration).
- `testDatabase()` (per-file pool as `chainops_app`, worker settings) and `withRollbackTx(body)` (real transaction, always rolled back).
- Sample `test-database.int.spec.ts`: migrated schemas visible, error pass-through, two concurrent tests isolated, nothing left behind.
- Fixtures `fx` (users by role, org "ChainOps Team", project "ChainVault", run-approver developer) with fixed UUIDv7 IDs and a unit test for format, links and no secrets.
- `defineContractSuite<T>(contract, suite)` returning a runner for `"real"` / `"stand-in"`, with a toy unit test.
- `stand-ins/m1..m5/` folders and `stand-ins/README.md` (how to add a stand-in and its contract suite).
- `vitest.config.ts` picks up `test/**` specs; `tsconfig.json` includes `test`.

## 4. Changed files
```
A	apps/api/test/support/contract-suite.spec.ts
A	apps/api/test/support/contract-suite.ts
A	apps/api/test/support/db/global-setup.ts
A	apps/api/test/support/db/test-database.int.spec.ts
A	apps/api/test/support/db/test-database.ts
A	apps/api/test/support/fixtures/fixtures.spec.ts
A	apps/api/test/support/fixtures/index.ts
A	apps/api/test/support/stand-ins/README.md
A	apps/api/test/support/stand-ins/m1/.gitkeep
A	apps/api/test/support/stand-ins/m2/.gitkeep
A	apps/api/test/support/stand-ins/m3/.gitkeep
A	apps/api/test/support/stand-ins/m4/.gitkeep
A	apps/api/test/support/stand-ins/m5/.gitkeep
M	apps/api/tsconfig.json
M	apps/api/vitest.config.ts
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-010-testing.md - rules 2, 6, 7, 9-12
- docs/predev/02-Platform/Testing-Conventions.md - TST-03, TST-04, TST-06, TST-07, TST-10, TST-11
- docs/predev/02-Platform/Repository-Structure.md - §6 (test locations)
- apps/api/src/platform/db/database.int.spec.ts (#87) - role setup copied
- Not approved / open: fixture ID values and placeholder user names/e-mails (ASSUMPTION in `fixtures/index.ts`)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A sample `*.int.spec.ts` passes locally and in CI | Partially met | `[#101 AC1] runs on the migrated container as chainops_app` passes locally (`pnpm test:int`); CI not verified - no `.github/` workflow exists yet |
| Two tests in parallel do not see each other's rows | Met | `[#101 AC2] test left/right sees only its own rows` (`it.concurrent`, barrier holds both transactions open) + `[#101 AC2] leaves no rows behind` |
| README explains how to add a stand-in and its contract suite | Met | `apps/api/test/support/stand-ins/README.md` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | |
| `pnpm test` (in `apps/api`) | api unit, 7 files | PASS | 18 tests, 7 new |
| `pnpm test:int` | api integration, 2 files | PASS | 13 tests: 5 new + 8 from #87; Docker 29.7.2 |
- Coverage: UNAVAILABLE - not run (report-only in sprint 1, TST-15)
- Not run, and why: CI - no workflow in the repo yet
- Test limitations: run on one Linux machine with Docker Desktop

## 8. Known limitations and unfinished items
- `withRollbackTx` covers code that takes `tx` (`…InTx`). Code that opens its own top-level transaction needs a fresh-schema helper (follow-up ticket if a module needs it).
- `database.int.spec.ts` (#87) still starts its own container; left as is (out of scope).
- Fixtures cover users, org and project only; the rest of the ADR-010 rule 9 set comes with each owning module's seeder.
- Open questions for owners: are the fixture ID values and placeholder user names acceptable (lead)?

## 9. Git
- Base branch: main
- Base commit SHA: feed5b2c23eeb401e54fde077165e1b9bfde1749
- Implementation branch: 101-testcontainers-harness-fixtures-standins
- Reviewed implementation commit SHA: 0bd6a39b67571b4a88bc5f45147bf7275dc07df5
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/316 (draft)

## 10. Instructions for Claude's review
- Review range: `feed5b2c23eeb401e54fde077165e1b9bfde1749...0bd6a39b67571b4a88bc5f45147bf7275dc07df5`
- Focus first on: `test/support/db/test-database.ts` (rollback correctness, pool lifetime) and `test/support/db/global-setup.ts` (role setup, secrets).
- Security surfaces touched (A-K): none (test-only code; random per-run passwords)
- Documentation consistency check needed: yes - README vs ADR-010 rule 6 and Repository-Structure §6
- Commands to re-run: `pnpm --filter @chainops/api test`, `pnpm test:int`
- Out of scope, don't review: `apps/api/src/**`, `packages/**`

## Fix round 1
- Previous reviewed SHA: 0bd6a39b67571b4a88bc5f45147bf7275dc07df5; new reviewed SHA: c63a8b9a82d5793a19dc6e52b406c62bc5989147 (fixup commits, to be autosquashed before the PR is marked ready)
- Base unchanged: feed5b2c23eeb401e54fde077165e1b9bfde1749

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R101-01 | README keeps the suite inside `public/<facade>.int.spec.ts` (ADR-010 rule 6) and says why a non-spec file under `src/` must not hold it | apps/api/test/support/stand-ins/README.md | doc only |
| R101-02 | `afterAll` now registered at module top level; pool created lazily | apps/api/test/support/db/test-database.ts | Temporary log in the hook: old code never ran it, new code logs `ended = true` (log removed before commit) |
| R101-03 | Barrier waits at most 3 s, under Vitest's 5 s default, then fails with a clear message; timer is cleared | apps/api/test/support/db/test-database.int.spec.ts | `[#101 AC2]` tests still PASS |

- Re-run: `pnpm lint` PASS, `pnpm typecheck` PASS, `pnpm --filter @chainops/api test` PASS (18), `pnpm test:int` PASS (13)
- Not fixed: none

### Fix round 1 - autosquash and rebase
- Fixups squashed and branch rebased onto the latest main (main gained only two spike-result docs).
- Old base / head: feed5b2c23eeb401e54fde077165e1b9bfde1749 / c63a8b9a82d5793a19dc6e52b406c62bc5989147
- New base: b58fd0a9a93588227177166696b676a3c110b034
- New reviewed implementation commit SHA: 8353618f88aa16e1aa0d4bf13b33854218fcf68d
- Check: `git range-diff feed5b2..c63a8b9 b58fd0a9a93588227177166696b676a3c110b034..8353618f88aa16e1aa0d4bf13b33854218fcf68d` shows the code unchanged apart from the squashed fixups.
- Re-run on the new head: `pnpm lint` PASS, `pnpm typecheck` PASS, `pnpm --filter @chainops/api test` PASS (18), `pnpm test:int` PASS (13)
