# Claude Review - #219 feat(m4): release policy stage

## 1. Phase and reviewed revision
- Handoff: docs/reviews/219/handoff.md
- Module / developer / tool: M4 / Kaveesha / Claude Code
- Review range: 2488d3cb054e1faceb3f7e617da18dd5a03d6845...8d1b3bf439f5c800784d41291f1b37d15ec1e0e4 (branch 219-release-policy-stage, PR https://github.com/intelli-collective/ChainOps/pull/516, draft)
- Revision check: handoff matches the code. Base equals the merge-base, the changed files match, and only handoff.md changed after the reviewed SHA.
- Reviewer: Claude (Sonnet 5.6), 2026-12-22
- Skills applied: code-review + security-deployment-review (B, C, K) + documentation consistency (listed references only)

## 2. Overall decision
**FAIL** - the ticket's visible result, both "How to test" steps and AC-M4.3.F02-02 and -03 are Not verified. No Critical or High code defect was found.

Blocking items: the five "Not verified" rows in section 6.

To change the decision: someone other than the author runs both test steps on a running stack, opens the Policy tab, and records commit, name, date and result (DoD A19). Step 2 first needs a repository that yields Allowed (R219-01). AC-M4.3.F02-02 and -03 also need the integration test in R219-03, or an observed run that covers them.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
Owner of every warning: Kaveesha (M4).

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R219-01 | Medium | apps/api/test/fixtures/chainvault/README.md; PR body "How to test" | Test step 2 has no prepared input. The default fixture has a High and `variants/fixed` keeps 2 Medium from `Escrow.t.sol`, so neither gives Allowed under the default policy. The PR adds no seed data (DoD A21). | Provide a clean contract repository or fixture variant and name it in the test steps. | CONFIRMED | Open |
| R219-02 | Medium | apps/web/src/features/m4-governance/policy/policy.ts:25-62 | "Next" and the "Human approval" row use only the evaluation and branch. After a run is approved or rejected the page still says Required and links to Approvals. It can also announce approval or auto-approval for a run that was cancelled after the evaluation was stored (the row is written before the stage-completion transaction, execute-run.handler.ts, and that transaction loses if another outcome won, run-execution.repository.ts:123). The response carries no approval status or outcome. | Add the approval state (C-011 `getRunGovernance`) and outcome to the response, or word the row as the policy's requirement, not the run's next step. | CONFIRMED (traced) | Open |
| R219-03 | Medium | apps/api/src/modules/m4-governance/public/stage-service.int.spec.ts | No test chains the real Policy stage into outcome finalization, the approval entry and the gate. Finalization is tested with seeded evaluations, and the executor spec uses a stand-in. This leaves AC-M4.3.F02-02 and -03 without end-to-end evidence. No test is named for AC-M4.3.F02-02 or -05 (DoD A7). | Add one integration test: real `evaluatePolicy`, then `onRunFinalizedInTx`, for blocked and review_required, asserting the entry and the gate reasons. Name tests for -02 and -05. | CONFIRMED | Open |
| R219-04 | Low | apps/api/src/modules/m4-governance/application/policy-stage.service.ts:84 | `M4_POLICY_EVIDENCE_MISSING` names "missing artifact list" (Error-Codes.md:168), but an empty list is accepted. Labelled ASSUMPTION in the handoff. Build already fails with no artifact tar (build-stage.service.ts:137); whether a tar can yield zero stored artifacts was not established. | Owner confirms the reading, or refuse an empty list. | POSSIBLE | Open |
| R219-05 | Low | apps/web/src/features/m4-governance/policy/policy-dom.spec.mjs | Covers blocked, allowed and no evaluation only. No review_required, non-main, auto-approval, denied or error case. The read test seeds no scan and never asserts `findingCounts` or `slitherVersion`, so the populated response is tested only with hand-written props. | Add those cases, and a read test with a real scan. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Visible result: a risky run ends Policy blocked and shows the rule | not listed | Not verified | Path traced (stage-runner.service.ts:147-153, execute-run.handler.ts:114-119). No real run; page not viewed. |
| Test step 1: a blocking finding ends Policy blocked | Not verified | Not verified | Decision and mapping covered in parts only. |
| Test step 2: a clean run passes and records the policy version | Not verified | Not verified | `allowed` with version is covered by integration test; no real run. See R219-01. |
| [#219] Table tests for precedence | Met | Met | `domain/policy-evaluation.spec.ts`, 7 tests pass. |
| [#219] Contract suite for StageService passes | Met | Met | Real and stand-in, in the re-run slice. |
| AC-M4.3.F02-01 | Met | Met | Distinct decision labels; unit and web tests. R219-02 concerns the next-step text. |
| AC-M4.3.F02-02 | Not verified | Not verified | By trace: review_required ends Passed, gives Pending Approval, and `policyReasons` reaches the approvals item and review page. Not exercised as one flow (R219-03). |
| AC-M4.3.F02-03 | Partially met | Not verified | By trace: `policy_blocked` creates no entry (approval-initialization) and the gate returns POLICY_BLOCKED. Not exercised as one flow (R219-03). |
| AC-M4.3.F02-04 | Met | Met | Row keeps version, scan and time; `stage-service.int.spec.ts`, `run-policy-read.int.spec.ts`. |
| AC-M4.3.F02-05 | Not verified | Met | By inspection: the evaluator reads only `findingCounts`, written only at scan-observations.repository.ts:72, and a replay returns the stored row. No dedicated test (R219-03). |

Not counted as requirements (open questions): Figma "2 Security Reviewers" and "Compiler errors" row (ADR-022 has one approval); reading the newest evaluation instead of the current pointer (#253).

## 7. Security observations
- B: the new route has `@Requires('project.view')` and checks project, lifecycle and run ownership; the int test covers 401, outsider 404, another run 404 and archived read. `assertRunVisible` is a faithful extraction of the previous private method. Repository queries are project-scoped (B1, B2, B6).
- C: only `system: m1.run-executor` with `system.run.execute` can evaluate; archived projects are refused. Evidence is re-read from M1 and matched on project, commit and branch, and the scan on run, commit, branch and status. Blocked beats Review required (C5 and C6 are unaffected).
- K: the unique partial index `policy_evaluations_stage_run_id_key` backs `onConflictDoNothing` and the read-back; replay and concurrent delivery are tested (C-009, ADR-026 r13.5). K3 is met by `assertCan`.
- Jobs-and-Events defines no audit action or job for a stage evaluation, so none is missing.
- Added lines contain no secret-like strings, and no `.skip` or `.only`.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm test` | PASS | PASS (7/7 tasks; api 1015) |
| `npx vitest run --project integration execute-run modules/m4-governance app.module openapi worker-wiring` | PASS, 199 | PASS (15 files, 199 tests) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run; CI checks on PR #516 pass |
| Full integration suite | FAIL locally, PASS in CI | not re-run; CI `test-integration` passes on the PR |

- Coverage and quality: the stage service has good positive, denial, replay and concurrency cases. The three removed lines in `worker-wiring.int.spec.ts` only asserted the old stand-in failure. Coverage was not collected.
- Missing tests: R219-03, R219-05.

## 9. Unverified items
- Real pipeline run and browser view of the Policy page, including Figma match and the run screen's blocked state: not attempted by the author or this review. Verify with the DoD A19 run.
- CI `e2e` passes, but no e2e spec visits the Policy page.
- The cause of the local full-suite failures was not investigated; CI passes.
- M1 owner approval for `run-tabs.tsx` is still required (ADR-030 r5); the ticket does not list that M1 change.
