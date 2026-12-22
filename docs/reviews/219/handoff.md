# Review Handoff - #219 feat(m4): release policy stage

## 1. Phase
- Ticket: #219 / F-05 - release policy stage
- Module: M4 Security & Governance
- Developer: Kaveesha
- Development tool: Claude Code (Claude Sonnet 5.5 at handoff)
- Date: 2026-12-22

## 2. Objective
Evaluate a run's scan findings against its policy version as the Policy stage, record Allowed,
Review required or Blocked, and show the decision with the rule behind it.

## 3. Implemented
- Precedence rules: Blocked > Review required > Allowed, with one reason per matching severity.
- Policy stage service: system actor, evidence checks, one stage evaluation per run, replayed.
- Replaces the stand-in that failed every Policy stage.
- `GET projects/:projectId/runs/:runId/policy` (`project.view`); OpenAPI and client regenerated.
- Policy Decision page and a Policy tab on the run.

## 4. Changed files
```
M	apps/api/openapi.json
A	apps/api/src/modules/m4-governance/application/policy-stage.service.ts
A	apps/api/src/modules/m4-governance/application/run-policy-query.service.ts
M	apps/api/src/modules/m4-governance/application/run-scan-query.service.ts
A	apps/api/src/modules/m4-governance/application/run-visibility.ts
M	apps/api/src/modules/m4-governance/application/slither-stage.service.ts
A	apps/api/src/modules/m4-governance/domain/policy-evaluation.spec.ts
A	apps/api/src/modules/m4-governance/domain/policy-evaluation.ts
M	apps/api/src/modules/m4-governance/governance.http.module.ts
M	apps/api/src/modules/m4-governance/governance.jobs.module.ts
A	apps/api/src/modules/m4-governance/http/run-policy.controller.ts
A	apps/api/src/modules/m4-governance/http/run-policy.schema.ts
A	apps/api/src/modules/m4-governance/infra/policy-evaluation.repository.ts
A	apps/api/src/modules/m4-governance/public/run-policy-read.int.spec.ts
M	apps/api/src/modules/m4-governance/public/stage-service.int.spec.ts
M	apps/api/src/worker-wiring.int.spec.ts
M	apps/web/package.json
A	apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/build/runs/[runNumber]/policy/page.tsx
M	apps/web/src/features/m1-pipeline/artifacts/run-tabs.tsx
A	apps/web/src/features/m4-governance/policy/policy-dom.spec.mjs
A	apps/web/src/features/m4-governance/policy/policy.module.css
A	apps/web/src/features/m4-governance/policy/policy.ts
A	apps/web/src/features/m4-governance/policy/run-policy-screen.tsx
A	docs/reviews/219/plan.md
M	packages/api-client/src/schema.ts
```

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md - r3, r5
- docs/predev/01-Decisions/ADR/ADR-026-pipeline-rules.md - r2, r13
- docs/predev/04-Contracts/Contract-Catalogue.md - C-009
- docs/predev/07-Development-Plan/Deferred-Decisions/M4.md - #162 entries
- docs/requirements/02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md - AC-M4.3.F02
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Table tests for precedence (#219) | Met | `domain/policy-evaluation.spec.ts` |
| Contract suite for StageService passes (#219) | Met | `public/stage-service.int.spec.ts` |
| A blocking finding ends Policy blocked (ticket test) | Not verified | No real pipeline run |
| A clean run passes and records the policy version (ticket test) | Not verified | Integration only; see section 8 |
| AC-M4.3.F02-01 Allowed/Review distinct from Approved | Met | spec above; `policy/policy-dom.spec.mjs` |
| AC-M4.3.F02-02 Review required reaches Approvals with reason | Not verified | Not exercised end to end |
| AC-M4.3.F02-03 Blocked absent from Approvals, cannot deploy | Partially met | Web test: no approvals link. List and deploy not exercised |
| AC-M4.3.F02-04 Result keeps version, evidence, time | Met | `stage-service.int.spec.ts`, `run-policy-read.int.spec.ts` |
| AC-M4.3.F02-05 Acknowledgement leaves decision unchanged | Not verified | Rules take only finding counts; no test |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | 8/8 tasks |
| `pnpm typecheck` | repo | PASS | 7/7 tasks |
| `pnpm test` | repo | PASS | api 1015; web 122, 270, 42; contracts 634; config 24; api-client 2 |
| `npx vitest run --project integration execute-run modules/m4-governance app.module openapi worker-wiring` | apps/api | PASS | 15 files, 199 tests |
| `npx vitest run --project integration` | apps/api, full | FAIL | Before the last rebase (base ad65b9e2): 992 passed, 8 failed, 30 skipped |
| CI `test-integration` (`pnpm test:int`) | full, PR #516 at 80e4aec3 | PASS | 109 files, 1064 tests passed; 6 files, 15 tests skipped |

The eight full-suite failures are in files this branch does not edit:
- m2 registry and demo seed (1 each): timeouts; passed on rerun without the full suite.
- m1 `run-docker.client.int` (2): also fail on plain `main` here.
- platform `database.int` (3: SIGTERM, two DB-37): 5 s timeouts, also on plain `main`.
- platform `database.int` #87 migration (1): 5 s timeout on the branch twice, passed on `main`.
  This branch has no migration; not investigated further.
- m1 `webhook.controller.int` (1 hook timeout): on `main` another test in the file timed out.

- Coverage: UNAVAILABLE - coverage was not collected
- Not run, and why: E2E and a real pipeline run (not attempted); browser view of the page (not done)
- Test limitations: Testcontainers PostgreSQL; scan data seeded by test fixtures

## 8. Known limitations and unfinished items
- ASSUMPTION: every finding counts, dependency findings included; acknowledgement never changes
  the result (BR-005).
- ASSUMPTION: reasons are plain English sentences; no stored format is defined.
- ASSUMPTION: an empty artifact list is not treated as missing evidence.
- The read returns the newest evaluation, not `run_governance.current_policy_evaluation_id` (#253).
- Figma's "2 Security Reviewers" and "Compiler errors" row are not built (ADR-022: one approval);
  Figma's button is a run tab. Accepted by the developer for this PR.
- Open questions for owners: the ChainVault fixture has no Allowed case (default: one High;
  `variants/fixed`: two Medium), so ticket test 2 and #184's approval-off path need another repo.

## 9. Git
- Base branch: main
- Base commit SHA: 2488d3cb054e1faceb3f7e617da18dd5a03d6845
- Implementation branch: 219-release-policy-stage
- Reviewed implementation commit SHA: 8d1b3bf439f5c800784d41291f1b37d15ec1e0e4
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/516 (draft)

## 10. Instructions for Claude's review
- Review range: `2488d3cb...8d1b3bf4`
- Focus first on: `application/policy-stage.service.ts` (evidence checks, replay, concurrency) and
  the run visibility check shared through `application/run-visibility.ts`
- Security surfaces touched: B, C, K
- Documentation consistency check needed: no
- Commands to re-run: `pnpm test`; the integration slice in section 7
- Out of scope, don't review: `packages/api-client/src/schema.ts` and `apps/api/openapi.json`
  (generated)

## Fix round 1
- New reviewed commit SHA: 40ac4ef4ff7f49bf5863b1bd3d279a707985c235
- Previous reviewed SHA: 8d1b3bf439f5c800784d41291f1b37d15ec1e0e4 (base unchanged: 2488d3cb)
- Review: `docs/reviews/219/review.md` (FAIL; no Critical or High findings)

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R219-02 | The page says "Approval under this policy", not "Next", so it states what the policy asks, not the run's state. The response still has no approval state; showing it would change the read. | `policy/run-policy-screen.tsx` | `policy-dom.spec.mjs`: "the approval line states what the policy asks" |
| R219-03 | Integration test: real `evaluatePolicy`, then `onRunFinalizedInTx`, `getRunGovernance` and `checkRunForTarget`, for blocked and review_required. Tests named for AC-02 and AC-03. | `public/stage-service.int.spec.ts` | 60 tests pass |
| R219-05 | Page tests for review required, off main, auto-approval, denied, error, version and tool versions. The read test now has a real Slither scan and asserts `findingCounts` and `slitherVersion`. | `policy-dom.spec.mjs`, `public/run-policy-read.int.spec.ts` | web 49 policy-area tests pass; read test passes |

Not fixed, for the owners:
- R219-01 (no clean repository for test step 2): needs a contract that Slither reports no High or
  Medium for, and Slither run to prove it. Adding a fixture is for the test-fixture owners to decide.
- R219-04 (empty artifact list): ADR-026 r6.3 says contracts with empty creation bytecode are not
  stored, so a run with only interfaces may have no artifacts. Kept as accepted; the owner can
  confirm or refuse an empty list.
- AC-M4.3.F02-05 has no dedicated test; the review found it Met by inspection.
- Still Not verified: real run, browser view, M1 owner approval of `run-tabs.tsx`.

Commands re-run after the fixes:
| Command | Result | Notes |
|---|---|---|
| `pnpm lint`, `pnpm typecheck`, `pnpm test` | PASS | api 1015, web 122/270/49, contracts 634 |
| `npx vitest run --project integration stage-service.int run-policy-read` | PASS | 60 and 1 tests |
| the slice in section 7 | FAIL | 197 passed, 4 failed in `governance-service.int.spec.ts` (5 s timeouts). Rerun: 2 fail, also with my changes stashed, so not caused by this branch. CI is the check. |

## Rebase onto main (2026-12-22)
- New base: 77fa062e2a2e8a76a6c61976c4eebc81649017e4. New reviewed code commit: 1fe37b3911cf52b4b965c4abe890266094cdf83a.
- Old pair for `git range-diff`: base 2488d3cb054e1faceb3f7e617da18dd5a03d6845, head 449c97e253fc7671c388e67ec9fbb097fa0d4f89.
- Conflict: `apps/web/package.json` (the `test` script); both sides kept. OpenAPI regenerated: no diff.
- Re-run: `pnpm lint`, `pnpm typecheck`, `pnpm test` PASS (web 127/277/49). The integration slice: 198
  passed, 3 failed, all in `governance-service.int.spec.ts` (5 s timeouts, same as before the rebase).
