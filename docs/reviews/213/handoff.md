# Review Handoff - #213 Deploy now on Local Hardhat (PR 1 of 2)

## 1. Phase
- Ticket: #213 / F-10a - Deploy now on Local Hardhat
- Module: M1 Pipeline & Execution, M2 Deployment & Registry
- Developer: Trishan Fernando
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-16

## 2. Objective
Store the real deployer wallet ID on a deployment attempt and add the M1 signer with its pre-signing checks. The submit job and screens are PR 2.

## 3. Implemented
- `walletId` on `EnvironmentDescriptor` (C-018), used by the deployment request
- Signer in `signer-internal/` with ADR-017 rule 3.2 checks and standalone audits (C-020)
- `organizationId` and `projectId` on `SignerCallContext`; `getJournaledNonce` on C-022
- Built-in Hardhat key refused outside chain 31337

## 4. Changed files
`git diff --name-status 72986b3b...608fbfd0` (20 files): `apps/api/src/modules/m1-pipeline/{public,signer-internal}/`,
`apps/api/src/modules/m2-deployment/{application,http,public}/`, `apps/api/test/support/`,
`docs/predev/04-Contracts/{Contract-Catalogue.md,contracts.d.ts}`, `packages/contracts/src/{m1,m2}/`.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - rules 1-4
- docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md - rule 1.4
- docs/predev/04-Contracts/Contract-Catalogue.md - C-018, C-020, C-022
- Contract additions approved by the lead on 2026-12-16; C-022 gained an `environmentId` argument beyond the wording approved.
- Not approved / open: deriving account #0 from Hardhat's public test phrase; DEC-M2-007 gas cap

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| One test per refusal reason (#239) | Partially met | `signer.service.spec.ts`; no case for every code (e.g. attempt missing is covered as "not awaiting"; APPROVAL_NOT_VALID from a failed gate read is untested) |
| Key material not retained (#239) | Partially met | decrypted buffer zeroed; a string copy remains until garbage collection; not asserted by a test |
| Contract suite passes (#239) | Met | `signer.int.spec.ts`, `signer.service.spec.ts` |
| Delivered twice, one broadcast (#213) | Not met | PR 2 |
| Crash after storing raw tx (#213) | Not met | PR 2 |
| Refusal does not block the wallet key (#213) | Not met | PR 2 |
| API app cannot resolve SIGNER (ADR-017) | Not verified | module is not registered anywhere yet |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck`, `pnpm lint` | repo | PASS | |
| `pnpm --filter @chainops/api build` | API | PASS | |
| `vitest run --project unit` (apps/api) | API | PASS | 771 |
| `pnpm --filter @chainops/contracts test` | contracts | PASS | 630 |
| `vitest run --project integration` (apps/api) | API | FAIL | 852 passed, 2 failed (`[DB-37]` 5 s timeouts), 3 skipped |
| `vitest run --project integration database.int` | API | PASS | the failing file, run alone |
| `pnpm test` (root, before the last two commits) | repo | FAIL | web `[#91]` token drift test (folder name has spaces) |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: E2E and manual test (no screen change; developer skipped the manual check); comparison with `main` for the timeouts
- Test limitations: signer tested over in-memory dependencies, not the real database or M4 gate

## 8. Known limitations and unfinished items
- Signer is not wired into the worker; `@chainops/m1/signer-internal` alias not added (PR 2)
- Signer does not tie `runId`/`artifactId` to the attempt row
- Open questions for owners: what re-runs the submit job after a crash (ADR-025 r4.3); M2 confirmation of C-018 and C-022

## 9. Git
- Base branch: main
- Base commit SHA: 72986b3b4fb03e149ac4fb59ba51b6a79c1998a9
- Implementation branch: 213-deploy-now-local-hardhat
- Reviewed implementation commit SHA: 608fbfd0ad56b675cbb3f7956ee4e9df9f77def8
- Pushed to origin: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port), `docs/reviews/213/plan.md`
- PR: https://github.com/intelli-collective/ChainOps/pull/490

## 10. Instructions for Claude's review
- Review range: `72986b3b...608fbfd0`
- Focus first on: `signer.service.ts`, the built-in key path, gate reason mapping
- Security surfaces touched (A-K from the security invariants): signer, deployer keys (letters not checked)
- Documentation consistency check needed: yes, C-022 and C-018 catalogue entries
- Commands to re-run: unit, contracts, integration
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1 - 2026-12-16
- Reviewed implementation commit SHA: cd16c352224715e599da713cb3e3b159dd5744b8 (base unchanged)
- Changed: `signer.service.ts`, `signer.service.spec.ts`, `environment-read.facade.spec.ts`
- R213-01: `walletId` asserted in the facade spec, wallet present and absent
- R213-02: failed gate read covered; the real-gate and Sepolia cases move to PR 2
- R213-07: only an archived project is `PROJECT_ARCHIVED`; other lifecycle failures are `ENVIRONMENT_NOT_FOUND`
- Lead (Trishan) approved on 2026-12-16: the C-022 `environmentId` argument, and delivering #213 in two PRs
- Still open: M2 confirmation of C-018 and C-022

| Command | Result | Notes |
|---|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS | |
| `vitest run --project unit` (apps/api) | PASS | 774 |
| `vitest run --project integration` (apps/api) | FAIL | 851 passed, 3 failed (5 s timeouts in `database.int.spec.ts`), 3 skipped |

---

# Review Handoff - #213 Deploy now on Local Hardhat (PR 2 of 2)

## 1. Phase
- Ticket: #213 / F-10a - Deploy now on Local Hardhat
- Module: M2 Deployment & Registry, with platform (queue), M1 (signer tests) and composition-root changes
- Developer: Trishan Fernando
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-16

## 2. Objective
Send a requested deployment exactly once: the submit job, its crash recovery and the "Deploy now" button.

## 3. Implemented
- `m2.submit-deployment` handler: re-check, journal nonce, sign, store signed bytes, broadcast, mark Submitted
- Dead-letter recovery: `onDeadLetter` and `deleteJob` on `QueueService` (C-006), submit heartbeat 30 s (D1)
- Producer queues the job as system `m2.deployment-submitter` on behalf of the requester (D2)
- Signer wired into the worker only, through `SubmitDeploymentModule` (D3)
- A concurrent wallet conflict returns `WALLET_BUSY` instead of 503
- "Deploy now" enabled, one Idempotency-Key per review, refusal shown on Review, opens the attempt page
- R213-02: real M4 gate and Sepolia signer cases

## 4. Changed files
`git diff --name-status 5993ae98...90c70571` (31 files): `apps/api/src/platform/{queue,db}/`,
`apps/api/src/modules/m2-deployment/{application,http,infra,jobs}/` and `deployment.jobs.module.ts`,
`apps/api/src/modules/m1-pipeline/{jobs,signer-internal}/` (tests only), `apps/api/src/worker-*`,
`apps/api/openapi.json`, `packages/{contracts,api-client}/src/`,
`apps/web/src/features/m2-deployment/wizard/`,
`docs/predev/04-Contracts/{contracts.d.ts,Contract-Catalogue.md,Jobs-and-Events.md}`, `docs/reviews/213/plan.md`.

## 5. Approved references
- docs/reviews/213/plan.md - PR 2 section, D1-D3 approved by the lead 2026-12-16
- ADR-017 r1, r3, r4; ADR-020 r6.2; ADR-025 r3, r4; ADR-008 (key_strict_fifo)
- docs/predev/04-Contracts/Contract-Catalogue.md - C-006, C-021
- Requirements: BR-007, BR-009, BR-019, BR-020, BR-022, BR-023
- Figma 6290:41983 (existing detail page covers the pending state)
- Not approved / open: ASSUMPTION that the other layout in Figma 6290:44862 is out of scope

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Delivered twice, one broadcast | Met | `[TST-08]` in `submit-deployment.handler.int.spec.ts` |
| Crash after storing raw tx re-sends the same tx | Met | `[AC-#213]` in `submit-deployment.hardhat.int.spec.ts` (skipped without `CHAINOPS_LOCAL_RPC_URL`); two recovery cases in the handler spec |
| Refusal does not block the wallet key | Met | refusals complete the job; `[D1]` recovery case in the handler spec |
| One test per refusal reason (#239) | Met | 16 signer codes (PR 1 review); handler refusal cases |
| Key material not retained (#239) | Partially met | unchanged from PR 1 |
| Contract suite passes (#239) | Met | `signer.int.spec.ts`, `signer.service.spec.ts`, `signer.gate.int.spec.ts` |
| API app cannot resolve SIGNER (ADR-017 r1.1) | Met | `worker-wiring.int.spec.ts` |
| Test step: Deploy gives Pending with a hash | Not verified | needs a non-author on Compose (DoD A19) |
| Test step: double click sends one transaction | Not verified | manual step pending; DOM test in `parameters-dom.spec.mjs` |
| Test step: rejected run sends nothing | Not verified | manual step pending; `[BR-007]` case |
| Test step: signer part built with M1 | Met | PR #490 |

## 7. Verification
At `90c70571`.

| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck` | repo | PASS | |
| `vitest run --project unit` (apps/api) | API | PASS | 774 |
| `CHAINOPS_LOCAL_RPC_URL=<local node> vitest run --project integration` (apps/api) | API | FAIL | 875 passed, 2 failed (`[DB-37]` 5 s timeouts in `database.int.spec.ts`) |
| `vitest run --project integration database.int` | API | PASS | 18; the failing file, run alone |
| `pnpm --filter @chainops/contracts test` | contracts | PASS | 632 |
| `pnpm --filter @chainops/api-client test` | client | PASS | 2 |
| web `node --test` (first half of the test script) | web | FAIL | 101 passed, 1 failed: `[#91]` token drift; `apps/web/src/styles` is unchanged and the test uses `URL.pathname`, which breaks on a folder name with spaces |
| web DOM tests (second half of the test script) | web | PASS | 247 |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: E2E; the manual test steps (non-author); `[#91]` on a path without spaces
- Test limitations: Local Hardhat only; web tests stub the API; `[DB-37]` and other 5 s timeouts move between runs under load

## 8. Known limitations and unfinished items
- No handler for `m2.confirm-deployment` yet (#228), so attempts stay Pending
- No reconciliation yet: an Unknown attempt keeps its wallet busy; recovery does not queue `m2.reconcile-deployment` (still listed as producer in Jobs-and-Events)
- A running stack gets the new queue options only after the migrate step runs again; it was not restarted
- About 1,780 changed lines, over the ~600 target
- M2 has no `apps/api` `AGENTS.md`
- Open questions for owners: M2 (Dulmina) to confirm C-021 actor and dead-letter changes, and C-018 / C-022 (R213-06); R213-03, R213-04, R213-05 unchanged

## 9. Git
- Base branch: main
- Base commit SHA: 5993ae98634f3dff824146619e97f5d9ea2c219f
- Implementation branch: 213-submit-deployment-job
- Reviewed implementation commit SHA: 90c7057160302b012da726ba912ea9268749288f
- Pushed to origin: no
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `5993ae98...90c70571`
- Focus first on: `submit-deployment.handler.ts`, `presign-recheck.service.ts`, the `updateQueuedInTx` compare-and-set, dead-letter recovery in `queue.service.ts`
- Security surfaces touched (A-K from the security invariants): signer, transaction submission and recovery, permissions in a job (letters not checked)
- Documentation consistency check needed: yes, C-006, C-021, Jobs-and-Events rows for submit and reconcile
- Commands to re-run: unit, contracts, integration (with a local Hardhat node), web DOM tests
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1 (PR 2) - 2026-12-16
- Previous reviewed SHA: `90c7057160302b012da726ba912ea9268749288f`; new reviewed SHA: `633dd7cb4d5a7c0e696baa214eabc9a70b27ed60` (base unchanged)
- Written by Claude in the same session as the PR 2 review, so a re-review by that session is not independent.

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R213-11 | The submit job publishes `deployment.failed` in the Failed transaction, one event ID per attempt | `jobs/submit-deployment.handler.ts`, `domain/deployment-failed-event-id.ts` | `[AC-#213] a Failed attempt notifies the deployer once` (failed before the fix) |
| R213-14 | Comment now names the checks that are not repeated | `application/presign-recheck.service.ts` | none needed |

- ASSUMPTION: the notification links to the inbox (`links.notifications()`), as M1 and M4 do; a job has no organization slug.
- ASSUMPTION: an empty contract name is sent as "Contract", so the Failed status is never rolled back.
- Tests: `pnpm lint`, `pnpm typecheck` PASS; API unit PASS (774, run before a one-word import fix in the handler spec); integration with a local Hardhat node 875 passed, 3 failed (5 s timeouts in `database.int.spec.ts`), which pass when run alone (23); web and contracts not re-run (unchanged).
- Not fixed: R213-08 (non-author test run), R213-09 (M2 approval), R213-10, R213-12, R213-13, R213-15 (owner decisions or later work).
