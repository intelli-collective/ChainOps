# Claude Review - #212 wizard arguments, estimate and review

## 1. Phase and reviewed revision
- Handoff: docs/reviews/212/handoff.md
- Module / developer / tool: M2 / Dulmina / Claude Code (Sonnet 5.5)
- Review range: 80c3456c1b47f77056338d8b7124bc09dec8c882...c865a87ef09cf61e25d8ef5f7618726ace715224 (branch 212-wizard-arguments-estimate-review, PR https://github.com/intelli-collective/ChainOps/pull/489)
- Revision check: handoff matches the code. Merge base equals the stated base; the 23 changed files match; the only change after the reviewed SHA is the handoff and its Figma images; no AI trailers; no `.skip`/`.only`.
- Reviewer: Claude (Sonnet 5.5), 2026-12-15. Same model and tool as the author, so this is not an independent model review.
- Skills applied: code-review, documentation-consistency (ADR-025 r8.2, Error-Codes). Security review: no signer, wallet or sandbox surface touched.

## 2. Overall decision
**FAIL** - two required acceptance criteria are not verified (Figma match, hardhat-node estimate). The code and tests are otherwise sound and CI is green.
Blocking items: R212-01

## 3. Critical findings
None

## 4. High findings
### R212-01 Figma match and hardhat-node estimate are not verified
- File: docs/reviews/212/handoff.md section 6; `apps/web/src/features/m2-deployment/wizard/parameters-step.tsx`
- Evidence: the handoff itself marks "[#229] Match the Figma wizard frames" Not verified (the screens were never rendered), and "[#212] Estimate against hardhat-node (TST-12)" Partially met (in-memory chain only; one manual `eth_estimateGas`). `docs/reviews/212/evidence/` holds only the Figma reference images, no screenshot of the built screens. No browser run was done in this review either.
- Impact: two required criteria cannot be called Met, so the phase cannot pass (review rules: an unverified required AC is a FAIL). Layout, spacing and the two deviations from Figma (no "Estimated cost" card; shorter check list) are unchecked.
- Recommended fix: (1) run the three steps in the browser on Local Hardhat, attach screenshots to `docs/reviews/212/evidence/`, and record the deviations for the design owner; (2) add a test that runs a real estimate on hardhat-node (gated like `rpc-client-factory.int.spec.ts` on `CHAINOPS_LOCAL_RPC_URL`), or get the M2 owner to accept this as follow-up in writing.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R212-02 | Medium | apps/api/src/modules/m2-deployment/application/request-deployment.service.ts:288-306 | `getChainId`, `estimateGas`, `getFeeData` and `getBalance` run in one `Promise.all`. Any of them failing with `M1_RPC_ERROR` (the code `mapRpcError` gives every node error that is not a timeout or HTTP failure) is reported as `ESTIMATE_FAILED` ("would fail"). A fee or balance read error is then shown as a failing contract. | Catch the estimate on its own (`estimateGas(...).catch(...)` tagged) or run the other reads first, and map only the estimate error to `ESTIMATE_FAILED`. Add a test where `getBalance` fails with `M1_RPC_ERROR`. | CONFIRMED by tracing `rpc-client-factory.ts:61-76` | Open |
| R212-03 | Medium | apps/api/src/modules/m2-deployment/http/deployments-request.controller.int.spec.ts | The new refusals (`GAS_LIMIT_EXCEEDED`, `ESTIMATE_FAILED`, `Argument N (...)` message) are tested only at service level. No HTTP test of `POST .../preflight` shows they reach the response as `denialReasons`, which the web relies on. (The existing int spec does this for other reasons, lines 286 and 355, so the mechanism is proven for `POST /deployments`.) | Add one int test on `POST .../preflight` with an estimate above the cap and a bad argument; assert status and `denialReasons`. | CONFIRMED (grep) | Open |
| R212-04 | Low | apps/web/src/features/m2-deployment/wizard/parameters-dom.spec.mjs:198,223 | Fixtures use status 422; the API answers `ineligible` with 409 (`problem-details.ts:62`). The screen does not read the status, so the tests still prove the behaviour. | Use 409. | CONFIRMED | Open |
| R212-05 | Low | docs/reviews/212/handoff.md:76-77 | "Pushed: no" and "Working tree: docs uncommitted" are out of date (branch pushed, PR #489 open). Limitation "artifacts.get scoping only tested with the stand-in" can be closed: `artifact-read.service.ts:92-97` scopes by `ctx.projectId` and returns not found when it is unset. | Update in the fix round. | CONFIRMED | Open |
| R212-06 | Low | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:140 | `leaveParameters` only calls `setStep`; it adds nothing. | Call `setStep` directly. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Enter constructor arguments; bad values are refused | Met | Met | `parameters.spec.mjs`, `parameters-dom.spec.mjs` `[AC-#212-01]`, `constructor-args.spec.ts`; re-run PASS |
| Estimate and maximum cost are shown | Met | Met | `[AC-#212-02]` DOM and service tests; re-run PASS |
| Low balance blocks | Met | Met | `[AC-#212-03]` DOM test; `INSUFFICIENT_BALANCE` service test |
| [#212] Estimate against hardhat-node (TST-12) | Partially met | Not verified | R212-01 |
| [#212] Above cap refused with code | Met | Met | `gas-cap.spec.ts`, `request-deployment.service.spec.ts` (boundary 25,000,000 passes, 25,000,001 refused). Service level only, see R212-03 |
| [#229] Match the Figma wizard frames | Not verified | Not verified | R212-01 |
| [#229] Invalid argument shows field error from server | Met | Met | `[AC-#212-04]` DOM test; server message format tested in `constructor-args.spec.ts` |
Not counted as requirements: DEC-M2-007 (cap value, OPEN); the 30,000,000 constant is an author ASSUMPTION.

Consistency notes (no finding): `gasLimit = estimate x 1.2` matches ADR-025 r8.2 and Error-Codes. No submit handler exists in this tree (`m2-deployment/jobs/` is empty), so the stored gas limit has no signing effect yet; the M2 owner should still confirm the change before #213. No change to `packages/contracts`, shared tables, enums or error codes (R4 respected). The cap being 30M while the node reports 60M is declared in the code comment and handoff.

## 7. Security observations
No signer, wallet, sandbox or approval surface touched. The new route `GET .../deployments/constructor` has `@Requires("deployment.request")`, validates `artifactId` with a strict Zod schema, and is scoped to the project by M1 (`ctx.projectId`); permission-denied, archived-project and unknown-artifact cases are tested. ABI text (names, types) is rendered as React text, not HTML. No secrets, RPC URLs or network calls inside transactions were added.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest --project unit src/modules/m2-deployment` | PASS 39 | PASS 39 |
| `vitest --project integration src/modules/m2-deployment` | PASS 28 | PASS 28 |
| `pnpm --filter @chainops/web test` | PASS 92 + 228 | PASS 92 + 228 |
| web and api `lint` | PASS | PASS |
| root `pnpm lint`, full `pnpm test:int` | FAIL (local) | not re-run; CI on PR #489 shows `lint`, `test-integration`, `test-unit`, `typecheck`, `build`, `e2e`, `openapi-drift`, `commit-hygiene`, `commitlint`, `pr-title`, `pr-body`, `contract-names` all pass |
- Quality: tests cover boundaries (cap equal and one above), the 1.2 rounding, per-argument errors, server field errors, low balance, stale refusal cleared on edit, back navigation keeping values. Good.
- Missing tests: R212-02 (non-estimate RPC error), R212-03 (HTTP preflight), real hardhat-node estimate.
- Note: the handoff says the root lint and full integration failures are local. CI passes both, which supports that.

## 9. Unverified items
- Visual match to Figma frames `6290:45319`, `6290:41847`, `6290:45386` (needs a browser run).
- Real hardhat-node estimate through the real `RpcClientFactoryImpl` (needs `CHAINOPS_LOCAL_RPC_URL`).
- The non-author run of the ticket's test steps (DoD A19).
