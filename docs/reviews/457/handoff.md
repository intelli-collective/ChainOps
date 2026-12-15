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
`git diff --name-status e202014..612db13` (13 files, plus this handoff)
- A apps/api/src/modules/m4-governance/application/deployment-gate.service.ts
- M apps/api/src/modules/m4-governance/application/temp-stand-in.providers.spec.ts
- M apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts
- A apps/api/src/modules/m4-governance/domain/gate-decision.spec.ts
- A apps/api/src/modules/m4-governance/domain/gate-decision.ts
- M apps/api/src/modules/m4-governance/governance.module.ts
- M apps/api/src/modules/m4-governance/public/deployment-gate.int.spec.ts
- M apps/api/src/worker-wiring.int.spec.ts
- M docs/predev/04-Contracts/Contract-Catalogue.md
- M docs/predev/04-Contracts/Error-Codes.md
- M docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md
- M docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Working-Plan.md
- A docs/reviews/457/review.md
- A docs/reviews/457/handoff.md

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
Code revision tested: `3c91195` content, rebased as `612db13` (same code; the last commit is docs plus one comment). CI link: https://github.com/intelli-collective/ChainOps/pull/482/checks (run 49551882419 / 49551882416).

| Command | Scope | Result | Notes |
|---|---|---|---|
| CI on `612db13`: build, commitlint, commit-hygiene, contract-names, e2e, install, lint, migrations-check, openapi-drift, pr-body, pr-title, test-integration, test-unit, typecheck | whole repo | PASS (14/14) | authoritative evidence for the head |
| `vitest --project integration deployment-gate.int.spec.ts worker-wiring.int.spec.ts` (local, rebased head) | 27 tests | PASS, exit 0 | includes the 25 gate tests and the worker resolution check |
| `vitest --project unit gate-decision.spec.ts` (local, earlier tree) | 12 tests | PASS | |
| `pnpm test` (local, full) | api + contracts | FAIL, exit 1 | contracts 622 passed; api 672 passed, 5 files failed with `HookTimeoutError` (10 s) while booting the app: main.spec, webhook-body-parser, problem-details.http, etag.http, openapi.document |
| `pnpm test:int` (local, full) | api | FAIL, exit 1 | 750 passed, 35 skipped, 4 files failed (see below) |
| targeted rerun, 4 failed integration files, `--maxWorkers=1` | 75 tests | FAIL, exit 1 | 35 passed, 6 failed, 34 skipped: governance-service (4 failed, 5 s test timeouts and one cascade assertion), run-docker.client (2 failed, Docker runner control plane), webhook.controller and database.int (all skipped after a hook failure / `Connection terminated unexpectedly`) |
| targeted rerun, `governance-service.int.spec.ts` with `--testTimeout=120000 --hookTimeout=180000` | 33 tests | FAIL, exit 1 | 32 passed, 1 failed: `[F-07]` (HTTP review endpoint of #208) returned 500; server log shows `timeout exceeded when trying to connect` (DB pool connect timeout) |
| targeted rerun, 5 failed unit files, `--maxWorkers=1` | | FAIL, exit 1 | `main.spec.ts` passed; the other four again hit the 10 s hook timeout |
| targeted rerun, `problem-details.http.spec.ts` and siblings with `--hookTimeout=120000` | | FAIL, exit 1 | `problem-details.http.spec.ts` still failed (10 tests skipped after the hook failure); the output was filtered, so the cause of this last failure was not captured and the other three files' status in this run is UNAVAILABLE |

- **Not modified by this PR:** none of the failing files import `DeploymentGateService`; the gate is not called by `[F-07]`, run-docker, webhook, database or the unit app-boot specs. `governance-service.int.spec.ts` ran 28 other tests green with long timeouts.
- **Confirmed (from logs):** the `[F-07]` failure is a database connection timeout; the other governance failures were 5 s `TestTimeoutError`s that passed with long timeouts.
- **Suspected, not confirmed:** the remaining failures are caused by a slow `/mnt/e` checkout and by Docker Desktop having been restarted before the runs (engine had been hung earlier). Not proven: no baseline run of these files on `main` was made locally.
- **Remaining mandatory validation gap:** full local `pnpm test` and `pnpm test:int` did NOT pass. Definition-of-Done local validation is therefore NOT complete. No waiver is claimed; CI passing on the same head is the evidence offered. A reviewer or owner should run the failed files on a healthy machine, or record an explicit disposition.
- Earlier invalid runs (shell working directory removed, ENOENT `uv_cwd`) are discarded and not counted.
- Coverage: UNAVAILABLE - not collected.
- Test limitations: gate evidence uses directly inserted persisted rows (no #208 decision command in the gate tests).

## 8. Known limitations and unfinished items
- **R457-01 / error semantics: RESOLVED by recorded owner decision.** Verbal approval by Dulmina (M2) and Trishan (lead), recorded by Kaveesha on https://github.com/intelli-collective/ChainOps/issues/457#issuecomment-7735640382 (author-reported, not a GitHub review): ordinary denials return `ok({ allowed: false })`; `M4_RUN_NOT_APPROVED` is not returned by C-013. Docs aligned in `Contract-Catalogue.md` (C-013, X-9) and `Error-Codes.md`; the code stays defined (used by other tests and generic examples).
- **R457-02 / closure by reevaluation: accepted for partial integration only** (same comment). `POLICY_BLOCKED` + `APPROVAL_PENDING` stays. Final representation and the closed-versus-waiting distinction stay open; C-011 ownership stays with #184. No new schema, reason or behaviour added.
- **R457-03 / D4: lead verbal authorization recorded** for #457 as an extracted provider/enabler delivered with `Refs #457` (same comment). `ChainOps-Working-Plan.md` (enablers) and `ChainOps-Demo-Tickets.md` (F-08) note this. The issue stays open: #209, F-10a and the signer re-check still need live acceptance. A formal GitHub review by the owners is still required.
- **Reason order.** The earlier stand-in suite listed `[APPROVAL_PENDING, NOT_RELEASE_BRANCH]`. The real gate uses declared order and cannot produce that pair (an entry on a non-main run is contradictory and raises `UnavailableError`). The shared suite now asserts a multi-reason non-main case (`NO_APPROVAL_ENTRY` + `NOT_RELEASE_BRANCH`).
- A non-`main` run with an approval entry raises `UnavailableError` (inherited from C-011) rather than a plain denial.
- Gate callers must pass `ctx.projectId`; without it the answer is `PLATFORM_NOT_FOUND`. M2's call sites pass the project's context.
- R457-04: a comment records the assumption that a run's project and branch are immutable between the two reads. R457-06: the pre-sign re-check (M2 submit handler, M1 signer 3.2-3) does not call the gate yet; tracked on that ticket.
- Remaining live acceptance: #209 (PR #456) wizard preflight and F-10a pre-sign check on this provider; #184 live acceptance is separate.
- Open questions for owners: D1 (x2) and D4 above.

## 9. Git
- Base branch: main
- Base commit SHA: `git merge-base origin/main HEAD` = origin/main tip at final fetch (HEAD was 0 commits behind main)
- Implementation branch: 457-real-deployment-gate
- Reviewed implementation commit SHA: `612db13b3856f75823ae4697c5328ea01f389a27` (code commits `3faf774`-series rebased; the last code-affecting change is the comment in `612db13`). A later docs-only handoff commit may follow it.
- History: pushed `4235210`, rebased and republished as `bc0ba6f`/`da1c49c`, review added at `bd29fd3`, rebased again to `612db13` after #208 and later main commits; each republish used `--force-with-lease` with an explicit expected head (owner-approved, AGENTS.md 6.6). The independent review file `docs/reviews/457/review.md` is preserved unedited (its commit SHA changed with the rebase).
- Pushed to origin: yes
- Working tree at handoff: clean except this file
- PR: https://github.com/intelli-collective/ChainOps/pull/482

## 10. Instructions for Claude's review
- Review range: `4009556...bc0ba6f`
- Focus first on: `deployment-gate.service.ts` (fail-closed paths, scope checks, the allowed vs eligibility invariant), then `gate-decision.ts` and the `[AC-457-01/02]` tests.
- Security surfaces touched: approvals and governance (permission-adjacent read path). Signer and sandbox untouched.
- Documentation consistency check needed: yes - C-013 `M4_RUN_NOT_APPROVED` vs `allowed: false`, and reason ordering.
- Commands to re-run: `pnpm --filter @chainops/api test:int -- deployment-gate`, `pnpm --filter @chainops/api test -- gate-decision`.
- Out of scope, don't review: PR #467 / #208 code, #209 wizard, M2 consumer.
