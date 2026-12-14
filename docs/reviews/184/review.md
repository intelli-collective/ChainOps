# Claude Review - #184 F-06 finished runs appear in Approvals

## 1. Phase and reviewed revision
- Handoff: docs/reviews/184/handoff.md
- Module / developer / tool: M4 / Kaveesha Nethmal / (per handoff)
- Review range: d613587aa54f36f7c8cd767a6f082f60250839cb...abefb2b7f835cff193ba37ebddaf2ed0de6e6cde (branch 184-add-run-governance, PR #465, draft)
- Revision check: handoff matches the code. Merge-base equals the stated base; 36 changed files match section 4; branch head c655195 differs from the reviewed SHA only by `docs/reviews/184/handoff.md`; no AI trailers in the range.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-14
- Skills applied: code-review, security-deployment-review (approvals/permissions surface, limited)

## 2. Overall decision
**FAIL** - required acceptance criteria are Not verified at the reviewed SHA: integration CI was cancelled and the live pipeline-driven and non-author checks have not run. No confirmed code defect was found in the parts read.
Blocking items: R184-01, R184-02

## 3. Critical findings
None.

## 4. High findings
### R184-01 Integration tests have no result at the reviewed SHA
- File: CI run 49241123632 (`test-integration` cancelled)
- Evidence: all other jobs passed at abefb2b (lint, typecheck, unit, build, migrations-check, openapi-drift, contract-names, commit-hygiene, e2e). `test-integration` is cancelled. The handoff's integration PASS applies to d777715, before the lint-fix commit. The sandbox has no Docker, so I could not re-run it.
- Impact: the T-26/T-27 constraints, C-010 rollback and concurrency, immutability privileges and C-011 attribution are the High-risk acceptance criteria. None has a verified result on this SHA.
- Recommended fix: re-run CI at the final head and get a green `test-integration`.
- Status: CONFIRMED - Open

### R184-02 Ticket test steps and DoD A19-A23 not met
- File: handoff section 6 and 8
- Evidence: the handoff says the live Pending, absent and Auto-approved scenarios are pending. #224 and #219 are open. No demo-seed extension or F-06 Playwright spec is in the diff, and the dedicated Chromium check was NOT VERIFIED.
- Impact: the "visible result a person can test" requirement is unproven. The Auto-approved - Local only scenario has no committed policy-off fixture.
- Recommended fix: add the development-only fixture and E2E spec, or record BLOCKED on #184. A non-author must run the steps once #224 and #219 are available.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R184-03 | Medium | `application/approvals-query.service.ts:~75` | One contradictory or out-of-scope row makes the whole list throw `UnavailableError`. This fails closed but hides every other approval in the project. | Decide the list behaviour with the lead: omit and log the row, or keep the failure. | CONFIRMED | Open |
| R184-04 | Medium | `application/governance.service.ts` (`existing()` early return) | A replayed finalization with a different `policyEvaluationId` returns the stored entry without comparing it to the bound evaluation. Idempotent for a true replay, but it does not detect a mismatched replay. | Compare `currentPolicyEvaluationId` with the summary and fail closed if they differ, with a test. | POSSIBLE (not run: no Docker) | Open |
| R184-05 | Low | `governance.service.ts` (notification link) | `links.notifications()` is an interim destination. The handoff labels it an ASSUMPTION. | Confirm with the lead or M5. | CONFIRMED | Open |
| R184-06 | Low | migrations 0028/0029 | Migration number clash with draft #461 (also 0028). | Serialize merges and regenerate the pair if main moves. | CONFIRMED | Open |

## 6. Requirements compliance
| AC | Handoff status | Review result | Evidence |
|---|---|---|---|
| State-machine unit tests | Pass | Met | I re-ran `approval-initialization.spec.ts`: 13/13 pass. CI unit also green. |
| Passed main -> Pending | Pending live check | Not verified | Integration CI cancelled; no live run. |
| Blocked or non-main -> absent | Pending live check | Not verified | Same. |
| Allowed with human approval off -> Approved/System, Local only | Pending live check | Not verified | Same; no committed fixture. |
| C-010/C-011 contract suite | Integration passed on the earlier SHA | Not verified at this SHA | R184-01. |
| #221 Approvals frame and read-only Developer | Component tests | Not verified (visual) | No Figma 6290:41539 check. |
| Immutable evidence and rollback | PostgreSQL fixtures | Not verified at this SHA | R184-01. Migration SQL reviewed: CHECKs, partial unique indexes (one Human and one System per run), restrictive FKs and REVOKEs match T-26/T-27 as described. |
| DoD A19-A23 | Open | Not met | R184-02. |
Not counted as requirements: lead disposition of C-011 and D1 (OPEN), AC-M4.5.F03-04 reconciliation, C-013 errata.

## 7. Security observations
- The GET route has `@Requires("project.view")` plus an explicit C-001 `can()` call. A missing permission or project mismatch returns 404 (no existence leak). Every row is checked against `projectId`.
- C-010 requires a system actor (`m1.run-executor` or `m1.orphan-sweeper`) and `ctx.projectId === summary.projectId`. It verifies run identity through C-007 and the stage evidence binding, and inserts, audits and notifies inside the caller's `tx` (R11). No contract, shared enum or error code was added.
- Application-role UPDATE/DELETE/TRUNCATE is revoked on `run_approvals`, and DELETE/TRUNCATE on `run_governance`. Cross-module FKs reference provider primary keys only (DB-14). No secrets found.
- Lock ordering with M1/M5 is OPEN in the handoff. I could not verify it without running the concurrent tests.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `approval-initialization.spec.ts` (vitest) | PASS | PASS (13/13, Node 22 locally) |
| CI at abefb2b: lint, typecheck, unit, build, migrations, OpenAPI drift, contract-names, e2e | PASS or in progress | PASS (read from CI) |
| `test-integration` (governance-service PostgreSQL) | PASS at d777715 only | not re-run: no Docker; CI cancelled at abefb2b |
| Web lint and tests, Chromium F-06 check | Not verified | not re-run |
- Missing tests: a replay with a mismatched evaluation (R184-04), list behaviour with a contradictory row (R184-03), and the F-06 Playwright spec.

## 9. Unverified items
- Everything marked Not verified in section 6. A green same-head `test-integration` run would verify the persistence and transaction claims.
- Lock ordering between the project, run and governance rows (M1/M5 coordination).
- The upgrade of a populated database was reported by an interrupted session with no logs.
- Local mandatory checks and pre-commit hook for the lint-fix commit, which was made through the remote interface.

## Review round 2 - 2026-12-14 (focused delta)
- Previous reviewed SHA: abefb2b7f835cff193ba37ebddaf2ed0de6e6cde. Branch head: 0424ea0f0b3fc2c69aba97ca2e3b96aeb830af3e (c655195 handoff, 0424ea0 review).
- Delta check: `git diff --name-status abefb2b..0424ea0` shows only `docs/reviews/184/handoff.md` and `docs/reviews/184/review.md` added. The implementation revision is unchanged, so round 1 code findings still apply to abefb2b.
- CI evidence: runs 49243837351 (CI) and 49243837372 (E2E) are at head 0424ea0 and completed success. All 13 CI jobs passed, including `test-integration`. The same-head integration pass covers the abefb2b code because the delta is docs only.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R184-01 | High, Open | Fixed and verified (CI evidence, not re-run locally: no Docker) | `test-integration` success on CI run 49243837351. Not a local re-run. |
| R184-02 | High, Open | Not fixed - BLOCKED | #224 and #219 outstanding, no committed policy-off fixture or F-06 Playwright spec, no non-author live run. Stays blocking. |
| R184-03 | Medium | Not fixed (unchanged, decision pending) | No code delta. |
| R184-04 | Medium, Possible | Downgraded to Low, no code change required | See below. |
| R184-05, R184-06 | Low | Open | No code delta. |

**R184-04 reassessment.** `initialize()` calls `stageEvidence(tx, projectId, [runId], policyEvaluationId)` before the replay lookup. It requires the evaluation to belong to the same project and run and to be bound to a policy version. It throws `UnavailableError` otherwise, and C-007 identity (branch, run number, trigger, outcome) is also checked first. So a genuinely inconsistent replay (another run's evaluation, unknown evaluation, changed identity or outcome) is already refused before the stored entry is returned.

A legitimate replay after D1 reevaluation re-delivers the original finalization summary. It may carry an evaluation that is not `current_policy_evaluation_id`, and the closure check in migration 0028 depends on that current id staying fixed. A direct comparison with the current evaluation would wrongly refuse such a replay, and may also do so once the future reevaluation writer moves the current pointer. So I do not recommend that comparison.

- Remaining gap (Low): no test shows that a replay after reevaluation or closure returns the existing entry unchanged with no new decision, audit or notification. The existing duplicate test (`governance-service.int.spec.ts:56`) and the closure test (~l.294) cover the two cases separately. Suggested: add one combined test. A narrower check, "the summary's evaluation is one of this run's evaluations", is already done by `stageEvidence`.
- Status: POSSIBLE, Low, Open (test gap only).

New findings: none.

**Decision: FAIL** - R184-01 is resolved by integration CI evidence, but R184-02 remains a blocking High: upstream #224 and #219, the policy-off fixture or E2E spec, and the live non-author acceptance are outstanding. Once those are done, re-review only R184-02, with R184-03 and R184-04 as non-blocking warnings.
