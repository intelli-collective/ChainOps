# Review Handoff - #246 Add the value field for payable constructors

## 1. Phase
- Ticket: #246 / P-42 (TM15, T-M2-019) - send value to a payable constructor
- Module: M2 Deployment & Registry
- Developer: Dulmina (Dulmina03)
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-22

## 2. Objective
The Deploy Wizard shows a value field only for payable constructors. The value goes to the estimate and the deployment request as whole wei, and shows on the cost panel and Review.

## 3. Implemented
- `parseValueText`: coin units (for example `0.5`) to exact whole wei, with BigInt, at most 18 decimals, 2^256-1 cap. Empty means `0`.
- `valueLabel`: wei string to `<amount> <symbol>` for display.
- Value field on the Parameters step, only when the constructor is payable. A non-payable constructor always sends `valueWei: "0"`, whatever was typed before.
- `valueWei` is sent in the preflight and in the deployment request (it was hard-coded `"0"`).
- Value shown on the cost panel and on Review.
- A bad value shows a field error and sends no estimate. The value is cleared when the artifact or run changes.

## 4. Changed files
```
M apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx
M apps/web/src/features/m2-deployment/wizard/parameters-dom.spec.mjs
M apps/web/src/features/m2-deployment/wizard/parameters-step.tsx
M apps/web/src/features/m2-deployment/wizard/parameters.spec.mjs
M apps/web/src/features/m2-deployment/wizard/parameters.ts
M apps/web/src/features/m2-deployment/wizard/wizard-api.ts
```
No API, contract, table or migration change.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - rule 3 (value within the signer's rules)
- docs/predev/01-Decisions/ADR/ADR-025-deployment-lifecycle.md - deployment request
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-42
- Rule R10 in AGENTS.md: wei is a decimal string in JSON, bigint in code
- Not approved / open: Figma frame 6290:45319 was not checked (see section 8).

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Value field only for payable constructors | Met | `[AC-#246-02]` in parameters-dom.spec.mjs (non-payable: no field, sends `valueWei` 0) |
| Value is sent in estimate and request as whole wei | Met | `[AC-#246-03]` in parameters-dom.spec.mjs; `[AC-#246-01]` in parameters.spec.mjs (exact wei) |
| Bad value is refused on screen | Met | `[AC-#246-04]` in parameters-dom.spec.mjs |
| [#246] Non-payable constructor with value is refused by the API | Met (existing code) | `[AC-T-M2-004]` in apps/api/src/modules/m2-deployment/domain/constructor-args.spec.ts (`VALUE_NOT_ALLOWED`); not changed here |
| Deploy a payable contract with a value; balance shows it on chain | Not verified | No run against Local Hardhat |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test src/features/m2-deployment/wizard/parameters.spec.mjs` (in apps/web) | value parsing | PASS | 11 tests |
| `node --import ./src/components/register-test-modules.mjs --test .../parameters-dom.spec.mjs .../wizard-dom.spec.mjs` (in apps/web) | wizard screens | PASS | 18 tests |
| `pnpm typecheck` | all packages | PASS | after rebase onto main ec6935d6 |
| `pnpm --filter @chainops/web test` | web | PASS | 0 failures |
| `pnpm --filter @chainops/api test` | api | PASS | 1068 tests |
| `pnpm exec eslint src/features/m2-deployment` (in apps/web) | lint | PASS | |
- CI on the PR before the rebase: all 14 checks PASS (run 50859401693); the rebased commit will run again.
- Coverage: UNAVAILABLE - the runners print none.
- Not run, and why: on-chain balance check on Local Hardhat (needs the running stack); `pnpm test:int`, `pnpm test:e2e` locally (CI ran them before the rebase).
- Test limitations: DOM tests use a static render with a stubbed API.
- Root `lint:root` fails on a Prettier warning in `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`, not touched here.

## 8. Known limitations and unfinished items
- ASSUMPTION: field label, hint and placement are my own. If Figma 6290:45319 differs, only labels and layout change.
- ASSUMPTION: the field takes coin units (`0.5`), not wei. If the owner wants raw wei, only `parseValueText` and the label change.
- The server stays the authority on value. The web check is for early feedback only.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: ec6935d665b6f89fd3b3085d61480df977875746
- Implementation branch: 246-value-for-payable-constructor
- Reviewed implementation commit SHA: 13533d2ec9c5cbba076e3995fc65a75c10a68a18 (rebased from a6201669d02a2e77b2025e50a8aa6adf473e637c; base was 56 commits behind, no conflicts)
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/504

## 10. Instructions for Claude's review
- Review range: `ec6935d665b6f89fd3b3085d61480df977875746...13533d2ec9c5cbba076e3995fc65a75c10a68a18`
- Focus first on: `parseValueText` (exact decimals, bounds), that a non-payable constructor can never send value, and that the value in the request equals the value that was estimated.
- Security surfaces touched (A-K): none (no permission, signer, sandbox or key change; value limits stay on the server).
- Documentation consistency check needed: no.
- Commands to re-run: the two `node --test` commands in section 7, and `pnpm typecheck`.
- Out of scope, don't review: apps/api, packages/contracts, the `.github/modernize` Prettier warning.

## Fix round 1
- New reviewed commit SHA: b6234c9fde5abe2679a8aef9e449884e2fb84265. Previous reviewed SHA: 13533d2ec9c5cbba076e3995fc65a75c10a68a18. Base unchanged: ec6935d665b6f89fd3b3085d61480df977875746.
| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R246-01 | Test: Deploy now sends the same `valueWei` as the estimate (500000000000000000) | apps/web/src/features/m2-deployment/wizard/parameters-dom.spec.mjs | `[AC-#246-03] Deploy now sends the same value that was estimated` PASS |
- Commands re-run: `node --import ./src/components/register-test-modules.mjs --test src/features/m2-deployment/wizard/parameters-dom.spec.mjs` (apps/web): PASS, 14 tests; `pnpm exec eslint` on the spec: PASS.
- Not fixed: R246-02 (Low, `.5` refused; left as is, safe). R246-03 (CI) is checked below. W1 (on-chain run) needs a non-author.
