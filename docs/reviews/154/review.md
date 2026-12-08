# Claude Review - #154 create a run and enqueue it on push to the release branch

## 1. Phase and reviewed revision
- Handoff: docs/reviews/154/handoff.md
- Module / developer / tool: M1 / Trishan / Codex
- Review range: 7aa3ec0c41a35518006a1adb0396e045e90e61eb...70de9783d2e92c2607193ec43be01c4b89b6cea6 (branch 154-trigger-runs-on-push, PR none, not pushed)
- Revision check: handoff matches the code. Only the handoff follows the reviewed SHA. `origin/main` has moved (#141); no file overlap, so rebase before the PR.
- Reviewer: Claude (Sonnet 5.5), 2026-12-08
- Skills applied: code-review, with the security-deployment (webhook surface) and documentation-consistency checks done inline

## 2. Overall decision
**FAIL** - a burst of 10 release pushes exhausts the API connection pool, and runs are not created.
Blocking items: R154-01

## 3. Critical findings
None

## 4. High findings
### R154-01 Pusher lookup takes a second pool connection inside the ingress transaction
- File: apps/api/src/modules/m1-pipeline/application/trigger-run.service.ts:71-73; apps/api/src/modules/m5-platform/application/members-directory.service.ts (`read`)
- Evidence: `findProjectMemberByEmail` opens its own transaction while the webhook transaction holds one. The API pool has 10 connections with a 10 s wait (apps/api/src/platform/db/database.pool.ts). Reviewer experiment, distinct delivery IDs sent concurrently:

| Concurrent pushes | Quota off (limit 0) | Quota on (limit 1000) | Control: no pusher e-mail |
|---|---|---|---|
| 9 | 9 of 9 runs | 9 of 9 runs | 9 of 9 runs |
| 10 | 4 runs, six 503, 10 s | 9 runs, one 503, 10 s | 10 of 10 runs |
| 25 | 4 runs, 10 s | 9 runs, 20 s | 25 of 25 runs, 0.4 s |

  All failures log `timeout exceeded when trying to connect`. 503 and 500 both occur (500 is most likely the outer transaction failing to get a connection).
- Impact: push runs are lost under a modest burst, and every other API request waits on the same pool. GitHub does not redeliver failed deliveries by itself, so each lost push needs a manual redelivery. With the quota on, the org advisory lock is also held while waiting for the second connection.
- Recommended fix: add a transaction-aware lookup (`findProjectMemberByEmailInTx`) and use `tx`. This changes C-003/C-033, so it needs M1 and M5 approval (AGENTS.md §8.1). The other option, with no contract change, is to read the member before opening the write transaction; C-033 says "inside the ingress transaction", so owners must approve that too. Add a test with at least 10 concurrent pushes.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R154-02 | Medium | http/webhook.controller.int.spec.ts | No test for `runs_disabled` or `project_deleted`, although both are new branches and the handoff claims disabled runs are recorded | Add one integration test for each: delivery result, no run, no job | CONFIRMED | Open |
| R154-03 | Low | application/trigger-run.service.ts:68-69 | A project with no saved config returns "database unavailable" and records no delivery. No production code calls `createDefaultInTx` yet, so such projects can exist until project creation is wired | Confirm the createProject ticket seeds config v1; log a specific reason here | CONFIRMED | Open |
| R154-04 | Low | application/webhook.service.ts:153-158 | `CallContext` is built by hand; C-003 says the M5 guard or `forJob()` builds it, and `CallContextFactory.forSystem` exists (M5's notification service also builds one by hand) | Use `forSystem("m1.github-webhook", ...)` | CONFIRMED | Open |
| R154-05 | Low | docs/predev/04-Contracts/Contract-Catalogue.md (C-033 "Failure behaviour") | Says GitHub redelivers after a 5xx. GitHub's documentation says it does not do so automatically (from reviewer knowledge, not re-checked online) | Lead to check and correct the wording | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| #154 rollback leaves no run and no job | Met | Met | Rollback test, re-run |
| #154 same delivery twice, one run | Met | Met | Concurrent-copy test, re-run |
| #154 unmatched pusher, author null | Met | Met | Null-author test, re-run |
| Scope: archived project records delivery, no run | Met | Met | FR-M5-090 test, re-run |
| Scope: other branches ignored with a recorded result | Met | Met | `not_trigger_branch` path, existing tests |
| AC-M1.3.F02 exact head SHA, responds without running | Met | Met at low load; fails under burst (R154-01) | Exact-commit test |
| AC-M1.7.F01 durable queue | Met | Met | Real pg-boss rows; queue registry sets retries and expiry |

Not counted for #154: "one run at a time per project" is worker scheduling, not one of this ticket's acceptance items. Not verified here (expected with #155).
Open assumption: the daily quota resets at UTC midnight.

## 7. Security observations
Surface H (webhooks). Signature check still precedes parsing; replay claim, run and job commit together; the repository is matched by installation and repo ID, and the project comes from the database, not the payload; lifecycle takes `FOR SHARE` in the same transaction; pusher matching is limited to current project members. No audit action is catalogued for push-triggered runs. No secrets in the diff or fixtures. No AI trailers. R154-01 is also an availability risk.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | PASS | PASS (8 tasks) |
| `pnpm typecheck` | PASS | PASS (7 tasks) |
| `pnpm --filter @chainops/api test src/modules/m1-pipeline` | PASS | PASS (30 tests) |
| `pnpm test:int .../webhook.controller.int.spec.ts` | PASS | PASS (12 tests) |
| `pnpm test`, `pnpm test:int`, `pnpm test:e2e` | NOT RUN | not re-run |
- Tests use the real database and queue and check the main behaviour well. Concurrency tests stop at 2 requests, which is why R154-01 passes them.
- Missing tests: R154-01 burst, R154-02.

## 9. Unverified items
- CI: no PR yet.
- Full unit, integration and browser suites.
- A live GitHub payload (pusher e-mail assumption, ADR-026).
- Behaviour after rebasing onto current `origin/main`.

---

## Review round 2 - 2026-12-08
- Previous reviewed SHA: 70de9783d2e92c2607193ec43be01c4b89b6cea6; new reviewed SHA: 5c04a209f335a1430b9fbaffaa0e2763c65564bf; delta reviewed: 70de9783..5c04a209
- Revision check: handoff "Fix round 2" matches the code. Only the handoff follows the new SHA. Branch not pushed, no PR.
- Handoff section 4 still lists the original 7 files. Refresh it before the PR so the `packages/contracts`, `docs/predev` and M5 changes are visible to the reviewers.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R154-01 | Open (High) | Fixed and verified | `findProjectMemberByEmailInTx` uses the ingress `tx`. Both 25-push cases pass; with the old call put back (reviewer experiment) both fail |
| R154-02 | Open (Medium) | Fixed and verified | `project_deleted` and `runs_disabled` tests pass |
| R154-03 | Open (Low) | Fixed and verified | Structured warning added; no-config delivery stays retryable (test passes). Later seeding of config v1 not checked |
| R154-04 | Open (Low) | Fixed and verified | `webhook.service.ts` uses `CallContextFactory.forSystem` |
| R154-05 | Open (Low) | Fixed (wording not checked against the GitHub page) | C-033 now says redelivery is explicit, which matches reviewer knowledge |

### New findings

#### R154-06 (High) Five existing M1 integration suites no longer start
- File: apps/api/src/modules/m1-pipeline/pipeline.http.module.ts (`TriggerRunService`); test harnesses in apps/api/src/modules/m1-pipeline/http/: `environments`, `github-install`, `github-repositories`, `github-setup`, `runs` (`*.controller.int.spec.ts`)
- Evidence: `Nest can't resolve dependencies of the TriggerRunService` (`PROJECT_LIFECYCLE_SERVICE`). The five files pass at 7aa3ec0c and at origin/main cb883de9 (15 tests), and fail at 70de9783 and 5c04a209 (all 15 skipped).
- Impact: `pnpm test:int` fails, so the PR cannot go green, and these routes lose their coverage. The running API is not affected (the webhook tests boot it).
- Recommended fix: give each harness the M5 stand-ins the webhook path now needs (project lifecycle and members directory; check the call context factory too), then run the full `pnpm test:int`.
- Status: CONFIRMED - Open
- Note: this was already present at 70de9783. Review round 1 missed it because only the focused suites were run.

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R154-07 | Low | ADR-024 r2.4 table, ADR-020 r5.3, Contract-Catalogue C-027 "Who enforces what", Shared-Tables (webhook deliveries note) | Still say ingress calls `getLifecycle`; C-033 now says `assertProjectActiveInTx` | Lead to align the wording | CONFIRMED | Open |

### Verification
| Command | Revision | Result |
|---|---|---|
| `pnpm lint`, `pnpm typecheck` | 5c04a209 | PASS |
| M1 and members-directory unit tests | 5c04a209 | PASS (34) |
| Webhook and members-directory integration tests | 5c04a209 | PASS (36) |
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | trial merge with origin/main cb883de9 | PASS |
| `pnpm test:int` | trial merge with origin/main cb883de9 | FAIL: 5 of 62 files (R154-06); 455 tests passed, 16 skipped |

### Unverified items
- The trial merge had no conflicts, but its offline `pnpm install` failed (missing package metadata), so it ran on the branch's installed dependencies.
- M5 approval of the new method is reported in the handoff only. It is an additive contract change (Contract-Catalogue §1 rule 4): lead approval, with the M5 owner tagged in the PR.
- CI (no PR) and `pnpm test:e2e`.
- Before the PR: autosquash the four `fixup!` commits and rebase onto origin/main.

### Decision
**FAIL** - R154-01 to R154-05 are fixed, but R154-06 breaks five integration suites. Blocking: R154-06.

---

## Review round 3 - 2026-12-08
- Previous reviewed SHA: 5c04a209f335a1430b9fbaffaa0e2763c65564bf; new reviewed SHA: 59c824113d7f1ec67f52f90394ed0f10f7c2b9bd; delta reviewed: 5c04a209..59c82411
- Revision check: handoff "Fix round 3" matches the code, and section 4 now matches the cumulative diff. Only the handoff follows the new SHA. Section 9 still names the round 1 SHA. Branch not pushed, no PR.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R154-06 | Open (High) | Fixed and verified | The five harnesses provide the lifecycle and members-directory stand-ins; full `pnpm test:int` passes. No production code changed |
| R154-07 | Open (Low) | Fixed and verified | ADR-020 r5.3, ADR-024, Shared-Tables T-15 and C-027 now name `assertProjectActiveInTx`, matching `trigger-run.service.ts` |

- New findings: none.

### Verification
| Command | Revision | Result |
|---|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | 59c82411 | PASS |
| `pnpm test:int` | 59c82411 | PASS (59 files; 454 passed, 1 skipped) |
| `pnpm lint`, `pnpm typecheck`, API unit tests | trial merge with origin/main cb883de9 | PASS (407 tests) |
| `pnpm test:int` | trial merge with origin/main cb883de9 | PASS (62 files; 470 passed, 1 skipped) |

### Before the PR
- Rebasing onto origin/main conflicts in the five harness files, because `main` also added providers there. Keep both sides. The trial merge did this and passed.
- Autosquash the `fixup!` commits.

### Unverified items
- The rebased commits themselves (the trial merge is not the rebase result) and CI.
- `pnpm test:e2e`, and the skipped RPC case, which needs a local Hardhat node.
- M5 owner approval of `findProjectMemberByEmailInTx` is reported in the handoff only; tag the M5 owner in the PR. The `docs/predev` and `packages/contracts` changes need lead-path review.

### Decision
**PASS** - no open findings; the ticket's acceptance criteria are met and verified.

---

## Review round 4 - 2026-12-08 (after rebase)
- Previous reviewed SHA: 59c824113d7f1ec67f52f90394ed0f10f7c2b9bd; new reviewed SHA: 2c76c90421b3234e994d0b07eb9fe9149c73dfdf; base: cb883de9fa15b9ef5e05732dfe17c44c18b78444
- Delta: the added and removed lines of `7aa3ec0c..59c82411` and `cb883de9..2c76c904` are identical outside `docs/reviews`. Conflict resolution kept both sides.
- `pnpm lint`, `pnpm typecheck`, `pnpm test`: PASS. `pnpm test:int`: PASS (62 files; 470 passed, 1 skipped). `pnpm openapi:generate`: no changes.
- New findings: none. Still unverified: CI, `pnpm test:e2e`, M5 owner approval.
- Decision: **PASS**

