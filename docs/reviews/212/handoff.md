# Review Handoff - #212 wizard arguments, estimate and review

## 1. Phase
- Ticket: #212 / F-09 (absorbs #229) - Wizard arguments, estimate and review
- Module: M2 Deployment & Registry (TM7)
- Developer: Dulmina
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-15

## 2. Objective
After the environment step, a member enters constructor arguments, sees the gas estimate, the maximum cost and the balance after deploying, and reviews everything before deploying. Bad values and a low balance block the step.

## 3. Implemented
- API: preflight gas limit is now estimate x 1.2 (ADR-025 r8.2); above the cap gives `GAS_LIMIT_EXCEEDED`; a node error during estimation gives `ESTIMATE_FAILED` (other failures stay `RPC_UNAVAILABLE`).
- API: a bad constructor argument is named by position, name and type ("Argument 2 (cap, uint256): ...").
- API: new `GET /projects/{id}/deployments/constructor?artifactId=` (permission `deployment.request`) returns the inputs and the payable flag. OpenAPI and api-client regenerated.
- Web: Parameters step (fields, ABI box, Validate, cost cards, summary) and Review step (details, checks, cost). Field errors come from the browser first, then from the server. The stepper shows "Parameters invalid".
- Web: "Deploy now" is shown disabled; it belongs to #213.

## 4. Changed files
See `git diff --name-status <base>...<head>`. Main groups:
- `apps/api/src/modules/m2-deployment/{domain,application,http}/` - gas cap, preflight, constructor read, tests
- `apps/api/openapi.json`, `packages/api-client/src/schema.ts` - regenerated
- `apps/web/src/features/m2-deployment/wizard/` - `parameters.ts`, `parameters-step.tsx`, wizard wiring, CSS, tests
- `apps/web/package.json` - new specs in the test script
- `docs/reviews/212/` - this handoff and Figma reference images

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-025-deployment-lifecycle.md - r8.2 gas limit and maximum cost
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - r3.2-8 cap (value OPEN)
- docs/predev/04-Contracts/Error-Codes.md - `ESTIMATE_FAILED`, `GAS_LIMIT_EXCEEDED`
- Figma 6290:45319, 6290:41847, 6290:45386 (page 6290:39578); images in `docs/reviews/212/evidence/`
- Not approved / open: DEC-M2-007 (cap value) is OPEN, see section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Enter constructor arguments; bad values are refused | Met | `[AC-#212-01]` in `parameters.spec.mjs`, `parameters-dom.spec.mjs`, `constructor-args.spec.ts` |
| Estimate and maximum cost are shown | Met | `[AC-#212-02]` in `parameters-dom.spec.mjs`, `request-deployment.service.spec.ts` |
| Low balance blocks | Met | `[AC-#212-03]` in `parameters-dom.spec.mjs`; `INSUFFICIENT_BALANCE` test in `request-deployment.service.spec.ts` |
| [#212] Estimate against hardhat-node (TST-12) | Partially met | Unit and int tests use the in-memory chain. One manual `eth_estimateGas` against the compose hardhat-node returned 66,402 for a tiny contract (not in a test). |
| [#212] Above cap refused with code | Met | `[AC-#212-03]` in `request-deployment.service.spec.ts`, `gas-cap.spec.ts` |
| [#229] Match the Figma wizard frames | Not verified | UI was not opened in a browser or compared with Figma. Layout follows the frames by reading them. |
| [#229] Invalid argument shows a field error from the server | Met | `[AC-#212-04]` in `parameters-dom.spec.mjs`, `parameters.spec.mjs` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m2-deployment` | M2 unit | PASS | 39 tests |
| `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment` | M2 int | PASS | 28 tests, incl. new constructor route (200, 404, 403 denied, 403 archived) |
| `pnpm --filter @chainops/web test` | web | PASS | 92 + 228 tests |
| `pnpm --filter @chainops/web lint`, `pnpm typecheck` | web, all | PASS | |
| `pnpm --filter @chainops/api lint` | api | PASS | |
| `pnpm lint` (root) | repo | FAIL | Prettier warning in `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`, not touched by this ticket |
| `pnpm test:int` (full) | api | FAIL | 19 failures on `main` as well, flaky under load; see comment on PR #456 |
- Coverage: UNAVAILABLE - not run.
- Not run, and why: browser check against Figma (no browser run); real hardhat-node preflight test (node is not published outside Compose).
- Test limitations: preflight tests use the in-memory chain stand-in; the real RPC error mapping (`M1_RPC_ERROR` to `ESTIMATE_FAILED`) is untested against a real node.

## 8. Known limitations and unfinished items
- ASSUMPTION (DEC-M2-007): the cap is a fixed 30,000,000 in `domain/gas-cap.ts`, because C-019 cannot return the block gas limit. The local node reports 60,000,000, so 30M-60M deployments are refused. If wrong, change that one constant. Owner decision needed on adding `getLatestBlockGasLimit()` to C-019 (M1 + lead).
- Behaviour change to check: stored `gasLimit` is now estimate x 1.2 (before: the raw estimate). This follows ADR-025 r8.2 but changes the gas limit and maximum cost that the submit job will use. M2 AGENTS.md lists this as a stop-and-ask area; please confirm.
- ASSUMPTION: `M1_RPC_ERROR` means "the node answered with an error" (for example a revert), so it maps to `ESTIMATE_FAILED`. Other RPC failures stay `RPC_UNAVAILABLE`.
- ASSUMPTION: a `Reason` carries only a code and a message (contracts fixed), so the field error is found by the "Argument N (" prefix of the message.
- Figma deviation: the "Estimated cost" card (gas x expected price) is not shown. The preflight answer has only the 20% buffered gas limit and the maximum fee, so the screen shows Gas limit, Maximum cost, Balance and Balance after. Adding the base fee to `PreflightResult` is a contract change (R4).
- Figma deviation: the Review checks list shows only checks the screen can prove (run passed, artifact verified, run approved for this environment, balance, reachable). "N of N reviews recorded" and "No open high findings" are not shown.
- Value is always 0; sending value to a payable constructor is #246. "Deploy now" is disabled until #213.
- `artifacts.get` is relied on to scope the artifact to the project through `ctx` (M1 service); only the stand-in was tested.
- Open questions for owners: M1 + lead on C-019 block gas limit; M2 owner on the gasLimit change above.

## 9. Git
- Base branch: main
- Base commit SHA: 80c3456c1b47f77056338d8b7124bc09dec8c882
- Implementation branch: 212-wizard-arguments-estimate-review
- Reviewed implementation commit SHA: c865a87ef09cf61e25d8ef5f7618726ace715224
- Pushed to origin: no
- Working tree at handoff: only `docs/reviews/212/` uncommitted
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `80c3456c1b47f77056338d8b7124bc09dec8c882...c865a87ef09cf61e25d8ef5f7618726ace715224`
- Focus first on: `request-deployment.service.ts` (gas limit, cap, error mapping); `wizard-query.service.ts` `getConstructorInputs`; `parameters.ts` `parseArgument`.
- Security surfaces touched (A-K): none of the signer or sandbox surfaces. Route permission and archived-project checks are in the new route (`@Requires("deployment.request")`).
- Documentation consistency check needed: yes - ADR-025 r8.2 against the stored `gasLimit`.
- Commands to re-run: the M2 unit and int commands and the web test above.
- Out of scope, don't review: `.github/modernize`, the 19 `main` integration failures.

## Fix round 1
- Previous reviewed SHA: c865a87ef09cf61e25d8ef5f7618726ace715224. New reviewed SHA: aa41ea3c89e7099ec5286bad3f54832ddc128c59 (base unchanged: 80c3456c1b47f77056338d8b7124bc09dec8c882; no rebase).
- Delta to review: `git diff c865a87e..aa41ea3c -- apps/` (docs commits b4865764 and e8f318cf are not code).
- Current git state: branch pushed, PR https://github.com/intelli-collective/ChainOps/pull/489 (draft). This replaces the "Pushed: no" lines in section 9 (R212-05). Artifact project scoping is done by M1 through `ctx.projectId` (`artifact-read.service.ts:92-97`), so the limitation in section 8 is closed.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R212-01 (part) | Added a hardhat-node estimate test (empty contract estimate above 21,000 and under the cap; reverting contract rejects). It is skipped without `CHAINOPS_LOCAL_RPC_URL`, and the node is not reachable from the host here, so it was NOT RUN. Its two assumptions were checked by hand on the compose node: empty contract 55,354 gas, reverting init code "Transaction reverted without a reason string". | `application/estimate.hardhat.int.spec.ts` | skipped locally (2 skipped) |
| R212-01 (part) | Figma comparison: NOT DONE. Needs a browser run of the three steps. | none | open |
| R212-02 | The four RPC reads use `Promise.allSettled`. Only a node error (`M1_RPC_ERROR`) on the estimate, with the other reads fine, is `ESTIMATE_FAILED`; any other failure is `RPC_UNAVAILABLE`. | `request-deployment.service.ts` | `[AC-#212-03]` balance-read test in `request-deployment.service.spec.ts` |
| R212-03 | HTTP tests on `POST .../preflight`: estimate 25,000,001 gives 409 with `GAS_LIMIT_EXCEEDED`; a bad argument gives `CONSTRUCTOR_ARGS_INVALID` with "Argument 1 (arbiter, address): ...". | `deployments-request.controller.int.spec.ts` | 8 tests pass |
| R212-04 | Fixtures use 409. | `parameters-dom.spec.mjs` | web tests pass |
| R212-06 | Removed `leaveParameters`. | `deploy-wizard.tsx` | web tests, lint |

- Commands re-run: M2 unit (40 PASS), M2 integration (30 PASS, 2 skipped), web tests (92 + 228 PASS), api and web lint PASS, web and api typecheck PASS.
- Not fixed: the Figma match (R212-01) and a live run of the hardhat-node test.

## Manual test and fix round 2 (2026-12-16)
- New reviewed SHA: a9821dfe42ebe5f6c74a88d857de133edf874a61. Delta: `git diff aa41ea3c..a9821dfe -- apps/`.
- A first tester was blocked at Test A: the demo seed wrote no policy evaluation or approval for run #128. `test/support/m4/demo-governance.ts` adds both (ASSUMPTION: M4 owner to confirm the direct writes).
- Manual browser run by the author: reported as all passing. No screenshots or per-test notes were saved. This is not the non-author run that DoD A19 needs.
- TST-12 (R212-01, part): `estimate.hardhat.int.spec.ts` run against a throwaway `chainops-hardhat-node` container with `CHAINOPS_LOCAL_RPC_URL`: 2 passed.
- Seed checks: `test/demo-seed` and `test/demo-runs` integration 41 passed, `test/demo-seed` unit 41 passed.
- Still open: screenshot evidence for the Figma comparison (R212-01) and the non-author run.
