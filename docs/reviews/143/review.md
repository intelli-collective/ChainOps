# Claude Review - #143 Project lifecycle guard and job permission re-checks

## 1. Phase and reviewed revision
- Handoff: docs/reviews/143/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (claude-sonnet-5-5)
- Review range: 9ca13bd...1d8b56e (branch 143-lifecycle-guard-for-job, PR https://github.com/intelli-collective/ChainOps/pull/360, draft)
- Revision check: handoff matches the code. `1d8b56e` exists; merge-base with `origin/main` is `9ca13bd` (the stated base); the 9 changed files equal the handoff list; the only change after `1d8b56e` is `docs/reviews/143/handoff.md`. No `Co-Authored-By` or "Generated with" in the range; all 3 commits are Conventional with `Refs #143`.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (tenant isolation / lifecycle surface only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - every acceptance criterion is met and verified; no Critical or High finding. One Medium (the lock itself is untested) and two Low items remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R143-01 | Medium | `apps/api/src/modules/m5-platform/infra/projects.repository.ts:71` | `findForShareInTx` is the point of ADR-020 rule 5.2 (archive `FOR UPDATE` must wait for a writer's guard), but no test shows the lock is taken. The first version of the query was invalid SQL and only the int tests caught it; a later edit that drops `.for("share")` would pass every test. The handoff states this limit. | Add a test that proves the lock: seed committed rows (own cleanup) and, from a second connection, expect `SELECT ... FOR UPDATE NOWAIT` on the project to fail with `55P03` while the guard's transaction is open; or capture the SQL in a unit test with a stubbed `tx`. | CONFIRMED (no such test exists) | Open - owner: M5 |
| R143-02 | Low | `application/project-lifecycle.service.ts:3` | The header says a failure to read is thrown as `UnavailableError`. That is true for `getLifecycle` only; `assertProjectActiveInTx` lets the raw driver error through. It still fails closed (the caller's transaction rolls back), so this is a wrong comment, not a hole. | Fix the comment, or wrap the read like `getLifecycle` (not inside a savepoint). | CONFIRMED | Open - owner: M5 |
| R143-03 | Low | `application/project-lifecycle.service.ts:11` | `M5_PROJECT_NOT_FOUND` carries "Project not found." Error-Codes.md line 68 says its message is the same as `PLATFORM_NOT_FOUND`: "Not found, or you don't have access." (`orgs.service.ts:35` uses that text). Two different bodies for the same 404 weakens the no-existence-leak rule if the message is shown. | Use the `PLATFORM_NOT_FOUND` text. | CONFIRMED | Open - owner: M5 |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Archived project gives PROJECT_ARCHIVED | Met | Met | `project-lifecycle.int.spec.ts` archived case on the real service (re-run PASS); `permission.service.int.spec.ts` [K17] `forJob` on an archived project; unit `permissions.policy.spec.ts` per-action archived table (line 367) |
| System action allowed only for its component | Met | Met | `for-job.int.spec.ts` [AC-T-M5-008-02] (20 actions x all components; user actor refused); the matrix agrees with Permission-Catalogue section 5 (all 20 rows and components compared) |
| Contract suite passes | Met | Met | C-002 suite, stand-in and real side; CI `test-integration` pass |
| Delivered twice (DoD) | Met | Met | [AC-T-M5-008-03]. Weak (a pure read is idempotent by nature) but it is what the DoD asks for |
| Tenant scope / ID-swap (DoD) | Met | Met | [AC-T-M5-008-01]: other-org and missing project are not found; SQL filters by org and project id |
| ADR-020 r6.0 payload-ID ownership check | Open | Not met, correctly reported OPEN | `JobEnvelope` has only `orgId`/`projectId`; needs a contract change (R4). Not part of the ticket's two listed ACs |
Not counted as requirements (proposals or open questions): `getLifecycle` returning `deleted` for missing/other-org projects (ASSUMPTION in code); K2 skipped in job re-checks (ASSUMPTION from #131).

## 7. Security observations
- Surfaces checked: authorization / tenant isolation and project lifecycle (the handoff's list). No auth, signer, key, webhook or sandbox code changed.
- Scope: both methods filter by `ctx.organizationId` and `projectId` in SQL; deleted projects and projects of deleted organizations read as not found. No cross-module table access (R3): the facade is the only export and is bound to the C-002 token.
- Fail-closed: the TEMP-STAND-IN binding is gone; a read failure never returns "active" (`getLifecycle` throws `UnavailableError`; the guard throws the driver error, see R143-02).
- Lock: `FOR SHARE` on the project row only, then read after the lock; correct under READ COMMITTED. Under REPEATABLE READ a concurrent archive would raise a serialization error, which also fails closed. Not exercised by a test (R143-01).
- `ctx.projectId` is not compared with the `projectId` argument; the organization scope still holds, so no isolation gap. Information only.
- `permission.service.ts` change is a comment only; no check was weakened (R1). No secrets in the diff (R7). No contract, shared table, enum, error code or queue change (R4).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest run --project integration` on `project-lifecycle.int.spec.ts`, `for-job.int.spec.ts`, `permission.service.int.spec.ts` | PASS (inside the 341) | PASS - 3 files, 29 tests |
| `pnpm --filter @chainops/api test:int -- src/modules/m5-platform` | PARTIAL (`database.int.spec.ts` `spawn pnpm ENOENT`) | not re-run in full; CI `test-integration` passes on the PR, so the failure is local to Windows |
| `pnpm --filter @chainops/api test` | PASS 331 | not re-run; CI `test-unit` passes |
| `pnpm lint`, `pnpm typecheck` | PASS | CI `lint`, `build`, `commitlint`, `commit-hygiene`, `pr-title`, `pr-body` all pass (`gh pr checks 360`) |
- Coverage and quality: the specs use real PostgreSQL in a rolled-back transaction, name the AC, and have negative cases. No `.skip` or `.only`. The component table in `for-job.int.spec.ts` is built from `SYSTEM_ACTION_RULES`, so on its own it cannot catch a wrong matrix row; the independent catalogue table in `permissions.policy.spec.ts` does, so I did not raise this as a finding.
- Missing tests: the lock (R143-01); the guard inside a caller's transaction that later rolls back (no effect expected, low value).

## 9. Unverified items
- Archive-versus-write race: UNVERIFIED (R143-01). A second-connection test would verify it.
- Coverage figures: UNAVAILABLE in the handoff; not measured.
- The lead's approval of the contract questions (payload-ID check, `getLifecycle` values) is not recorded; both are marked OPEN in the PR and the handoff.
