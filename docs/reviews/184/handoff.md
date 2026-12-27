# Review Handoff - #184 / F-06: finished runs appear in Approvals

## 1. Phase

- Ticket: #184 / F-06 · TM6 Approval · Size M · absorbs #221.
- Module: M4 Security & Governance; M1/M5 public facades and lead-owned migration/worker paths.
- Developer: Kaveesha Nethmal.
- Date: 2026-12-14.
- CP2 candidate: implementation pushed to draft PR #465; independent review and live acceptance remain outstanding. This is not CP3 or a claim of Done.

## 2. Objective

Persist an eligible finalized run's governance state inside M1's caller transaction. Show actual approval evidence in the read-only Approvals list. Establish the persistence and read foundation for #208 (C-012) and #457 (C-013), without taking over those commands or the upstream finalization/evaluation writers.

## 3. Implemented

- T-26 `governance.run_governance`: one current entry per run, project scope, exact current evaluation, status/source, decision timestamp, positive row version, paired D1 closure fields and timestamps.
- T-27 `governance.run_approvals`: append-only decision records; scoped references to T-26 and T-24; at most one Human and one System decision per run; System reviewer null, Human reviewer required, nonblank rejection reason. The custom migration uses restrictive provider PK references and revokes application-role UPDATE/DELETE/TRUNCATE on the decision log and DELETE/TRUNCATE on the current entry.
- Real GovernanceService replaces the C-010/C-011 production stand-in binding. C-010 validates exact stage evidence and scope, skips ineligible runs, creates Pending or Approved/System, and records the associated notification or audit inside the supplied transaction. Conflict handling avoids duplicate inserts/effects. C-011 reads exact bound evaluation/version and matching decision attribution, omits unknown/out-of-scope IDs, and returns no eligibility without persisted approval. Contradictory evidence raises UnavailableError on this read interface.
- The evidence projection joins current evaluation, bound version and Human/System decision rows within M4. D1-closed rows retain pending_approval and are excluded from the list. The list uses a descending run-ID cursor.
- GET /api/v1/projects/{projectId}/approvals uses project.view metadata plus an explicit C-001 authorization check before the query. It calls public M1/M5 facades for run and reviewer metadata. OpenAPI and the typed client are regenerated.
- The Approvals route and sidebar are enabled. The UI uses the real API, six table columns, status filters including Auto-approved — Local only, pagination, loading/empty/error/denied states, and working run-evidence links. Review controls are deferred to #208; policy editing and advanced history/filtering to P-27/P-29. The contradictory quorum example is not implemented.
- The shared GovernanceService suite runs against the stand-in and the real API-wired PostgreSQL provider. Additional integration tests cover rollback, duplicate/concurrent finalization, historical binding, scope, closure, archive behavior, immutable decisions, and guarded HTTP pagination.
- A test-only lint correction qualifies the standard Response constructor as `globalThis.Response`; production behavior is unchanged.

## 4. Changed files

Review the [complete PR diff](https://github.com/intelli-collective/ChainOps/pull/465/files), pinned to the code revision in §9.

| Area | Paths |
|---|---|
| Persistence | `apps/api/db/migrations/0028_m4_add_run_governance.sql`, `0029_m4_run_governance_integrity.sql`, both snapshots and journal; M4 `infra/tables/run-{governance,approvals}.table.ts`, `infra/governance.repository.ts` |
| Domain/provider | M4 `domain/approval-initialization{,.spec}.ts`, `application/governance.service.ts`, `application/governance-view.ts`, temporary provider bindings/tests, module/worker composition, `public/governance-service.int.spec.ts`, `public/default-policy.int.spec.ts` |
| API/fixtures | M4 `application/approvals-query.service.ts`, `http/approvals.{controller,schema}.ts`, HTTP module, M1/M5 test fixture helpers, M4 stand-in, `apps/api/openapi.json`, `packages/api-client/src/schema.ts` |
| UI | Approvals page, `apps/web/src/features/m4-governance/approvals/`, sidebar availability/navigation tests, web test registration |

No shared contract declaration changed. No production changes to the private M1/M5 modules. Generated migration snapshots and OpenAPI/client account for much of the large diff. Confirm the final scope and size during lead review.

## 5. Authority and decisions

- [#184](https://github.com/intelli-collective/ChainOps/issues/184), F-06, ADR-022 rules 2/3/9, ADR-026, T-26/T-27, C-010/C-011, Jobs-and-Events, DB-14/15/29–36, TST-09/11, ADR-030/031, DoD A19–A23.
- M4 owner accepted C-011 within #184 and the two-column D1 representation during CP1 coordination. The proposed lead disposition also supports those directions. OPEN: formal lead decision/ticket/documentation reconciliation was not recorded on the inspected baseline; do not treat it as approved normative wording.
- M4 owner authorized the minimal F-06 status views, nonfunctional-control omissions, and a development-only policy-off demonstration fixture. The latter is not evidenced as a committed demo-seed extension on this revision.
- DB-14: current implementation uses restrictive provider primary-key references across modules and scoped M4 foreign keys, not a composite cross-module FK exception. Run/project agreement is also checked through C-007 and lifecycle interfaces.
- OPEN: confirm project/run/governance lock ordering with M1/M5; check the real #224 caller once available.
- ASSUMPTION: the existing notifications inbox link is an acceptable interim app-relative destination. The C-010 context does not provide an organization slug. Confirm the intended direct link with the lead/M5; do not invent a public contract or access private tables.
- OPEN: reconcile AC-M4.5.F03-04 and Superseded-Wording/readiness documentation through the coordinated lead documentation PR. D1 confirmation, C-011 redistribution and the C-013 errata remain lead coordination items. C-013 is not implemented here.

## 6. Acceptance traceability

| Requirement | Evidence / current disposition |
|---|---|
| #184 state-machine unit tests | `domain/approval-initialization.spec.ts`; unit CI passed on the pre-lint-fix code revision. |
| Passed main → Pending | Shared C-010/C-011 suite and real PostgreSQL fixtures; live pipeline-driven check pending. |
| Blocked or non-main → absent | Shared and real-provider cases; live pipeline-driven check pending. |
| Allowed with human approval off → Approved/System, Local only | Real-provider concurrency/audit/historical-binding cases and HTTP/UI fixture assertions; live policy-off scenario pending. |
| C-010/C-011 contract suite | Shared assertions run against real provider and stand-in, with additional real-provider PostgreSQL cases; integration CI passed on the pre-lint-fix revision. |
| #221 Approvals frame/read-only Developer | Six-column component assertion, guarded archived-project read, scope/permission and rendering tests. Figma frame 6290:41539 (page 6290:39578); independent running-app visual check pending. |
| Immutable evidence and rollback | PostgreSQL fixtures assert privilege denials, duplicate Human decision refusal, System + Human history, rollback, and contradictory evidence refusal. |
| DoD A19–A23 | OPEN: non-author running-app test, demo fixture readiness and live #224/#219 integration. No completed F-06-specific browser acceptance is claimed. |

## 7. Verification

Historical CP1 baseline: `d613587aa54f36f7c8cd767a6f082f60250839cb`. Reported pinned Node 24.23.0 / pnpm 12.25.1; frozen installation, build, typecheck, Drizzle check and workspace unit tests passed (582 API unit tests). Default baseline integration: 663 passed, 6 failed, 1 skipped; timing-sensitive startup/demo-seed cases passed on narrower diagnostic reruns. This is reported baseline evidence, not a waiver.

Original pushed code: `d7777152ee6299814a10667af8806a5a0e79ea60`.

| Command/check | Result at original pushed code | Evidence |
|---|---|---|
| Install, typecheck, unit, integration, build | PASS | [CI run 49232905966](https://github.com/intelli-collective/ChainOps/actions/runs/49232905966) |
| Migration checks, OpenAPI drift, contract-names, commitlint, commit-hygiene, PR title/body | PASS | Same CI run |
| Lint | FAIL | [Lint job](https://github.com/intelli-collective/ChainOps/actions/runs/49232905966/job/151461058149): approvals.spec.mjs:61:48, Response no-undef |
| Compose E2E workflow | PASS | [E2E run 49232905995](https://github.com/intelli-collective/ChainOps/actions/runs/49232905995); existing suite, not proof of F-06 live acceptance |
| Fresh/populated PostgreSQL upgrades | Reported PASS by interrupted implementation session | Applied all 30 migrations; retained existing evidence without creating historical approvals. Exact local logs not recoverable here. |
| Dedicated Chromium F-06 running-app check | NOT VERIFIED | Interrupted session reported a compile timeout and retry; no completed result available. |

Code revision after lint correction: `abefb2b7f835cff193ba37ebddaf2ed0de6e6cde`. [CI run 49241123632](https://github.com/intelli-collective/ChainOps/actions/runs/49241123632) and [E2E run 49241123586](https://github.com/intelli-collective/ChainOps/actions/runs/49241123586) were in progress when inspected. Check final PR-head results; do not transfer previous green checks to a new SHA. The correction was made through the remote repository interface, without an available local checkout or pre-commit hook run. Local mandatory validation and commit-policy compliance remain to be confirmed. Coverage: not available.

## 8. Remaining items and independent test steps

- #224 (M1 transactional finalization) and #219 (real policy evaluation) are still open. They are F-06 Accept after gates. Keep the PR draft; do not treat fixture-driven integration as completion of these upstream paths.
- No committed S-02 demo-seed extension or dedicated F-06 Playwright spec was found in the pushed diff. Confirm what is needed for A21 and the policy-off scenario. Keep fixtures development-only; no historical approval backfill, production default change or simulated live evidence.
- Non-author after the dependencies are available: use an isolated standard local Compose stack (`pnpm dev`, `pnpm db:seed:demo`), sign in as authorized demo users, open ChainVault Approvals, and execute the three issue test steps using real pipeline completion. With human approval required, an eligible Passed main run appears Pending; blocked/non-main does not appear; with a documented owner-approved policy-off setup, an Allowed main run appears Auto-approved — Local only. Check unlisted Developer read-only visibility, outsider refusal, filters, pagination and run-evidence links. Record tester/date/commit/results and non-sensitive desktop screenshots on #184 or PR #465. If the upstream implementation or fixture is missing, record BLOCKED, not PASS.
- Coordinate #461 migration numbering (its draft currently also proposes 0028) and #464 finalization wiring before merging. Serialize migration merges; regenerate the unmerged migration pair if main advances.
- Project board status was not accessible in CP1. No board mutation is claimed.
- Original interrupted worktree and any unpushed changes are unavailable to this handoff. Do not discard or overwrite them; inspect and reconcile them before resuming that worktree.
- Independent review, human lead/module-owner approval, final same-head CI, required local checks and CP3 are pending.

## 9. Git

- Base branch: main.
- Base SHA: `d613587aa54f36f7c8cd767a6f082f60250839cb`.
- Branch: `184-add-run-governance`.
- Original implementation head: `d7777152ee6299814a10667af8806a5a0e79ea60`.
- Last code commit: `7e47fcf1e6912aa7097616e612026505f07c509b` (test only; see §11).
- Last independently reviewed implementation SHA: `abefb2b7f835cff193ba37ebddaf2ed0de6e6cde`.
- Pushed to origin: yes. Sections 6-8 describe the state before the review; §11 supersedes them where they differ.
- PR: [#465](https://github.com/intelli-collective/ChainOps/pull/465), draft, requested reviewer @Trishan0. Do not merge.

## 10. Independent review instructions and downstream handoff

Use chainops-code-review for #184, with range `d613587aa54f36f7c8cd767a6f082f60250839cb...abefb2b7f835cff193ba37ebddaf2ed0de6e6cde`. Write the independent findings in `docs/reviews/184/review.md` and pin the actual reviewed revision. Prioritize:

1. Cross-tenant/project evidence consistency and PK-only cross-module FK integrity; application-role immutability and all state/source/evaluation constraints.
2. C-010 caller transaction, notification/audit effects, concurrent initialization, exact stage binding, archive/finalization lock ordering and C-007 reads from inside the transaction. Verify idempotency and rollback.
3. C-011 evidence/decision attribution, D1 closure and fail-closed behavior. Confirm intended handling of inconsistent rows separately for C-011/list and the future C-013 contract.
4. API permission checks, archived reads, pagination, UI read-only behavior, error handling, accessible controls and actual Figma fit.
5. API and worker composition, migration order and upgrade safety; unresolved docs/owner decisions; actual acceptance and validation gaps. Do not approve based only on existing CI.
6. Re-run focused governance-service PostgreSQL integration and approval-initialization unit tests plus relevant web lint/tests. Review final-head CI, local mandatory checks and non-author steps separately.

For #208 after the authorized #184 integration: use the existing T-26 row lock/row-version protocol, append T-27 Human evidence atomically with the current-state transition, retain System history and exact evaluation/version binding, and replace only APPROVAL_SERVICE's stand-in. Extend the review destination and tests in #208. For #457, reuse the M4 evidence projection if appropriate, preserve its separately agreed denial envelope, and replace only DEPLOYMENT_GATE's stand-in. Coordinate shared module/binding files. C-012/C-013 implementation and the reevaluation writer are outside #184.

## 11. Finalization pass - 2026-12-14

### Change
- `7e47fcf` extends the D1 closure case in `public/governance-service.int.spec.ts`: replaying `onRunFinalizedInTx` after closure returns the stored pending entry, leaves entry, decision, audit and job counts unchanged, and keeps the closure. Closes the R184-04 test gap. No production code changed since `abefb2b`.
- This commit is not independently reviewed. `review.md` is unchanged and still records FAIL; a delta review of `abefb2b..HEAD` is required.

### Verification at `7e47fcf`
| Check | Result |
|---|---|
| `governance-service.int.spec.ts`, local, Testcontainers PostgreSQL 18 | PASS 13/13 |
| `approval-initialization.spec.ts`, local | PASS 13/13 |
| Web approvals component tests, local | PASS 2/2 |
| Pre-commit hook (lint, typecheck), local | PASS |
| [CI](https://github.com/intelli-collective/ChainOps/actions/runs/49295824301) and [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/49295824326) | PASS, all 14 checks |

Not run: full local suites, and F-06 in a running app. The demo database was not migrated.

### Review findings
| ID | State |
|---|---|
| R184-01 | Fixed (CI integration pass). |
| R184-02 | BLOCKED, still blocking. |
| R184-03 | Open, no change. C-011 states `UnavailableError` as its failure behaviour, and the list currently does the same. Omitting bad rows needs a lead decision. |
| R184-04 | Test added; awaits delta review. |
| R184-05 | Open: lead/M5 to confirm the notification link. |
| R184-06 | Open: #461 (draft) also uses 0028. Whichever merges second regenerates its migrations. |

### Live acceptance blockers
- #224 and #219 are open. On this branch no M1 code calls `onRunFinalizedInTx`, and no production code writes a stage row to `governance.policy_evaluations`.
- Ordering hazard for #224/#219: the real provider throws `UnavailableError` for a Passed `main` run whose `policyEvaluationId` is null, which rolls back M1's outcome transaction. The stand-in returns Pending for the same input, so the shared suite does not show the difference. #224 must not call C-010 for such a run before a bound evaluation exists, unless the lead decides otherwise.
- No policy-off demo-seed step or F-06 Playwright spec is committed. A live Auto-approved run needs #219 and #224 first, and the fixture must not turn off human approval for the Pending scenario.
- A non-author still has to run the ticket's test steps (DoD A19).

## Follow-up on F-06 acceptance

- Base: `main` at `300fe8d592aa706d171c880315d036ee17e4c2ce`.
  Branch: `184-verify-approvals-flow`.
- #219 and #224 are closed. The existing Compose browser flow now opens the
  Approvals list after a passing main push. It selects **Pending**, checks
  **Pending Approval** on Run #2, and opens that same run from the list to
  continue the existing approval and deployment flow.
- Browser test: `apps/web/e2e/flow.e2e.ts`, step `[AC-M4.4.F01-01]`.
  Local Playwright discovery passed. Runtime verification belongs to Compose CI.
- Governance integration tests for C-010, C-011 and F-06 passed on this
  workspace (13 passed, 21 filtered out).
- Non-author running-app verification is still open. On a test project, submit a
  passed main run and check **Pending**. Submit a policy-blocked main run and a
  non-main run and confirm neither enters Approvals. On a project with a
  reachable Local environment, switch off **Require human approval**, run an
  Allowed main revision, and confirm **Auto-approved — Local only**. Check the
  list against Figma frame `6290:41539` and check read-only behavior with an
  unlisted Developer. Record the tester, revision, date, and each outcome.
- This follow-up supplies one browser regression for R184-02. The full
  acceptance record and TM6 sign-off (#421) stay open.

### Additional automated coverage

- The Pending list check passed in [Compose CI](https://github.com/intelli-collective/ChainOps/actions/runs/51972126582)
  at `942d5558`. All 14 checks passed on that revision.
- The same browser flow now also saves policy v2 with human approval off, runs
  the same source again, and checks that the new run appears under
  **Auto-approved — Local only**. Blocking rules stay enabled. Browser execution
  of this added scenario is pending CI on the new commit.

### Approvals visual follow-up

[Trishan's running-app report](https://github.com/intelli-collective/ChainOps/pull/559#issuecomment-8101732667)
records four functional passes at `1f22ddfc`, a non-main push that did not trigger
a run, and differences from Figma `6290:41539`. The integration suite verifies that
a finalized non-main run does not enter Approvals.

- Updated the M4 list with breadcrumb navigation, a Release Policies link,
  status pills, and Review or View links based on the recorded status. The
  self-approval note appears only when the project setting was read and is off.
- Added page size, the current range and page number using existing cursor
  paging. Recheck the list against the frame after the update.
- OPEN: search across run/commit/person, reviewer and date filters, total
  count, and first/last-page controls. The list API offers status, limit and
  next cursor only. C-007 can hydrate known run IDs but does not offer a search
  across runs. Global filtering and totals need a separate read design.
- ASSUMPTION: the breadcrumb back link opens the delivered project run list.
  The Figma quorum counter is obsolete under ADR-022's one-decision rule.

### Search, reviewer and time filters

- Approvals accepts project-scoped search by run number, commit, or displayed
  person, a reviewer choice drawn from recorded decisions, and an inclusive
  UTC decision date range. These filters apply before the results are paged.
- Search resolves candidate runs and names through C-007 and C-003. A request
  searches up to 150 candidates; Next page continues from the cursor when more
  candidates remain, including when a batch contains no matches. This avoids
  an unbounded request and makes the sparse-results behavior visible.
- The date filter applies to the decision timestamp. Pending runs have no
  decision date and are excluded while a date bound is active. Existing status
  filters can be combined with the new controls.
- Only the M4 HTTP response and generated client change. Shared provider
  contracts and tables stay fixed. Project-wide totals and last-page
  navigation remain open.
