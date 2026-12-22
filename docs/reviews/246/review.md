# Claude Review - #246 Add the value field for payable constructors

## 1. Phase and reviewed revision
- Handoff: docs/reviews/246/handoff.md
- Module / developer / tool: M2 / Dulmina / Claude Code (Sonnet 5.5)
- Review range: ec6935d665b6f89fd3b3085d61480df977875746...13533d2ec9c5cbba076e3995fc65a75c10a68a18 (branch 246-value-for-payable-constructor, PR https://github.com/intelli-collective/ChainOps/pull/504)
- Revision check: handoff matches the code. Base equals `git merge-base origin/main <sha>`; the six changed files match section 4; the only commit after the reviewed SHA is the handoff doc; no AI co-author trailers; commit is Conventional with `Refs #246`.
- Reviewer: Claude (Sonnet 5.5), 2026-12-22. Same tool family as the author, so this is not an independent-model review.
- Skills applied: code-review. Security review not needed (handoff lists no surface; value limits stay on the server).

## 2. Overall decision
**PASS WITH WARNINGS** - the code meets every criterion that can be checked from code and tests; the on-chain balance check has not been run by anyone yet.
Blocking items: none. Before the ticket is called done: the non-author run in W1 (DoD A19).

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R246-01 | Medium | apps/web/src/features/m2-deployment/wizard/parameters-dom.spec.mjs | No test checks that "Deploy now" sends the same `valueWei` as the estimate. It holds today because `deployNow` sends `preflight.variables` (deploy-wizard.tsx, `deploy.mutate({ input: preflight.variables ... })`), but a later change could break it unseen. `[AC-#246-03]` only checks the preflight body. | In the Review step test, click Deploy now and assert the POST `/deployments` body has `valueWei: "500000000000000000"`. | CONFIRMED | Open |
| R246-02 | Low | apps/web/src/features/m2-deployment/wizard/parameters.ts (`parseValueText`) | `.5` and `5.` are refused with the generic message. Safe, only slightly strict. | Accept or leave; note it in the field hint if kept. | CONFIRMED | Open |
| R246-03 | Low | PR #504 | CI for the rebased commit 13533d2e was still running at review time (9 pass, 5 pending). | Re-check `gh pr checks 504` before merge. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Value field only for payable constructors | Met | Met | `{info.payable && ...}` in parameters-step.tsx; `[AC-#246-02]` |
| Value sent in estimate and request as whole wei (R10) | Met | Met | `parseValueText` uses BigInt; I ran 9 inputs: `0.5` gives 500000000000000000, 19 decimals refused, `1e3` refused; request reuses `preflight.variables` (see R246-01 for the missing test) |
| Bad value refused on screen, no estimate sent | Met | Met | `[AC-#246-04]`; `validateParameters` returns early when `!parsedValue.ok` |
| [#246] Non-payable constructor with value is refused | Met (existing code) | Met | Web sends 0 for non-payable (`payable ? parseValueText : "0"`); API refuses with `VALUE_NOT_ALLOWED` (constructor-args.ts, `[AC-T-M2-004]`) |
| Deploy a payable contract with a value; balance shows it on chain | Not verified | Not verified | The submit handler passes `row.valueWei` (submit-deployment.handler.ts:96), but nobody has seen it on chain. Needs the stack running on Local Hardhat (W1). |
Not counted as requirements: Figma 6290:45319 (not checked; label and placement are the author's ASSUMPTION).

## 7. Security observations
No security surface touched: web-only change, no permission, signer, key or API change. The server remains the authority on value (schema `^\d+$`, non-payable refusal in the domain).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `node --test .../parameters.spec.mjs` | PASS (11) | not re-run here; author's run seen, same code ran in my session earlier |
| `node --import ./src/components/register-test-modules.mjs --test .../parameters-dom.spec.mjs .../wizard-dom.spec.mjs` | PASS (18) | not re-run here |
| `pnpm typecheck` | PASS | not re-run on this commit by me; CI typecheck passed on the pre-rebase commit |
| Probe of `parseValueText` / `valueLabel` at the reviewed SHA | n/a | PASS (9 inputs, exact) |
- Quality: good unit cover of parsing (exact wei, bounds) and DOM cover of the three screen cases. No `.skip` or `.only`; no secrets.
- Missing tests: R246-01.

## 9. Unverified items
- W1: on-chain balance after a payable deployment (non-author run of the ticket's first "How to test" step on Local Hardhat; DoD A19).
- CI result for 13533d2e (R246-03).
- Test counts above come from the handoff and my earlier runs; I did not re-run the full suites in this review.
