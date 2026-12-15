# Claude Review - #224 Test stage and final run outcome

## 1. Phase and reviewed revision
- Handoff: docs/reviews/224/handoff.md
- Module / developer / tool: M1 / Trishan / Claude Code (claude-sonnet-5-5)
- Review range: a0fcaf13...5df50532 (branch 224-test-stage-and-run-outcome, PR https://github.com/intelli-collective/ChainOps/pull/478). The handoff pins 61bf0061, so the code after it is reported under R224-01 and reviewed here only to the extent stated.
- Revision check: mismatches, see finding R224-01
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15. NOTE: the same tool and session wrote the code. This is not an independent review; a human or a fresh session should confirm it.
- Skills applied: code-review, security-deployment-review (approval handoff only), documentation-consistency (ADR-015, ADR-022, ADR-026, C-005, C-010)

## 2. Overall decision
**FAIL** - the handoff does not match the code (code after the pinned SHA), and the "slow test is killed and recorded" criterion is not verified against a real container.
Blocking items: R224-01, R224-02

## 3. Critical findings
None.

## 4. High findings
### R224-01 Handoff does not match the code
- File: docs/reviews/224/handoff.md section 9 (and section 4)
- Evidence: reviewed SHA is 61bf0061. `git diff --stat 61bf0061 HEAD -- apps` shows 9 files, +353/-8, after it: `run-finalize.service.ts`, `run-failed-event-id.ts`, changes to `execute-run.handler.ts`, `run-execution.repository.ts`, `stage-runner.service.ts`, the module and the specs. Section 4 does not list them; sections 3, 6 and 8 describe them.
- Impact: the approval handoff (a governance path that creates approval entries) sits outside the pinned range, so the pinned revision was never reviewed as shipped.
- Recommended fix: update section 4 and the reviewed SHA to the real head, then re-review the delta (section 6 of the skill). I did not edit the handoff.
- Status: CONFIRMED - Open

### R224-02 "Sleep fixture beyond the limit is killed and recorded" is not verified for real
- File: apps/api/src/modules/m1-pipeline/application/test-stage.service.spec.ts, jobs/execute-run.handler.int.spec.ts
- Evidence: the unit test feeds `timed_out` from a stand-in `StageCommandService`; the integration tests stub the whole Test stage. No test starts a container, runs a sleeping test or aborts the `AbortSignal`.
- Impact: an acceptance line of the ticket rests on a mocked result; whether the process is actually killed and the run ends Execution error under Docker is not shown.
- Recommended fix: add a Docker-backed spec (like `run-docker.client.int.spec.ts`) with a sleep fixture and a 1-minute limit, or record an owner-accepted waiver.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R224-03 | Medium | execute-run.handler.int.spec.ts | M4 and M5 are mocks in the handoff tests; real `GovernanceService` and `NotificationFacade` are never run with M1's real call (ctx actor, project scope, uncommitted outcome read by `getRunSummaries`). | One integration test with the real M4 hook for a passed and a blocked run. | POSSIBLE | Open |
| R224-04 | Medium | application/run-finalize.service.ts:46 | A run with no `commitSha` skips `run.failed` with only a warning log. | Confirm every run has a sha when created, or fail the stage clearly. | POSSIBLE | Open |
| R224-05 | Low | execute-run.handler.int.spec.ts | `a run that ended another way is not handed on again` passes because the claim fails on a second delivery, not because of the finalize guard. | Rename, or test a late stage result. | CONFIRMED | Open |
| R224-06 | Low | handoff section 8 | Figma frames 6290:40906 and 6290:40995 not compared. | Compare the run page and record it. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Failing test ends Test failed | Met | Met | `test-stage.service.spec.ts`, int `a failing test ends Test failed...`; re-run PASS |
| Slow test hits the limit, killed and recorded | Met (stand-in) | Not verified | R224-02 |
| Outcome never changes once set | Met | Met | locked null-outcome write; late-result test |
| Table test of the mapping (#174) | Met | Met | `stage-runner.service.spec.ts` |
| Policy blocked: no approval entry; Passed: M4 hook called once (#174) | Met | Met with a mocked M4 | int tests; real M4 not run (R224-03) |
| Visible result on the run page | Not checked | Not verified | R224-06; no non-author run (DoD A19) |
Not counted as requirements: none

## 7. Security observations
- Surfaces: approvals/governance (C-010) and sandbox. The Test stage runs the project's own command through the existing exec builder; no user field reaches the container spec (R9). The network stays cut after Build.
- Approval handoff: it runs in the outcome transaction, after the row lock, and only when the stage write wins; a refusal by M4 leaves the outcome unwritten (tested). The call goes through `m4.GOVERNANCE_SERVICE` only (R3). `ctx` comes from `permissions.forJob`, so the system actor is `m1.run-executor`, which M4 requires. No contract, shared table, enum or error code changed (R4).
- No network call inside the transaction; no secrets in code or fixtures.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| unit: test-stage, stage-runner, run-failed-event-id | PASS | PASS (14) |
| integration: execute-run, database.int | PASS (after `build`) | PASS (48) |
| pnpm lint / typecheck | PASS | not re-run (hooks passed per commit) |
- CI on PR #478: commit-hygiene, commitlint, pr-title, pr-body, contract-names pass; build, lint, typecheck, unit, integration, e2e were still pending when checked.
- Missing tests: R224-02, R224-03.
- No `.skip`/`.only`; no AI trailers (`git log` check: 0).

## 9. Unverified items
- Real Docker sleep fixture (R224-02); real M4/M5 calls (R224-03); Figma match and a non-author run of the ticket's test steps; the pending CI jobs.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: 61bf0061; new reviewed SHA: b85aae647e9132a35f3fad2e8bd9c15dffd61a49; delta reviewed: 61bf0061..b85aae647e9132a35f3fad2e8bd9c15dffd61a49 (the approval handoff and run.failed code, `git diff --stat` 9 files at the time of round 1, plus the Docker test). Same tool and session as the author; not independent.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R224-01 | Open | Fixed and verified | handoff section 4 and section 9 now list the real files and SHA b85aae647e9132a35f3fad2e8bd9c15dffd61a49; `git diff --name-status` matches |
| R224-02 | Open | Fixed and verified | `run-docker.client.int.spec.ts` "[#224] Test: ...": real container, failing test → `test_failed`, `sleep 77` past the limit → `execution_error` "Test timed out", process gone; 8 of 8 pass |
| R224-03 | Open | Not fixed | M1's call is still tested against M4 and M5 stand-ins. Needs an owner decision: add a real-M4 integration test here or accept it for the M4 owner's review |
| R224-04 | Open | Not fixed | skipped notice with a warning when a run has no commit sha; open question for the M1 owner |
| R224-05 | Open | Fixed and verified | test renamed "a second delivery of a finished run does not hand it on again" |
| R224-06 | Open | Not fixed | Figma comparison not done |
- New findings: none
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding. Warnings: R224-03, R224-04 (Medium) and R224-06 (Low), owner Trishan; the visible-result check against Figma and a non-author run of the ticket's test steps are still required before the ticket is done (DoD A19).

---

## Review round 3 - 2026-12-15
- Reviewed SHA unchanged: b85aae647e9132a35f3fad2e8bd9c15dffd61a49. Branch head 5a4dbfb6 differs only in `docs/reviews/224/*` (`git diff --stat b85aae64 HEAD`); local and origin heads match. No code delta, so nothing new to review. Same tool and session as the author; not independent.
- New evidence: `gh pr checks 478` now shows every job passing (install, build, lint, typecheck, test-unit, test-integration, e2e, migrations-check, openapi-drift, contract-names, commit-hygiene, commitlint, pr-title, pr-body). This closes the "pending CI jobs" item in section 9.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R224-03 | Not fixed | Not fixed | no code change; M1's call still tested against M4/M5 stand-ins |
| R224-04 | Not fixed | Not fixed | no code change; open question for the M1 owner |
| R224-06 | Not fixed | Not fixed | Figma comparison not done |
- New findings: none
- Decision: **PASS WITH WARNINGS** (unchanged). Warnings R224-03, R224-04 (Medium), R224-06 (Low), owner Trishan. Still required before the ticket is done: Figma comparison and a non-author run of the test steps (DoD A19).
