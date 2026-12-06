# Review Handoff - #118 ci(platform): add integration test and migrations-check jobs

## 1. Phase
- Ticket: #118 / T-P-014 - ci(platform): add integration test and migrations-check jobs
- Module: platform (lead path `.github/`, reviewer @Trishan0)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-06

## 2. Objective
Run the integration tests in CI, and catch migration conflicts before merge, including the SP-06
stale migration that `drizzle-kit check`, "no schema changes" and a fresh migrate all let through.

## 3. Implemented
- `ci.yml` `test-integration`: builds the workspace packages the api imports (`turbo build --filter=@chainops/api^...`), then `pnpm test:int` (Testcontainers on the runner's Docker).
- `ci.yml` `migrations-check` (PostgreSQL 18 service, trust auth, no password in the repo):
  1. `.github/scripts/migration-journal.mjs`: main's journal at `BASE_SHA` must be an unchanged prefix of the PR journal; `when` must strictly increase. A base without a journal is accepted. This is the SP-06 prototype with exported `checkJournal` and `::error` output.
  2. `drizzle-kit check`.
  3. `drizzle-kit generate`, then fail if `apps/api/db/migrations` changed (generate exits 0 when it writes a file).
  4. `.github/scripts/migrations-apply.sh`: as `chainops_migrator`, migrate an empty database, and a database that first has main's migrations (`git archive BASE_SHA`) and then the PR's. Both must have one `drizzle.__drizzle_migrations` row per journal entry.
- `.github/scripts/test/migration-journal.test.mjs`: 6 tests, run by the existing `test-unit` step.

## 4. Changed files
```
A	.github/scripts/migration-journal.mjs
A	.github/scripts/migrations-apply.sh
A	.github/scripts/test/migration-journal.test.mjs
M	.github/workflows/ci.yml
A	docs/reviews/118/handoff.md
```

## 5. Approved references
- docs/predev/07-Development-Plan/Spike-Results/SP-06.md - "What changes" 1 and 3, prototype script
- docs/predev/01-Decisions/ADR/ADR-004-orm-and-migrations.md - rules 5, 6
- docs/predev/02-Platform/Database-Conventions.md - DB-29 to DB-32
- docs/predev/01-Decisions/ADR/ADR-011-ci-images-compose-contract-rule.md - rule 1 (job list, pinned actions)
- docs/predev/01-Decisions/ADR/ADR-030-git-workflow-main-only.md - rule 7.1
- Not in scope: making the jobs required checks (GitHub ruleset, lead); the `migration` label (SP-06 "What changes" 2).
- ASSUMPTION: the upgrade step uses the PR's `dist/migrate.js` (with main's migration files) for main's migrations. If main's migrate code ever differs in a way that matters, this step needs main's build.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| The stale-migration scenario from SP-06 fails `migrations-check` | Met | `[T-P-014 migrations-check] rejects the SP-06 stale migration` and the not-rebased and edited-entry tests; the upgrade row count is a second guard |
| Integration job passes on `main` | Met | `test-integration` passes on #352 after the M1 test fix in #355 (first run 47638888411 failed on those M1 tests; see 8) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test .github/scripts/test/*.test.mjs` | CI scripts | 39/40 | the failure is the existing commitlint test, which needs `pnpm` on the PATH locally; green in CI `test-unit` |
| `BASE_SHA=<origin/main, 2241038, root commit> node .github/scripts/migration-journal.mjs` | real journal | exit 0 (all three) | root commit has no journal |
| `drizzle-kit check`, `drizzle-kit generate` | apps/api | PASS, "No schema changes" | local |
| `prettier --check` | changed files | PASS | |
| CI run 47638888411 | all jobs | `migrations-check` PASS; `test-integration` FAIL | before #355; the failures were M1 tests on main |
| CI on #352 after #355 | all jobs | PASS (11/11) | includes `test-integration` and `migrations-check` |
- Coverage: UNAVAILABLE - not measured
- Not run locally: both new jobs (no Docker); they ran only in CI.

## 8. Known limitations and unfinished items
- The first `test-integration` run was red because of two M1 test problems already on main. Trishan fixed them in #355 (merged); #352 is rebased on top:
  1. `github-install.controller.int.spec.ts` commits `seedTenancy` into the shared database and never deletes it, so `users.table.int.spec.ts` fails with duplicate key on the fixture users.
  2. `github-setup.controller.int.spec.ts`: Nest init fails and the worker aborts (SIGABRT); the logger is off, so the cause is not in the log.

## 9. Git
- Base branch: main
- Base commit SHA: 8cc3cb9
- Implementation branch: 118-ci-integration-migrations-check
- Reviewed implementation commit SHA: 30f27ab
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: #352

## 10. Instructions for Claude's review
- Review range: `8cc3cb9...30f27ab`
- Focus first on: `migrations-apply.sh` (directory swap with `git archive`, row count) and the `migrations-check` job (trust auth, `fetch-depth: 0`, `BASE_SHA`)
- Security surfaces touched (A-K from the security invariants): CI only; `permissions: contents: read` unchanged, no `pull_request_target`, actions pinned by SHA
- Documentation consistency check needed: no
- Commands to re-run: `node --test .github/scripts/test/migration-journal.test.mjs`
- Out of scope, don't review: the M1 test fix (#355)
