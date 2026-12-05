# Claude Review - #101 test(platform): add Testcontainers harness, fixtures and stand-in layout

## 1. Phase and reviewed revision
- Handoff: docs/reviews/101/handoff.md
- Module / developer / tool: platform / Dulmina03 / Claude Code
- Review range: feed5b2c23eeb401e54fde077165e1b9bfde1749...0bd6a39b67571b4a88bc5f45147bf7275dc07df5 (branch 101-testcontainers-harness-fixtures-standins, PR https://github.com/intelli-collective/ChainOps/pull/316)
- Revision check: handoff matches the code (merge-base = stated base; changed files match; only `docs/reviews/101/handoff.md` after the reviewed SHA)
- Reviewer: Claude (Opus 5.5), 2026-12-05. Note: same session that wrote the code; the lead's human review is the independent check.
- Skills applied: code-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three ACs met locally; CI is unverified because the repository has no workflow yet (same as #87), and two Medium items should be fixed before modules start using the harness.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R101-01 | Medium | apps/api/test/support/stand-ins/README.md:43 | README tells providers to put the suite in `src/modules/<mX>/public/<facade>.contract.ts`. That file is not a `*.spec.ts`, so `tsconfig.build.json` (`rootDir: src`, excludes only `src/**/*.spec.ts`) would compile it, and its import of `test/support/contract-suite.ts` lies outside `rootDir` and pulls vitest into the build. ADR-010 rule 6 places the suite in `<facade>.int.spec.ts`. | Define and run the suite inside `public/<facade>.int.spec.ts` as ADR-010 says, and update the README. | CONFIRMED (config read) | Open |
| R101-02 | Medium | apps/api/test/support/db/test-database.ts:21-26 | `testDatabase()` calls `afterAll` lazily, usually from inside a running test (the sample spec's first call is in a test body). Vitest 5 `afterAll` just adds to `getCurrentSuite()` with no guard (`vitest/dist/chunks/run.*.js`), so the hook may attach after the file's hooks were read and never run. Then each file's pool (max 10) stays open; with many integration files in one worker this can reach PostgreSQL's `max_connections`. | Create the pool and register `afterAll` at module top level (or export a `useTestDatabase()` called at file top level). | POSSIBLE - confirm by logging in the hook or counting `pg_stat_activity` after several files | Open |
| R101-03 | Low | apps/api/test/support/db/test-database.int.spec.ts:39-55 | If one concurrent test fails before `arrive()`, the other waits on `bothWritten` until the test timeout. | Accept, or add a short `Promise.race` timeout with a clear message. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Sample `*.int.spec.ts` passes locally and in CI | Partially met | Met locally; CI UNVERIFIED | `pnpm test:int` 13/13 PASS; no `.github/` workflow exists |
| Two tests in parallel do not see each other's rows | Met | Met | `[#101 AC2] test left/right sees only its own rows` (both transactions open together via barrier) + `leaves no rows behind` |
| README explains how to add a stand-in and its contract suite | Met | Met (see R101-01 for the file location) | apps/api/test/support/stand-ins/README.md |
Not counted as requirements: fixture ID values, placeholder user names and `.example` e-mails (ASSUMPTION in `fixtures/index.ts`).

## 7. Security observations
No security surface (A-K) touched: test-only code. Container and role passwords are random per run and never logged; fixtures contain no URLs, keys or tokens (`[TST-07]` test). No `.env` access. No AI co-author trailers (`grep -ic co-authored-by` = 0).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | PASS | PASS |
| `pnpm typecheck` | PASS | PASS |
| `pnpm --filter @chainops/api test` | PASS (18) | PASS (18) |
| `pnpm test:int` | PASS (13) | PASS (13) |
- Coverage and the quality of the tests: the isolation test proves real overlap (both uncommitted rows exist when each test reads); fixtures test checks UUIDv7 format, uniqueness, links and no secrets; contract-suite test checks fresh subject per test.
- Missing tests: pool closing per file (see R101-02).

## 9. Unverified items
- CI run of the integration project - verify once the CI workflow ticket adds `test-integration` (owner: Trishan).
- R101-02 runtime behaviour - verify as described in the finding.
- Coverage - not run (report-only in sprint 1, TST-15).

## Review round 2 - 2026-12-05
- Previous reviewed SHA: 0bd6a39b67571b4a88bc5f45147bf7275dc07df5; new reviewed SHA: c63a8b9a82d5793a19dc6e52b406c62bc5989147; delta reviewed: 0bd6a39..c63a8b9 (two fixup commits, apps/ only)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R101-01 | Open (Medium) | Fixed and verified | README now places the suite in `public/<facade>.int.spec.ts`; `tsconfig.build.json` excludes `src/**/*.spec.ts`, which matches `*.int.spec.ts` |
| R101-02 | Open (Medium, POSSIBLE) | Fixed and verified; original now CONFIRMED | Temporary log in the hook: at 0bd6a39 it never ran (pool leaked); at c63a8b9 it ran with `pool.ended = true`. Log removed, not committed |
| R101-03 | Open (Low) | Fixed and verified | Barrier gives up after 3 s (below Vitest's 5 s default) and clears its timer; `[#101 AC2]` tests PASS |

- Re-run: `pnpm lint` PASS, `pnpm typecheck` PASS, `pnpm --filter @chainops/api test` PASS (18), `pnpm test:int` PASS (13).
- New findings: none
- Decision: **PASS WITH WARNINGS** - no open findings; CI remains UNVERIFIED (no workflow in the repository, owner Trishan). Fixup commits must be autosquashed before the PR is marked ready (ADR-030 rule 5); the reviewed SHAs then change and the handoff records the new pair.
