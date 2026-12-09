# Claude Review - #162 Add policy versions, evaluations and the default policy

## 1. Phase and reviewed revision
- Handoff: docs/reviews/162/handoff.md
- Module / developer / tool: M4 / Kaveesha Nethmal / Codex
- Review range: 6acbbb9d20d71d45300d0f2b8f7eaaf554b9c96f...1060abe6c8ad41ad2eb0fc2a205f356fe07c766e (branch `162-add-policy-versions-evaluations`, PR https://github.com/intelli-collective/ChainOps/pull/394)
- Revision check: the handoff matches the code. The reviewed SHA exists, `git merge-base origin/main 1060abe` = the stated base, `git diff --name-status` lists exactly the 16 handoff files, and `1060abe..a8a7229` adds only `docs/reviews/162/handoff.md`. `origin/main` is still `6acbbb9`.
- Reviewer: Claude, 2026-12-08
- Skills applied: code-review + security-deployment-review (surfaces B, C, K, limited to the DB layer and C-015) + documentation-consistency (LATER-M4-006, LATER-M4-015)

## 2. Overall decision
**PASS WITH WARNINGS** - T-24/T-25, the C-015 provider and the C-014 fail-closed binding match the Rule-0 files, the owner decisions and the ADR-022 r5.3 default. The CI evidence for the reviewed SHA is green. Two Low items stay open, one of them a DB-31 merge precondition.
Blocking items: none at the reviewed revision. If #392 merges first, R162-01 requires regeneration and a round 2 check of that delta.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R162-01 | Low | apps/api/db/migrations/meta/_journal.json:166-179 | DB-31: open PR #392 (M3) also adds `0023_*`/`0024_*` with snapshots and journal entries. Against current `main` the branch is compatible: `BASE_SHA=origin/main node .github/scripts/migration-journal.mjs` gives "ok", and CI `migrations-check` applied 25/25 fresh and upgrade. The owner comment plans for #392 to land first, so this pair will likely need regeneration before merge. | After whichever PR lands first, follow DB-31: restore `meta` from `origin/main`, delete both M4 SQL files, the snapshots and the journal entries, regenerate `m4_add_policy_versions_evaluations`, and re-create `0024` as `--custom` with identical SQL. Then re-run the journal check, `drizzle-kit check`, no-drift generate and fresh/upgrade apply, and add a handoff fix round for a delta review. Owner: Kaveesha Nethmal, coordinated with Trishan0. | POSSIBLE (depends on landing order) | Open |
| R162-02 | Low | apps/api/src/modules/m4-governance/application/policy.service.ts:73-79 | An incompatible retry (v1 exists with a different creator or content) throws `PLATFORM_VALIDATION_FAILED` on `path: "projectId"`. That is a state conflict, not invalid input. If M5 ever lets this escape to HTTP, the wizard shows a 400 field error on a field the user never typed. C-015 only says "throws", and the transaction rolls back correctly. Covered by `default-policy.int.spec.ts` ("refuses an incompatible retry"). | Keep the behaviour, but either add an `ASSUMPTION:` comment saying M5 maps C-015 throws to its own error, or use a non-field `PlatformError` here. No new error code without the R4 process. Owner: Kaveesha Nethmal. | CONFIRMED (behaviour); user impact POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| #162 contract suite passes | Met | Met | `defineContractSuite` runs the C-015 case against the stand-in and the real Nest binding (`default-policy.int.spec.ts`). The C-014 stand-in suite stays in `policy-service.int.spec.ts`. CI: 8 + 4 tests passed. |
| #162 default v1 exists after C-015 | Met | Met | `policy.service.ts:9-14,40-53` writes v1 with block `["high"]`, review `["medium"]`, `requireHumanApproval = true` and `reevaluatePendingRequested = false`, matching C-015 and the ADR-022 r5.3 default. The test checks persisted fields, caller visibility, rollback with the caller, equivalent retry after v2, and concurrent callers. |
| AC-M4.3.F01-01 | Met | Met | `policy_versions_project_id_version_key`, `version > 0`, NOT NULLs and both restrictive provider FKs are tested in `policy-evidence.int.spec.ts:29`. |
| AC-M4.3.F01-02 | Met | Met | The composite `(project_id, policy_version_id)` FK, the scoped `(project_id, run_id, supersedes_evaluation_id)` FK, the partial stage unique index and the supersession CHECK are tested in `policy-evidence.int.spec.ts:122`. |
Not counted as requirements (proposals or open questions): policy save and editor (C-014, LATER-M4-006 extensions), evaluator chronology, acyclicity and current lineage, scan/run evidence compatibility, T-26/T-27.

## 7. Security observations
- **B (caller scoping).** `createDefaultInTx` refuses non-user actors and a `ctx.projectId` that differs from the target (`policy.service.ts:30`). It relies on M5's `project.create` authorization and audit, as C-015 states. It does not check that the organization matches, which is acceptable because only M5 holds the call inside its own authorized transaction. There is no route or job, so R2 does not apply.
- **Transaction ownership (R11, BE-12).** All work runs on the caller's `tx`. There is no own transaction, network call or commit. A thrown error rolls back the whole project creation, and the rollback test proves no row survives.
- **K (retries and concurrency).** `ON CONFLICT (project_id, version) DO NOTHING` followed by a fresh `SELECT` is correct under READ COMMITTED. A blocked loser sees the committed winner, and a rolled-back winner lets the loser insert. The equivalence filter compares every caller-controlled column, and jsonb equality ignores key order. Under REPEATABLE READ or SERIALIZABLE the `40001` propagates, which is documented and tested. Equivalent retries return the original ID even after v2 exists.
- **C (evidence immutability).** `0024` revokes UPDATE, DELETE and TRUNCATE from `chainops_app` and PUBLIC over the 0001 default privileges, leaving SELECT and INSERT. The test asserts `42501` for UPDATE, DELETE, TRUNCATE and ALTER. Provider FKs are `ON DELETE RESTRICT` (DB-14) in a hand-written migration (DB-15). The migrator and owner can still change rows, and the handoff states this (same model as #161).
- **SQL/Zod parity.** Both sides require exactly four keys, `schemaVersion` 1, lists of unique `FindingSeverity` codes (the SQL counts distinct `?` matches against `jsonb_array_length`, which rejects unknown, non-string, nested and duplicate elements), and an empty `extraRules`. The 13-case matrix at `policy-evidence.int.spec.ts:86` asserts that both reject each case. `reasons` as an array of strings matches `PolicyStageResult.reasons: ReadonlyArray<string>`.
- **Scoped FKs.** `scan_id` references only `security_scans.id`. That table has no `(run_id, id)` key, so run scoping is deferred to the evaluator. LATER-M4-015 records this as an owner decision.
- **C-014 fail-closed.** The real `save()` returns a rejected promise with `PLATFORM_UNAVAILABLE` and the `TEMP-STAND-IN` marker (`policy.service.ts:82-84`), so T-INT-009 still tracks it. It has no side effects and no HTTP route. The test at `default-policy.int.spec.ts` ("the real provider fails closed") asserts the rejection.
- No secrets, signer, sandbox or webhook code is touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `BASE_SHA=<base> node .github/scripts/migration-journal.mjs` (base and current `origin/main`) | PASS | PASS (local) |
| `pnpm --filter @chainops/api test:int --maxWorkers=1 src/modules/m4-governance` | PASS (58) | not re-run: no Docker in the review container. CI run 48140544136 `test-integration` on `1060abe` passed, including `policy-evidence` (4), `default-policy` (8) and `policy-service` (4) |
| Drizzle check, no-drift generate, PG 18 fresh/upgrade apply | PASS | not re-run locally (no PostgreSQL server). CI `migrations-check` on `1060abe`: `drizzle-kit check` passed, fresh 25/25, upgrade 25/25, PostgreSQL 18.7 |
| Full integration | 496 passed, 1 skipped | CI log on `1060abe`: 496 passed, 1 skipped (497) |
| lint, typecheck, unit, build, openapi-drift, e2e, commit-hygiene | PASS | CI runs 48140544136 and 48140544201 on `1060abe`: all success |
- Coverage and quality: the tests target the risky paths directly: rollback with the caller, a real two-connection race plus a stale REPEATABLE READ transaction, SQL/Zod rejection parity, and effective privileges as the app role. Coverage was not collected (UNAVAILABLE in the handoff).
- Missing tests: none blocking. Optional: a parity case for empty severity lists, which both sides accept.
- Hygiene: three commits, Conventional, `Refs #162`, author Kaveesha Nethmal; no `Co-authored-by` trailers; no `.skip`/`.only`; no secrets.
- Size exception: 874 changed lines excluding generated SQL, snapshots and the journal (the handoff's 885 includes the hand-written `0024`), and 594 of them are tests. The owner comment of 2026-12-08 authorizes the exception. The justification holds. Because the M4 owner is also the author, the lead (CODEOWNERS for migrations) should confirm it at approval.

## 9. Unverified items
- Local Testcontainers and PostgreSQL apply runs were not reproduced. They are verified through the CI logs for the reviewed SHA.
- The consumer behaviour of #393 (M5 wizard) was not reviewed. It is outside this ticket's boundary.

---

## Review round 2 - 2026-12-09
- Previous reviewed SHA: `1060abe` (review commit `d8ed6bd`); new reviewed SHA: `655ef48`; delta reviewed: `d8ed6bd..655ef48` (2 files, +32/-19). `820cc3b` adds only the handoff fix round. The base is still `6acbbb9` = `origin/main`.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R162-01 | Open (Low) | Not fixed: still a merge precondition | `git diff 1060abe 655ef48 -- apps/api/db` is empty, `main` has no new migration, and #392 is still open. Regenerate under DB-31 if #392 or another migration lands first, then do a delta check. |
| R162-02 | Open (Low) | Fixed and verified | `policy.service.ts:16-23,82-83` now throws the non-field `PLATFORM_INTERNAL_ERROR` (Error-Codes, "Unexpected error / bug", 500) for an incompatible retry. That classification fits a broken trusted-hook invariant, and `M4_POLICY_VERSION_CONFLICT` is correctly left to C-014 saves. The scope and actor checks keep `PLATFORM_VALIDATION_FAILED`. The regression test (`default-policy.int.spec.ts`, "refuses an incompatible retry") runs v2, the equivalent retry and the mismatched retry in a savepoint. It asserts the code and the message, and that only v1 remains for the project afterwards, which proves the caller's v2 write rolls back. |

- New findings:
  - R162-03 | Low | commit `655ef48` | The review fix is a standalone `fix(m4): …` commit, not a `git commit --fixup` commit (ADR-030 / AGENTS §6.5). Rebase and merge would put it on `main` as a separate commit. Fix: autosquash it into `1060abe` before merge. The tree must stay identical, and CI must re-run. Owner: Kaveesha Nethmal. CONFIRMED, Open.
- Evidence reused: Round 1 checks and the unchanged migrations. CI on `820cc3b` (same code tree as `655ef48`) is green for all checks, including `migrations-check`, e2e and `test-integration`: 496 passed, 1 skipped, `default-policy.int.spec.ts` 8/8. I did not re-run anything locally (no Docker).
- Decision: **PASS WITH WARNINGS** - R162-02 is fixed and verified, with no new Critical, High or Medium findings. R162-01 (DB-31 regeneration if needed) and R162-03 (autosquash) stay open as merge preconditions owned by Kaveesha Nethmal.
