# Review Handoff - #253 Re-check waiting runs after a policy change

## 1. Phase

- Ticket #253 / P-28, TM13
- Module M4 Security & Governance
- Developer Kaveesha Nethmal
- Development tool Codex
- Date 2026-12-27

## 2. Objective

Let the PM apply a saved policy version to runs waiting for approval. Close newly blocked runs and deny approval and deployment while preserving their Passed pipeline outcome.

## 3. Implemented

- Prefetches C-007 evidence on Yes after project visibility and policy edit checks. The save retains transaction-time lifecycle and permission checks and honors a completed replay after prefetch failure.
- Acquires the shared project lock, claims the request key and checks the policy version before locking the current open Pending Approval set in run-ID order. Approval uses the same governance row lock.
- Ignores prefetched runs outside the locked set. Missing evidence for a locked run rolls back the attempt, including the key, and restarts the whole sequence up to three attempts. The M4 owner approved wider use of the existing `M4_POLICY_VERSION_CONFLICT` code on exhaustion with “Runs waiting for approval changed while saving. Try saving again.”
- Reuses the bound stage scan and policy evaluator. Each eligible run gets a new record linked to its previous evaluation. All writes, the audit event and replay completion commit together. Yes audits both run-ID lists, including empty lists. No preserves current evaluations.
- Follows main's PROPOSED D1 representation. A newly blocked run keeps its Pending Approval status in storage with closure fields. Existing list filtering, direct review, decision refusal and gate checks use those fields.
- Reuses the shared dialog. The editor shows the backend's conflict detail, preserves the draft and same-choice key for retry, and refreshes Approvals and direct review caches after reevaluation.

## 4. Changed files

- M `apps/api/src/modules/m4-governance/application/policy.service.ts`
- A `apps/api/src/modules/m4-governance/application/reevaluate-pending.service.ts`
- M `apps/api/src/modules/m4-governance/governance.module.ts`
- M `apps/api/src/modules/m4-governance/infra/governance.repository.ts`
- M `apps/api/src/modules/m4-governance/infra/policy-evaluation.repository.ts`
- M `apps/api/src/modules/m4-governance/public/project-policy.int.spec.ts`
- M `apps/web/src/features/m4-governance/policy/policy-editor-dom.spec.mjs`
- M `apps/web/src/features/m4-governance/policy/policy-editor-screen.tsx`

## 5. Approved references

- `docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md` rules 4.5, 5.1 and 7
- `docs/predev/04-Contracts/Contract-Catalogue.md` C-007, C-011, C-014 and C-039
- `docs/predev/04-Contracts/Jobs-and-Events.md` event 23
- `docs/predev/04-Contracts/Permission-Catalogue.md` `policy.edit` and `system.policy.reevaluate`
- FR-M4-049 and AC-M4.3.F01-R2. Figma policy `6290:41539` and shared dialog `6290:46494`.
- Open: D1 remains PROPOSED. The lead owns the apparent conflict between rules 7.2 and 7.3.

## 6. Acceptance criteria

| AC | Status (Met / Partially met / Not met / Not verified) | Evidence (test name, command or path) |
|---|---|---|
| AC-M4.3.F01-R2 | Met | Policy integration covers both choices, eligible and excluded states, Pending filtering, both deployment gates, and the unchanged M1 outcome. The DOM suite covers both request values and dismissing without a save. |
| #253 audit and notification behavior | Met | The policy integration asserts the version and exact reevaluated and newly blocked IDs, actor attribution and absence of a notification. |
| #253 rollback, replay and concurrency | Met | Policy integration covers completion failure, replay after failed prefetch, the retry limit, both lock acquisition orders and both two-client timeout paths. |
| #253 Policy-stage redelivery | Met | Redelivery returns the original stage result after reevaluation stores a blocked result. |
| DoD A19 non-author manual acceptance | Not verified | Run the three issue steps as a non-author. Use a waiting run carrying a finding that the new policy blocks. Verify Yes removes it, No preserves its evaluation, and the audit lists the run. |

## 7. Verification

| Command | Scope | Result (PASS / FAIL / NOT RUN) | Key output |
|---|---|---|---|
| `pnpm lint --concurrency=1` | Repository, after rebase | PASS | 8 of 8 tasks succeeded, with 6 cached. Earlier full lint runs were interrupted or timed out. |
| `pnpm typecheck --concurrency=1` | Repository, after rebase | PASS | 7 of 7 tasks succeeded, with 3 cached. |
| `git diff --name-only -z origin/main...HEAD \| xargs -0 pnpm exec eslint` | Changed files, after rebase | PASS | Exit 0. |
| `pnpm --filter @chainops/api test m4-governance --maxWorkers=1 --testTimeout=20000` | M4 unit, after rebase | PASS | 96 tests. |
| `pnpm exec node --import ./src/components/register-test-modules.mjs --test --test-concurrency=2 src/features/m4-governance/{approvals,approval-review,findings,policy,scans}/*.spec.mjs` | M4 web, after rebase, from `apps/web` | PASS | 53 tests. |
| `pnpm --filter @chainops/api test:int project-policy.int.spec.ts stage-service.int.spec.ts governance-service.int.spec.ts --maxWorkers=1 --hookTimeout=240000 --testTimeout=20000` | M4 PostgreSQL, after rebase | FAIL | 113 of 114 passed, including all 20 policy and 60 stage tests. One existing F-07 HTTP review test encountered a database checkout timeout. |
| `pnpm --filter @chainops/api test:int governance-service.int.spec.ts -t 'serves guarded review and decision HTTP endpoints' --maxWorkers=1 --testTimeout=30000` | F-07 isolated retry, after rebase | PASS | 1 test. |
| `pnpm --filter @chainops/api test:int project-policy.int.spec.ts -t 'recheck=false' --hookTimeout=240000` | Identical No-path pool test against the original main backend | PASS | Both saves rolled back after bounded checkout timeouts. The original body and key succeeded on retry. No partial rows or claims remained. |
| `pnpm test --concurrency=1` | Repository unit, before rebase | FAIL | API reported 1,139 passed, 2 failed and 26 skipped across six affected suites. All six suites passed on isolated retry with 56 tests. |
| `taskset -c 2-4 pnpm --filter @chainops/web test` | Full web, before rebase | FAIL | 154 passed in the first group. The next group passed 343 of 345. Both failures, in the M2 wizard and M5 notification bell, passed on isolated retry. |
| `pnpm test:int --maxWorkers=2 --hookTimeout=240000` | Repository integration, before rebase | FAIL | Stopped after multiple suites reported setup or test failures, including Stage, Governance and policy fixture setup. The scoped reruns above ran the ticket tests. |
| `pnpm test:e2e` | Playwright end-to-end | NOT RUN | No isolated Compose E2E stack was provisioned for this worktree. |

- Coverage unavailable. These runs did not request coverage.
- The pre-rebase single-worker M4 run reported a duplicate-key error on the existing concurrent finalization test. The same test passed on isolated main and in the post-rebase M4 run. Three other pre-rebase Governance tests timed out. The only post-rebase Governance failure passed on isolated retry.
- Non-author manual acceptance is pending for all three issue steps.

## 8. Known limitations and unfinished items

- A run can use the old policy at its Policy stage and have no `run_governance` row when the save selects rows. It can later enter Pending on the old evaluation and be approved. This includes runs between Policy stage and finalization, including when finalization happens after the save. The shared project lock does not serialize the two operations. This follows rule 5.1 and rule 7.3, and conflicts with the guarantee in rule 7.2.
- Draft follow-up issue, unpublished. **Resolve policy-save races with runs awaiting finalization.** The lead should reconcile rules 5.1, 7.2 and 7.3 and decide whether to include runs that bind an older policy and enter Pending after selection. Test old-version Policy-stage completion, stricter save, finalization and approval in that order.
- Platform limitation. M5 permission reads open a separate pooled connection while the policy-save transaction holds one. Two concurrent saves can time out under a two-client pool, including the No path on main. The checkout wait is bounded and both tests verify rollback and same-key retry.
- Draft follow-up issue, unpublished. **Avoid nested connection checkout during transactional permission checks.** Reproduce concurrent policy saves with two pool clients. Preserve current permission and archive checks and verify saves settle without pool starvation, partial writes or orphaned key claims.
- All eligible rows are locked and processed in one transaction. The existing 64 KiB replay-response cap can cause an oversized result to roll back at completion. Large-list throughput was not measured.
- PR #559 was open when `origin/main` was fetched and rebased. The rebase was a no-op. Acceptance remains pending.

## 9. Git

- Base branch main
- Base commit SHA `0ddbf319dfd3c207fd0a90e5e308072af185c974`
- Implementation branch `253-reevaluate-pending-runs`
- Reviewed implementation commit SHA `b6595c7912f20f101a74dfe3f4124f7416c3fb1b`
- Pushed to origin pending at handoff authoring
- Working tree has the handoff only before its commit.
- PR unavailable at handoff authoring. Draft follows the handoff commit.

## 10. Instructions for Claude's review

- Review range `0ddbf319dfd3c207fd0a90e5e308072af185c974...b6595c7912f20f101a74dfe3f4124f7416c3fb1b`.
- Focus first on prefetch coverage under locks, retry rollback, completed replays, authorization, the approved conflict-code reuse and the two lock-acquisition orders.
- Security surfaces B, C and K. Documentation consistency check for ADR-022 rules 5.1, 7.2 and 7.3.
- Re-run the policy integration and M4 web commands from section 7. Use the F-07 isolated command if its checkout timeout recurs.
- Out of scope: contract changes, other modules and finalization changes described in section 8.

## 11. Fix round — 2026-12-28

- Original implementation base: `0ddbf319dfd3c207fd0a90e5e308072af185c974`; old PR head: `cf7d3780343f15180a58ffe373b95d62d2bbb669` (after merging main at `5b7e70e210815870a28b74675a465867662f69d5`).
- New base: `5b7e70e210815870a28b74675a465867662f69d5`; rebased code head: `4ce9c308366cf3bccecdb0db0a5a35b5913ce19e`.
- Replayed the five ticket commits in their original order, omitting the two-parent branch-update merge. Resolved the overlapping Drizzle import in `governance.repository.ts` by retaining both sets of imports, exactly as in the former merge commit.
- Verified the rebased code tree SHA `2738ab94a74e119579d508bfbc76894ddf0473e6` is identical to the old PR head tree. No runtime or test source changes were introduced in this fix round.
- Commit authors and committers resolve to the PR author's linked GitHub account. Local lint, typecheck and tests were not rerun; fresh CI and reviewer approval are required on the rebased head. The outstanding manual acceptance and architectural decisions remain unchanged.
