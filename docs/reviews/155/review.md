# Claude Review - #155 feat(m1): add the run executor walking skeleton with stub stages

## 1. Phase and reviewed revision
- Handoff: docs/reviews/155/handoff.md (on branch `155-add-run-executor`, commit d95684d)
- Module / developer / tool: M1 Pipeline & Execution / Trishan / Codex
- Review range: 29d1bfd...63e3d94 (branch 155-add-run-executor, PR https://github.com/intelli-collective/ChainOps/pull/383, draft)
- Revision check: the handoff matches the code. `git merge-base origin/main 63e3d94` = 29d1bfd. `git diff --name-status` lists exactly the 6 files in the handoff. `git diff --stat 63e3d94 d95684d` shows only `docs/reviews/155/handoff.md`. Both commits are Conventional, carry `Refs #155`, and have no AI trailers.
- Reviewer: Claude (claude-opus-5-5), 2026-12-07. Independence: the code was written with Codex, not in this session.
- Skills applied: code-review + security-deployment-review (limited to job authorization, project scope and worker-only wiring) + documentation-consistency (ADR-026 r1/r2/r8/r13, Jobs-and-Events, Permission-Catalogue)

## 2. Overall decision
**PASS WITH WARNINGS** - Both ticket acceptance criteria are Met and verified by a re-run. No Critical or High finding is open. Two Medium and three Low items stay open because they touch ADR-026 rules that later tickets must honour.
Blocking items: none. Track R155-01 and R155-02 before #226/#241 land. The M1 owner is the author, so the backup reviewer must approve (ADR-030 r5).

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R155-01 | Medium | apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts:48, :54, :74 | Cleanup is not in a `finally` block (ADR-026 r13.1). The executor stops without Cleanup in three cases: another path sets the outcome (`result === null`), a stage start is refused, or an infrastructure error is caught. The run then stays `running`. ADR-026 r1.5 says that after a cancel while Running, "Cleanup still runs". The int test "drops a late stage result" pins this exit (Cleanup left `pending`). That is right for recovery (r8.1, #240), but a user cancel (#241) would leave the run unfinished. Today there is no impact because Cleanup is a stub and no container exists. | Before #226 adds a real container, restructure as try/finally. After the claim, always attempt Cleanup with `expected` = the outcome currently on the locked row (any non-null value), so a cancel or a recovery outcome still gets Cleanup and Finished. Alternatively, record on #241 and #226 that they own this change, and cite r13.1. | CONFIRMED (code trace; test asserts the run stays `running` with Cleanup `pending`) | Open |
| R155-02 | Medium | apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts | Missing tests for the rule-2 mapping that this PR already implements in `stage-runner.service.ts:52-55`: policy `blocked` → `policy_blocked`, `evaluatePolicy` not ok → `execution_error`, and missing evidence → `execution_error`. Only `passed` and a Slither failure are covered. | Add three int cases with the M4 `StageServiceStandIn` configured for `blocked`, an Unavailable result, and evidence failure. Assert the run outcome and that Cleanup ran. | CONFIRMED (no test sets a policy decision or a policy failure) | Open |
| R155-03 | Low | apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts:85 | Any stage failure maps to `execution_error`. ADR-026 r2 maps Build to `compile_failed` and Test to `test_failed`. The stubs never fail, so this path cannot happen yet. The handoff gives the full mapping to #174. | Implement the per-stage mapping in #174 (or #226, when Build and Test become real), with a test for each row of the r2 table. | CONFIRMED (code); not reachable with stubs | Open (carried to #174) |
| R155-04 | Low | apps/api/src/modules/m1-pipeline/infra/run-execution.repository.ts:112 | The outcome is written without `m4.governance.onRunFinalizedInTx` (ADR-026 r13.6) and without the `run.failed` notification (r8.5, Jobs-and-Events flow 2). The handoff and the code comment defer both to #174. If the real M4 `runSlither` lands before #174, `passed` runs on `main` finish with no approval entry: not deployable (fail-closed) and silent to users. | Keep #174 ahead of the real M4 StageService binding, or add the hook in the same transaction as soon as C-010 is real. | CONFIRMED (code + handoff §8) | Open (carried to #174) |
| R155-05 | Low | docs/predev/04-Contracts/Permission-Catalogue.md:107 vs execute-run.handler.ts:36 | The catalogue says a `system.run.execute` refusal on an archived or deleted project sets "run → Cancelled". The handler throws `M5_FORBIDDEN` (dead-lettered) and leaves the run Queued. It relies on the archive transaction (ADR-024 r2.1) to cancel Queued runs. The handoff cites that rule, and the int test pins that the run stays `queued`. That holds for archive. A deleted project, or a refusal for another reason, leaves a Queued run that only the PROPOSED dead-letter sweep (#240) will close. | Ask the lead whether the catalogue text means "the archive flow cancels". Either clarify it in a docs PR, or make #263 and #240 cover refused Queued runs. | CONFIRMED (text differs; impact limited) | Open (question for the lead) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Ticket AC1: TST-08, job delivered twice → one execution | Met | Met (verified) | Int test "two concurrent deliveries execute the run once": one `runSlither` and one `evaluatePolicy` across both workers. A third delivery leaves the state unchanged. The claim is a compare-and-set on `status = 'queued' AND outcome IS NULL` (`run-execution.repository.ts` `claimInTx`). |
| Ticket AC2: every stage row written in order with a status | Met | Met (verified) | Six rows with positions 1-6 in `STAGE_ORDER` (= Shared-Enums §16), all terminal on the happy path. On Slither failure the statuses are `passed,passed,passed,failed,skipped,passed` (ADR-026 r1.6). |
| Scope: heartbeat and expiry from Jobs-and-Events | Met | Met | `queue-registry.ts` is unchanged: `heartbeatSeconds` 30, `expireInSeconds` = run limit + 10 min, 3 retries. After the claim, errors become `NonRetryableJobError`, and a redelivery finds `running` and does nothing (ADR-026 r5.2, r8.1). |
| Scope: Slither and Policy through the M4 StageService | Met | Met | Called through `m4.STAGE_SERVICE` only, outside transactions (BE-12). M4's tables are never touched (R3). |
| M1.7.F01 / M1.4.F01 (walking-skeleton part) | Met (partial, as stated) | Met for this ticket's scope | Cancel, recovery, outcome finalization and the real sandbox are in #241, #240, #174 and #226 (all open). See R155-01, R155-03 and R155-04 for the rules those tickets must close. |

Not counted as requirements (proposals or open questions): the orphan-sweeper handling of dead-lettered Queued runs (Jobs-and-Events, PROPOSED).

## 7. Security observations
- **Authorization (JOB-10, R2):** `permissions.forJob(payload, "system.run.execute")` is the first statement, before any read or write. A refusal throws `NonRetryableJobError` from M5. The int test proves that a refusal makes no claim and writes no stages. The action code exists in Permission-Catalogue line 107.
- **Project scope:** every run and stage read or write is filtered by `(project_id, run_id)`. A payload with another project's ID claims nothing (int test).
- **Concurrency and stale writes:** each stage start and completion first locks the run with `SELECT … FOR UPDATE` and checks status `running` plus the expected outcome. A competing outcome therefore blocks the late write (ADR-026 r1.3, r8.3), as the int test shows. The outcome is set only when the locked row's outcome is null.
- **Worker-only wiring:** `GovernanceModule` and `PlatformAccessModule` declare no controllers, so importing them into `WorkerModule` mounts no routes on the worker's health HTTP server. The executor providers live only in `PipelineJobsModule`, which only the worker loads.
- **Sandbox (R9):** the stub `RunSandbox` rejects every method with `UnavailableError("docker")`. No container, filesystem or shell access is created.
- **Secrets and logging:** stage summaries are fixed strings ("Slither failed", "Stage unavailable"). No tool output or error text is stored. The fixtures contain no secrets.
- Not touched: the signer, wallets, webhooks, keys and approvals.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` | PASS | PASS: `pnpm --filter @chainops/api lint` run in a clean worktree at 63e3d94. Root turbo could not run locally because of a broken corepack cache for pnpm 12.25.1 on the review machine (an environment issue, not the PR). CI `lint` passed on d95684d, which has the same code. |
| `pnpm typecheck` | PASS | PASS: `pnpm --filter @chainops/api typecheck`. CI `typecheck` passed. |
| `pnpm test` | PASS | Not re-run. CI `test-unit` passed on d95684d. |
| `pnpm --filter @chainops/api test:int src/modules/m1-pipeline/jobs/execute-run.handler.int.spec.ts` | PASS (5) | PASS: 5/5 in 8.9 s (Testcontainers PostgreSQL). CI `test-integration` passed as well. |
- Coverage and quality: the five tests use the real repository, real transactions and row locks, with the handler driven through its registered queue callback. They cover the key concurrency and scope paths well. The stale-result test models recovery by writing the outcome mid-stage, which is a good way to test the compare-and-set.
- Missing tests: the rule-2 policy mapping (R155-02). There is no test that a post-claim infrastructure error throws `NonRetryableJobError` and that a redelivery does not re-run stages. The behaviour follows from the claim compare-and-set, so this is Low and not a separate finding.

## 9. Unverified items
- The full workspace `pnpm test` was not re-run locally. CI `test-unit` is the evidence.
- Root `pnpm lint` and `pnpm typecheck` through turbo were not re-run locally (environment issue above). CI is the evidence.
- The real M4 Slither and Policy behaviour and the real sandbox are out of scope (#226 and the M4 real-service tickets).

---

## Review round 2 - 2026-12-07
- Previous reviewed SHA: 63e3d94; new reviewed SHA: 41ac267 (fixup autosquashed; base 29d1bfd unchanged). Delta reviewed: `git diff 63e3d94 41ac267` touches only `execute-run.handler.int.spec.ts` (+90/-1).
- Re-run: `pnpm lint` PASS, `pnpm typecheck` PASS (root turbo, now working locally), executor integration suite PASS 10/10.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R155-01 | Open (Medium) | Not fixed: carried forward, awaiting owner acceptance | No code change. Carried to #226 (issuecomment-7482342926) and #241 (issuecomment-7482344003). The M1 owner must record acceptance with a name and date on PR #383. |
| R155-02 | Open (Medium) | Fixed and verified | 5 new int tests: `blocked` → `policy_blocked`; `review_required` → `passed`; a policy failure and a thrown policy error → `execution_error` with Cleanup run; missing evidence → `execution_error` at Slither with no M4 call. |
| R155-03 | Open (Low) | Not fixed: carried to #174 | No change |
| R155-04 | Open (Low) | Not fixed: carried to #174 | No change |
| R155-05 | Open (Low) | Not fixed: question for the lead | No change |

- New findings: none. The test-only delta adds an optional `runRead` parameter to the test's `worker()` helper. No production code changed.
- Decision: **PASS WITH WARNINGS** - no Critical or High finding is open, and both ACs are Met. R155-01 still needs the owner's recorded acceptance before merge. Approval must come from the M1 backup reviewer.
