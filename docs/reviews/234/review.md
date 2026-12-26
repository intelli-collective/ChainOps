# Independent review — #234 release policy editor

## 1. Phase and reviewed revision
- Handoff: `docs/reviews/234/handoff.md`; M4 / Kaveesha; reviewed 2026-12-26.
- Range: `cc7f43fdae3082fbe0e70cccd382a96f27abcfd1...9cbed899f8844a37ca40735d9de2339159c2f8bc`, branch `234-edit-release-policy`.
- Draft partial-delivery PR: https://github.com/intelli-collective/ChainOps/pull/558
- Revision check: matches all 21 listed files. Merge-base with fetched `origin/main` remains the stated base. HEAD and working-tree differences from implementation are confined to the parent's handoff documentation. Tests ran on this identical implementation, without checking out or changing Git state.
- Skills: chainops-code-review; scoped chainops-security-deployment-review; documentation-consistency in phase-review mode. Reviewed backend, tests, UI and generated API changes separately; generated schemas checked against route schemas.

## 2. Overall decision
**FAIL for full ticket acceptance — required running-app, Figma and recorded non-author acceptance remain Not verified.** This is an acceptance hold, not a newly discovered implementation defect.

**Bounded implemented save review: no blocking defect found.** Both requested reruns pass. The supported `reevaluatePending: false` path preserves immutable versions, rejects stale saves and records changes transactionally. This review does not approve or waive the unavailable `true` branch, close #234, authorize merging, or substitute for human GitHub approvals. Any partial integration remains subject to the repository's lead/code-owner process.

Blocking acceptance items: the outstanding checks listed in sections 6 and 9. No Critical or High implementation finding identified in this pass.

## 3. Critical findings
None.

## 4. High findings
None in the bounded implementation. Full acceptance is held as explained above; the handoff accurately discloses that limitation.

## 5. Medium and Low findings
None confirmed in this single pass.

## 6. Requirements compliance
| AC / requirement | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-M4.3.F01-01: version and project association | Partial | Met at automated boundary | Integration saves the next immutable project version; DOM save refreshes version and resets dirty state. Running-app acceptance remains pending. |
| AC-M4.3.F01-02: report exact evaluated version | Stage boundary met | Met at stage boundary | Rerun binds a real Policy stage to the saved stricter version using C-007 evidence and golden Slither observations. Full next-run flow not exercised. |
| AC-M4.3.F01-03: shared audit | Partial | Met at automated boundary | Real PostgreSQL audit rows; audit and replay-completion failure injection rolls back the version and allows retry. Human audit inspection pending. |
| AC-M4.3.F01-04: backend refuses unauthorized actor | Partial | Met at automated boundary | Developer/Owner/Admin refusal, outsider visibility denial, project context, archive and conditional toggle permission checked by rerun. |
| #234 stale version / concurrent save | Partial | Met at automated boundary | Real-PG concurrent saves yield one winner and one version conflict; DOM conflict preserves draft until explicit reload. Two-person running-app check pending. |
| FR-M4-048 / Local System vs Sepolia Human | Partial | Not verified end to end | Saved toggle and separate permission tested here; finalization/gate test code traced and parent's 2-pass log inspected. No deployment or full running-app path run. |
| P-27 Figma frames 6290:41435, 6800:22578, 6800:22935 | Not verified | Not verified | No browser/Figma comparison performed by reviewer. |
| DoD A19–A22 / original full visible result | Pending | Not verified | No recorded non-author running-app test, manual comparison or full next-run result supplied. Automated review is not that acceptance. |
| C-014 pending reevaluation / AC-M4.3.F01-R2 | Deferred #253 | Not met in this delivery; explicitly excluded from bounded save | `policy.service.ts` rejects true before writes; editor always sends false and states existing evaluations/pending approvals retain their policy. No reevaluation prompt or implementation claimed. |

DECIDED references checked: ADR-022 rules 3–5; LATER-M4-006 stored v1 decision; C-014/C-015 and C-039; Permission-Catalogue policy rows; Jobs-and-Events policy audits; Error-Codes policy entries; P-27 and DoD A19–A22. OPEN future operators and #253 disposition were not treated as implemented requirements. No Critical severity, quorum, deployment approval or synthetic latest-revision violation banner is required by these approved sources.

## 7. Security observations
- Scoped surfaces: B authorization, C governance, K duplicates/retry, and J changed-source secret/log hygiene. No signing, broadcasting, secret reads or deployment performed.
- B1–B6: GET requires project view, POST requires policy edit; service independently checks user/project visibility, active lifecycle, PM edit permission and separate toggle permission before replay/write. Query scope uses the authorized project. Owner/Admin privileges do not become policy write authority.
- Immutable T-24: latest base check plus the existing unique `(project_id, version)` constraint and targeted `onConflictDoNothing` settle simultaneous saves without updating historical rows. A losing save throws within the transaction, rolling back its idempotency claim.
- Replay: C-039 fingerprints the parsed base/policy/reevaluation payload with operation/project/organization/resource. Identical completed commands return their saved response before the latest-version check; changed payload/key reuse is refused. Permissions and lifecycle still run before replay.
- Atomicity: version insertion, policy audit, optional toggle audit and replay completion share the transaction. Completion failure throws rather than committing an unrepeatable response. No new network call or job is added inside it.
- C4/C6–C8: v1 fields and five severities remain unchanged; human approval stays versioned. The unsupported reevaluation branch fails closed rather than silently succeeding. Existing bound-version finalization and Local-only gate behavior were traced; this is not proof of full #253 support.
- No new cross-module internal imports, shared-contract/table modifications, dependencies or migration. M5 calls use typed public contracts. Generated API client additions are distinct from `packages/contracts/**` changes.
- UI retry keeps the request key for the same payload; explicit conflict reload discards edits and fetches current policy. Permissions disable editing/toggle controls, while backend remains authoritative.

## 8. Testing assessment
| Command / scope | Handoff claim | Reviewer result |
|---|---|---|
| From `apps/api`: `pnpm exec vitest run --project integration src/modules/m4-governance/public/project-policy.int.spec.ts` | PASS | **PASS**, exit 0, 1 file / 12 tests, 55.44 s |
| From `apps/web`: `node --import ./src/components/register-test-modules.mjs --test src/features/m4-governance/policy/policy-editor-dom.spec.mjs` | PASS | **PASS**, exit 0, 6 tests / 0 failures, 10.96 s |
| Full lint and typecheck | PASS | Not rerun; inspected logs show 8/8 and 7/7 successful tasks. Reported evidence only. |
| Three policy integration files | PASS, 24 tests | Not rerun together; inspected `/tmp/chainops-234-contracts-final.log` (3 files / 24 pass); new real-PG file independently rerun above. |
| Targeted finalization and gate | PASS, 2 tests | Scoped code trace plus `/tmp/chainops-234-local-gate.log` (2 pass / 56 filtered); not independently rerun. |

Commands ran sequentially. Real PostgreSQL/Nest integration exercises concurrency, immutable history, replay, failure rollback, permissions, archive protection, strict rule rejection and exact stage-version binding. Injected failures and toggle denial use public M5 contracts; DOM requests use a test API stub. These boundaries do not establish browser layout, actual deployments or human acceptance. Coverage: UNAVAILABLE — no coverage report produced. No claimed result contradicted by the requested reruns. Commit message is conventional with `Refs #234`; diff whitespace check passes.

## 9. Unverified items
- Kaveesha/non-author tester: record commit, tester, date and P-27 running-app steps, including stricter next run, two concurrent people, Local automation/Sepolia refusal and developer read-only access. This review does not fulfill DoD A19.
- Kaveesha/design reviewer: browser comparison to the three approved Figma frames remains pending.
- M4/lead: #253 owns pending reevaluation; retain explicit partial-delivery scope and keep #234 open until its required acceptance is completed. No waiver inferred.
- Full suites, lint/typecheck and gate tests were not independently rerun beyond the focused commands; logs and code traces have the limits stated above. OpenAPI was compared with route schemas, not regenerated.
- Main advanced after the pinned base; PR is reported mergeable but behind. No branch update performed. Any later update must preserve this implementation delta; this report does not review future changes or resulting CI.
- Human code-owner reviews and any required lead approval remain external gates. Owner-reported permission to work is not a fabricated approval or acceptance record.

### Decisions needed
- M4/lead: resolve #253's pending-run disposition through its own ticket; this review chooses no new governance behavior.
- Lead/code owners: decide whether this explicitly partial delivery may integrate under the existing partial-delivery process. Full ticket acceptance remains pending.

## Review round 2 — 2026-12-26
- Previous base/head: `cc7f43fdae3082fbe0e70cccd382a96f27abcfd1` / `9cbed899f8844a37ca40735d9de2339159c2f8bc`.
- New base/head: `5d4b71d4eed87786a80aaefffb4cdf7635a80636` / `4accabb219e36acdff23e4e37d6df6d08305bd36`; latest handoff sections 9–11 read. PR remains #558, partial delivery.
- Revision verification: `git range-diff cc7f43fd..9cbed899 5d4b71d4..4accabb2` reports `9cbed899 = 4accabb2`. Direct comparison of all 21 implementation/generated/test files is empty. New base is the implementation's merge-base; later branch commits contain review/handoff documents only. Application/package working-tree content also matches the pinned new implementation. No Git mutation performed.
- New-main dependency trace: nearby M4 stage/finalization/gate/repository changes classify invariant failures as `ConsistencyError` instead of dependency unavailability; they retain fail-closed checks, bound-policy selection and eligibility logic. Database pool changes use structured logging for idle connection errors. M1 adds recording of previously absent run commits. These changes do not alter the save transaction. No intervening changes to package manifests/lockfile, shared contracts, M5 permissions/idempotency, transaction wrapper or M4 table definitions were found. Unrelated main work was not re-reviewed.

| Prior item | Round 2 outcome | Evidence |
|---|---|---|
| Bounded save implementation | No new findings | Identical patch and files; PostgreSQL rerun below passes on the new base. |
| Full acceptance hold | Still pending | Manual/Figma/non-author acceptance and #253 limitations remain as recorded in round 1; no waiver or closure. |

From `apps/api`, reran only `pnpm exec vitest run --project integration src/modules/m4-governance/public/project-policy.int.spec.ts`: **PASS**, exit **0**, **1 file / 12 tests passed**, start **18:06:50**, duration **131.77 s** (runner output). This covers the rebased save race, replay, rollback, permissions and saved-version stage binding. No timeout or test code was changed. Coverage remains unavailable because none was requested or printed.

Unchanged UI's six tests, broad lint/typecheck and other suites were deliberately not rerun. Their round 1 results remain evidence for the original revision, not post-rebase executions. Latest branch CI and human approvals remain external gates; no claim is made that this focused run verifies the whole updated main.

Decision: **FAIL for full ticket acceptance, unchanged; no blocking defect found in the bounded implemented save.** No new findings. The parent may commit this appended report; this reviewer changed only `docs/reviews/234/review.md`.

## Review round 3 — 2026-12-26

### Revision and scope correction
- Audited head: `434c9d39ca9caa59c658a586273a69ebe34c8268`; implementation remains `4accabb219e36acdff23e4e37d6df6d08305bd36` on base `5d4b71d4eed87786a80aaefffb4cdf7635a80636`. Differences after implementation are handoff/review documents only. Application/package comparison to the pinned implementation is empty; original-to-rebased range-diff still reports an identical patch. No code or Git state changed by this review.
- **Correction to rounds 1–2:** treating AC-M4.3.F01-R2 / unfinished #253 as an acceptance hold for #234 was incorrect. Live [#234 / P-27](https://github.com/intelli-collective/ChainOps/issues/234) requires the save editor, stricter next run, stale/concurrent conflict, human-approval toggle, developer read-only view and Figma frames. It starts after #219 and accepts after #219/#414. Reevaluation is not one of its listed acceptance steps.
- Live [#253 / P-28](https://github.com/intelli-collective/ChainOps/issues/253) explicitly starts and accepts after #234 and #184. It owns the save-time re-check question, pending-run reevaluation and changed-run audit. Making #234 wait for #253 would introduce an erroneous dependency cycle. **P-27 can complete independently of P-28.** Full C-014 feature delivery remains partial until #253, and true remains honestly unavailable; neither fact alone prevents #234 acceptance. This clarification supersedes contrary implications in earlier rounds while preserving history.

### R234-01 — High — required E2E CI fails before editor interactions
- File: `apps/web/e2e/flow.e2e.ts:101`.
- Status: **CONFIRMED — Open CI blocker; root cause unproven.**
- Evidence: [E2E run 51949247518](https://github.com/intelli-collective/ChainOps/actions/runs/51949247518) reports failure for audited head `434c9d39ca9caa59c658a586273a69ebe34c8268`. Inspected `/tmp/chainops-audit-558-e2e.log`: initial execution and Playwright retry #1 both time out after 5,000 ms waiting for button `Cleanup passed` in the first-project-run step. Source lines 95–101 first wait for the Passed header, then assert each stage. Execution fails before policy-editor interactions; it provides no passing editor E2E evidence.
- Impact: PR #558 is not fully green and cannot meet its CI/merge gate. This does not establish a defect caused by the policy patch, nor establish that the failure is unrelated to it.
- Investigation lead, **POSSIBLE only**: `apps/web/src/features/m1-pipeline/runs/use-runs.ts:75` terminates detail polling via `isRunTerminal`; the run terminal check uses finished status. `apps/api/src/modules/m1-pipeline/jobs/execute-run.handler.ts:128` commits stage/outcome finalization before subsequently running cleanup at line 74. That ordering is compatible with a detail response becoming terminal before cleanup completes and then ceasing to refresh. Source compatibility is not proof of the observed CI cause.
- Recommended action: M1 owner with the PR author should correlate the failed Playwright trace, run-detail responses and worker cleanup timestamps; establish the cause, apply a scoped fix if needed, and obtain a successful required E2E run on the final branch head. Do not weaken the assertion or mark the failure unrelated without evidence. No fix or regression attribution is asserted here.

### CI, approvals and documentation evidence
| Evidence inspected live | Result / limit |
|---|---|
| [CI 51949247538](https://github.com/intelli-collective/ChainOps/actions/runs/51949247538), audited head | **SUCCESS**, all 13 jobs: install, commit-hygiene, pr-body, build, typecheck, pr-title, lint, test-unit, migrations-check, contract-names, test-integration, commitlint, openapi-drift. This supersedes the earlier reported-only CI status for this head, not the failed E2E result. |
| E2E 51949247518, same head | **FAILURE**, `e2e` job; initial execution and retry fail as R234-01 records. No local heavy rerun performed. |
| [PR #558](https://github.com/intelli-collective/ChainOps/pull/558) and [PR #557](https://github.com/intelli-collective/ChainOps/pull/557) | Both draft, MERGEABLE and BEHIND; formal `reviews` arrays empty at inspection. Permission to work and review documents are not human GitHub approvals. PR #557's implementation was not reviewed in this pass. |
| Current GitHub main | `eac8c37a69f63887c8e9518f4072816b72a98e8f`; this pass does not claim integration against that newer base. No fetch, rebase or branch mutation performed. |
| Contract-Catalogue inventory | Summary at `docs/predev/04-Contracts/Contract-Catalogue.md:76` says 38 contracts while inventory rows number 39; same observation exists at original base `cc7f43fd`, and file is unchanged. Baseline documentation observation for the lead to reconcile; no normative contract edit or ticket regression inferred. |

No new local tests, broad lint or heavy suites were run. Round 2's 12-test PostgreSQL pass and round 1's six DOM passes retain their recorded revision boundaries. Parent-authored handoff/PR/audit updates are outside this reviewer's writes and do not themselves establish acceptance.

Decision: **FAIL for current #234 acceptance / CI readiness**, due to **R234-01** plus P-27's own pending manual/Figma/non-author criteria. **Do not hold #234 merely because #253 is open.** No new bounded-save code defect confirmed; the CI blocker requires investigation and successful verification. Human code-owner approval remains outstanding. Only this round was appended to `docs/reviews/234/review.md`.
