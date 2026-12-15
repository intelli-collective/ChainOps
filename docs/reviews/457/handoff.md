# Review Handoff - #457 Real deployment gate (C-013)

## 1. Phase
- Ticket: #457 (T-M4-009 gate part, moved from #209) - feat(m4): add the deployment gate query
- Module: M4 Security & Governance
- Developer: Kaveesha Nethmal (`kaveesha-neth`)
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-15

## 2. Objective
Replace the `DEPLOYMENT_GATE` TEMP-STAND-IN with the real C-013 `checkRunForTarget` (ADR-022 rule 8). Read-only, never cached, all denial reasons returned together. Governance only (rule 8.4).

## 3. Implemented
- `application/deployment-gate.service.ts`: reads M1 run scope and branch via C-007, then the validated C-011 view (`getRunGovernance`) on every call. No second eligibility engine, no table access beyond C-011's, no writes, no audit, no network.
- `domain/gate-decision.ts`: pure rules. Local needs Approved (Human or System). Sepolia needs Approved + Human. Reasons come out in declared `GateDenialReason` order.
- Invariant: `allowed` must equal C-011's `localEligible` / `sepoliaEligible` on `main`, otherwise `UnavailableError`.
- Attribution: `approvedAt` and `approverUserId` only when Approved. A Human rejection is never reported as an approver. `policyVersion` is the bound evaluation's version, not the project's current one.
- Wiring: `GovernanceModule` binds `DEPLOYMENT_GATE` to the real class; the stand-in entry is removed. API and worker both resolve it (`worker-wiring.int.spec.ts`).
- Contract suite is scenario-based and runs on the stand-in and the real provider.
- No migration. No change to `packages/contracts`, shared tables, enums, error codes or audit names. C-011 behaviour is unchanged. The `AUTO_APPROVAL_LOCAL_ONLY` reason is only returned for Sepolia.

## 4. Changed files
`git diff --name-status 4009556...bc0ba6f` (8 files)
- A apps/api/src/modules/m4-governance/application/deployment-gate.service.ts
- A apps/api/src/modules/m4-governance/domain/gate-decision.ts
- A apps/api/src/modules/m4-governance/domain/gate-decision.spec.ts
- M apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts
- M apps/api/src/modules/m4-governance/application/temp-stand-in.providers.spec.ts
- M apps/api/src/modules/m4-governance/governance.module.ts
- M apps/api/src/modules/m4-governance/public/deployment-gate.int.spec.ts
- M apps/api/src/worker-wiring.int.spec.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md - rules 2.5, 8.1-8.4
- docs/predev/04-Contracts/Contract-Catalogue.md - C-013 (C-007, C-011 consumed)
- packages/contracts/src/m4/gate.ts - `DeploymentGate`, `GateAnswer`
- Issue #457; dependency record https://github.com/intelli-collective/ChainOps/issues/457#issuecomment-7706670668
- Not approved / open: see section 8 (D1 error semantics, D1 closure, D4).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Table test: Approved/System allows Local only; Rejected blocks every target; non-main -> `NOT_RELEASE_BRANCH` | Met | `[AC-457-01]` tests in `deployment-gate.int.spec.ts`; `gate-decision.spec.ts` (12 cases) |
| Contract suites pass incl. real side of C-013 | Met | `gateContract("stand-in")` and `gateContract("real")` in `deployment-gate.int.spec.ts`; CI `test-integration` |
| Reads saved rows only, never caches | Met | `[AC-457-02]` freshness test: pending -> human approval -> allowed on the next call; no new audit, job or approval rows from gate calls |
| Contradictory or unavailable evidence never allows | Met | `[AC-457-02]` tests: Human approval without a decision row, an entry on a non-main run, and a failing read all raise `UnavailableError` |
| Scope and tenant isolation | Met | `[AC-457-02]` test: other-project run, wrong org, no `projectId` -> `PLATFORM_NOT_FOUND`; user and system callers; archived project |
| Production DI resolves the real provider (API and worker) | Met | `temp-stand-in.providers.spec.ts`; `worker-wiring.int.spec.ts` (added assertion) |
| Live acceptance in the running app (#209, F-10a) | Not verified | Needs PR #456 on top of this branch |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `vitest --project unit` `gate-decision.spec.ts` | 12 tests | PASS | local, pre-rebase tree |
| `vitest --project integration` `deployment-gate.int.spec.ts` | 25 tests | PASS | local, on `4235210` (pre-rebase), ~400 s |
| `pnpm typecheck` (api) | whole api | PASS | local, pre-rebase tree |
| commit hooks (lint-staged, lint, typecheck) | both commits | PASS | on the rebased commits |
| CI run for `bc0ba6f` | build, commitlint, commit-hygiene, contract-names, e2e, install, lint, migrations-check, openapi-drift, pr-body, pr-title, test-integration, test-unit, typecheck | PASS (all 14) | https://github.com/intelli-collective/ChainOps/pull/482/checks |
- Not run locally on the rebased head, and why: Docker Desktop's engine returned HTTP 500 after the rebase (`Could not find a working container runtime strategy`), so no integration test could start. I did not restart or reset Docker, to protect the demo containers and data. CI ran the full unit and integration suites on `bc0ba6f` and passed.
- My earlier full `pnpm test` / `pnpm test:int` local runs are INVALID: the shell's working directory disappeared (`uv_cwd` ENOENT) and workers failed. No result is claimed from them.
- A local unit run of `temp-stand-in.providers.spec.ts` on the rebased tree aborted with SIGABRT (worker); the same spec passes in CI `test-unit`. Treated as a local environment fault, not confirmed.
- Coverage: UNAVAILABLE - not collected.
- Test limitations: gate evidence uses directly inserted persisted rows. The #208 decision command is not driven by these tests (they set the persisted shape, as C-011's own T-27 test does).

## 8. Known limitations and unfinished items
- **D1 - C-013 error semantics (OPEN, not approved).** The catalogue names both `allowed: false` and the in-process code `M4_RUN_NOT_APPROVED`. This implementation returns `ok({ allowed: false, denialReasons })`, matching `gate.ts`, the stand-in and M2's consumer. ASSUMPTION: no shared error semantics change is intended. If the owners want `M4_RUN_NOT_APPROVED`, M2's consumer and the contract change.
- **D1 - closure by reevaluation (OPEN, PROPOSED default from #184).** A pending run closed by reevaluation is denied as `POLICY_BLOCKED` + `APPROVAL_PENDING`. It is denied under any representation, but the reason mapping depends on the D1 representation.
- **D4 - delivery classification (OPEN).** No recorded lead disposition that #457's gate extraction satisfies the enabler-ticket rule. The PR uses `Refs #457` and states partial delivery.
- **Reason order.** The earlier stand-in suite listed `[APPROVAL_PENDING, NOT_RELEASE_BRANCH]`. The real gate uses declared order and cannot produce that pair (an entry on a non-main run is contradictory and raises `UnavailableError`). The shared suite now asserts a multi-reason non-main case (`NO_APPROVAL_ENTRY` + `NOT_RELEASE_BRANCH`).
- A non-`main` run with an approval entry raises `UnavailableError` (inherited from C-011) rather than a plain denial.
- Gate callers must pass `ctx.projectId`; without it the answer is `PLATFORM_NOT_FOUND`. M2's call sites pass the project's context.
- At the time of writing `main` is ~19 commits ahead; the PR reported MERGEABLE (state BEHIND). Retain a rebase / Update-branch before merge.
- Remaining live acceptance: #209 (PR #456) wizard preflight and F-10a pre-sign check on this provider; #184 live acceptance is separate.
- Open questions for owners: D1 (x2) and D4 above.

## 9. Git
- Base branch: main
- Base commit SHA: 4009556f459b7961ba733f5bab5df71d51dd456b
- Implementation branch: 457-real-deployment-gate
- Reviewed implementation commit SHA: bc0ba6f0ffa659c3733d6df28d67a1a80110eff3 (this handoff is a later docs-only commit)
- Rebase note: the branch was first pushed at `4235210` on base `f48eaac`, then rebased onto `4009556` after #208 (PR #467) merged, and republished with `--force-with-lease` after the owner chose that option. Old head `4235210`; conflicts were in `governance.module.ts` and `temp-stand-in.providers.ts` only.
- Pushed to origin: yes
- Working tree at handoff: clean except this file
- PR: https://github.com/intelli-collective/ChainOps/pull/482 (draft)

## 10. Instructions for Claude's review
- Review range: `4009556...bc0ba6f`
- Focus first on: `deployment-gate.service.ts` (fail-closed paths, scope checks, the allowed vs eligibility invariant), then `gate-decision.ts` and the `[AC-457-01/02]` tests.
- Security surfaces touched: approvals and governance (permission-adjacent read path). Signer and sandbox untouched.
- Documentation consistency check needed: yes - C-013 `M4_RUN_NOT_APPROVED` vs `allowed: false`, and reason ordering.
- Commands to re-run: `pnpm --filter @chainops/api test:int -- deployment-gate`, `pnpm --filter @chainops/api test -- gate-decision`.
- Out of scope, don't review: PR #467 / #208 code, #209 wizard, M2 consumer.
