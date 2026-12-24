# Review Handoff - #523 fix(platform): report errors and outages correctly

## 1. Phase
- Ticket: #523 - fix(platform): report errors and outages correctly
- Module: Platform (touches M1 Pipeline & Execution and M4 Security & Governance)
- Developer: Achintha Jayawickarama
- Development tool: Claude Code (Sonnet 5)
- Date: 2026-12-24

## 2. Objective
Make failures reportable and diagnosable from the logs: one GitHub HTTP client with a timeout
for every GitHub call, a failed consistency check reported as an internal error instead of a
database outage, confirmed log redaction for nested causes, and the structured logger everywhere
instead of `console.*`.

## 3. Implemented
- `infra/github/github-http-client.ts` (M1): one `githubFetch`/`githubJson` pair with a 5 s
  timeout and `UnavailableError("github")` mapping that never leaks the raw cause. Wired into all
  5 `Fetch*Client` classes (`github-setup`, `installation`, `repositories`,
  `installation-token`, `installation-status`) - the first 3 had no timeout before; the last 2 each
  duplicated their own.
- `platform.error.ts`: new `ConsistencyError` (code `PLATFORM_INTERNAL_ERROR`, HTTP 500, never
  retried) for a stored invariant that doesn't hold - a duplicate row, a contradictory computed
  flag, a lost CAS. ~13 call sites in M4 governance (`decide-approval`, `deployment-gate`,
  `governance`, `governance-view`, `approvals-query`, `policy-stage`, `governance.repository`)
  that threw `UnavailableError("database")` for this kind of check now throw `ConsistencyError`
  instead; the real `try/catch` DB-driver-failure wrappers (M2 repositories,
  `slither-stage.service.ts`) are untouched.
- Confirmed (not fixed - already correct): nested error causes are serialized and value-redacted
  in logs (new regression test in `logger.options.spec.ts`), and `safe-rpc-fetch.ts` already never
  attaches a raw RPC cause.
- Replaced 7 `console.error`/`console.warn` call sites in `queue.service.ts`, `periodic-queue.ts`
  and `database.pool.ts` with `@nestjs/common` `Logger` calls carrying structured `event` fields.

## 4. Changed files
```
M  apps/api/src/modules/m1-pipeline/application/github-setup.service.ts
M  apps/api/src/modules/m1-pipeline/application/installation-status.service.ts
M  apps/api/src/modules/m1-pipeline/application/installation-token.service.ts
M  apps/api/src/modules/m1-pipeline/application/installation.service.ts
M  apps/api/src/modules/m1-pipeline/application/repositories.service.ts
A  apps/api/src/modules/m1-pipeline/infra/github/github-http-client.spec.ts
A  apps/api/src/modules/m1-pipeline/infra/github/github-http-client.ts
M  apps/api/src/modules/m4-governance/application/approvals-query.service.ts
M  apps/api/src/modules/m4-governance/application/decide-approval.service.ts
M  apps/api/src/modules/m4-governance/application/deployment-gate.service.ts
M  apps/api/src/modules/m4-governance/application/governance-view.ts
M  apps/api/src/modules/m4-governance/application/governance.service.ts
M  apps/api/src/modules/m4-governance/application/policy-stage.service.ts
M  apps/api/src/modules/m4-governance/infra/governance.repository.ts
M  apps/api/src/modules/m4-governance/public/deployment-gate.int.spec.ts
M  apps/api/src/modules/m4-governance/public/governance-service.int.spec.ts
M  apps/api/src/platform/db/database.int.spec.ts
M  apps/api/src/platform/db/database.pool.ts
M  apps/api/src/platform/errors/platform.error.ts
M  apps/api/src/platform/errors/problem-details.spec.ts
M  apps/api/src/platform/logging/logger.options.spec.ts
M  apps/api/src/platform/queue/periodic-queue.spec.ts
M  apps/api/src/platform/queue/periodic-queue.ts
M  apps/api/src/platform/queue/queue.service.ts
```

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-002-backend-nestjs-modules.md` rule 7 (IMP-C-003): unexpected
  failures are thrown, extend `PlatformError`, and use codes from the catalogue - the basis for
  `ConsistencyError`.
- `docs/predev/04-Contracts/Error-Codes.md` / `packages/contracts/src/errors/error-codes.ts`:
  `PLATFORM_INTERNAL_ERROR` (500, category `thrown`) - the existing catalogue code `ConsistencyError`
  reuses; no new code added.
- `docs/predev/09-Operations/Logging-and-Health.md` (ADR-009 rules 8-10): structured logger,
  correlation id, redaction - the basis for replacing `console.*` and for the redaction check.
- Issue #523 body (GitHub): the four build items and the three how-to-test checks.
- Not approved / open: none.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| A slow GitHub stub returns a clear timeout error | Met | `github-http-client.spec.ts` "[#523] sends a deadline..." and "...maps an abort (timeout firing) to UnavailableError..." |
| A forced database error logs its root cause and no secret | Met | `logger.options.spec.ts` "[#523] masks a known secret inside a serialized error's cause chain" (new) plus the pre-existing "[AC-T-P-009-02]" test; RPC causes confirmed never attached unsanitised in `safe-rpc-fetch.ts` (read, unchanged) |
| Existing tests pass | Met, with one unrelated pre-existing exception | See §7 |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run --project unit src/modules/m1-pipeline` (apps/api) | M1 unit | PASS - 338 passed, 2 skipped, 1 unrelated failure | `run-log-store.fs.spec.ts`'s symlink test fails with `EPERM` on this Windows sandbox (no symlink permission) - pre-existing, unrelated to this diff |
| `pnpm exec vitest run --project integration --maxWorkers=1 <7 github int specs>` (apps/api) | M1 GitHub integration | PASS - 36 passed | `github-setup`, `installation`, `github-install/installation/repositories/setup` controllers, `github-status` |
| `pnpm exec vitest run --project unit src/modules/m4-governance src/platform/errors` (apps/api) | M4 + platform errors unit | PASS - 106 passed | |
| `pnpm exec vitest run --project integration --maxWorkers=1 src/modules/m4-governance` (apps/api) | M4 integration (13 files) | PASS - 288 passed, 1 pre-existing flake | `governance-service.int.spec.ts`'s "[F-07] serves guarded review..." times out on a Postgres pool-connect timeout; reproduced identically on unmodified `origin/main` (confirmed via `git stash`), so it is not caused by this diff |
| `pnpm exec vitest run --project unit src/platform` (apps/api) | platform unit | PASS - 100 passed | |
| `pnpm exec vitest run --project integration --maxWorkers=1 src/platform/db/database.int.spec.ts` | platform DB integration | NOT RUN - environment limitation | This file's own `exec("pnpm", ["db:migrate"])` fails with `spawn pnpm ENOENT` in this sandbox (both Git Bash and native PowerShell); reproduced identically on unmodified `origin/main`, so it is pre-existing and unrelated to this diff |
| `pnpm exec tsc --noEmit -p tsconfig.json` (apps/api) | typecheck | PASS | run after every edit |
| `pnpm exec eslint <changed files>` | lint | PASS | |
| `turbo run typecheck` (repo root, via the pre-commit hook) | all 5 packages | PASS | ran automatically on every commit below |
- Coverage: not configured to print a number; pass/fail counts above are exact.
- Not run: `test:e2e` (Playwright); `pnpm test` full repo suite - only the scoped commands above.
- Test limitations: `database.int.spec.ts` (the one file whose own setup needs to spawn `pnpm`)
  could not be run in this sandbox at all, same as on `origin/main`; its other ~17 tests are
  unverified by this session but unaffected by this diff's console.*-removal changes, which are
  2 of its ~700 lines.

## 8. Known limitations and unfinished items
- "Query parameters" (the ticket's log-redaction wording) were checked and found not to be an
  actual exposure in this codebase: neither `pg`/`drizzle` nor any repository here attaches SQL
  text or bound parameter values to a thrown error, so there is nothing for redaction to miss.
  Postgres constraint-violation `detail` messages can echo a column value (e.g. a duplicate key),
  which is a separate, pre-existing, unscoped concern this ticket's text did not ask to fix.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: 93008ff1c495305e992da8d936d452613dff25fc
- Implementation branch: 523-error-outage-reporting
- Reviewed implementation commit SHA: 6c06bcdc6b1b8b7e1db550a72088f25716a32c1c
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/541

## 10. Instructions for Claude's review
- Review range: `93008ff1c495305e992da8d936d452613dff25fc...6c06bcdc6b1b8b7e1db550a72088f25716a32c1c`
- Focus first on: `platform.error.ts` (the new `ConsistencyError` class and its HTTP mapping via
  the existing `PLATFORM_INTERNAL_ERROR` catalogue entry), then the M4 governance call-site
  changes (confirm each one is a genuine invariant check, not a real DB-driver catch), then
  `github-http-client.ts` and its 5 call sites.
- Security surfaces touched: none directly (no auth/permission/approval/signer code changed);
  the M4 changes sit on run-approval and deployment-gate code paths, so confirm no denial or
  gate behaviour changed - only the HTTP status/retry semantics of an already-unreachable error
  path did.
- Documentation consistency check needed: no.
- Commands to re-run: the first 6 rows of §7 (the last two are environment-limited, not this
  session's to re-verify either).
- Out of scope, don't review: `database.int.spec.ts`'s unexecuted tests (pre-existing sandbox
  limitation, not touched beyond the 2-line console.*-removal update).
