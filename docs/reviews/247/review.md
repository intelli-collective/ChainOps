# Claude Review - #247 feat(m2): wallet funding helpers

## 1. Phase and reviewed revision
- Handoff: UNAVAILABLE - the builder stopped before writing one; reviewed as a plain diff against the ticket
- Module / developer / tool: M2 / Dulmina / Antigravity
- Review range: 72986b3b4fb03e149ac4fb59ba51b6a79c1998a9...695ddd16306069fdd453ce9994cda947a8fca603 (branch 247-wallet-funding-helpers, PR none)
- Revision check: the branch first started from the unrebased #212 commits, see R247-01
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-16
- Skills applied: code-review
- Claude also wrote the fixes, so they have had no independent review. Line numbers are in the fixed code.

## 2. Overall decision
**FAIL** - the findings are fixed, but "Match Figma" and the two test steps have not been checked in a running app.
Blocking items: the human run in section 9.

## 3. Critical findings
None

## 4. High findings
### R247-01 Branch carried the old #212 commits
- File: branch history
- Evidence: 12 commits ahead of main, 10 of them #212 commits already merged under other IDs
- Impact: a PR would have repeated #212
- Recommended fix: rebase the #247 commits onto main
- Status: CONFIRMED - Fixed

### R247-02 Refresh on Review dropped to the Environment step
- File: apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:128
- Evidence: a new test failed while the answer came from the running mutation
- Impact: the user lost the Review screen, and stayed off it if the estimate was refused
- Recommended fix: keep the last answer; go to Parameters on a refusal
- Status: CONFIRMED - Fixed

### R247-03 The old-estimate test never passed
- File: apps/web/src/features/m2-deployment/wizard/parameters-dom.spec.mjs:280
- Evidence: it timed out; its own waiting used the faked timers
- Impact: the web test run hung
- Recommended fix: wait without real timers
- Status: CONFIRMED - Fixed

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R247-04 | Medium | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:460 | A failed Refresh replaced the table and showed the error twice | Keep the last data | CONFIRMED | Fixed |
| R247-05 | Medium | apps/web/src/features/m2-deployment/wizard/parameters-step.tsx:54 | A refused estimate had no Refresh | Show the button | CONFIRMED | Fixed |
| R247-06 | Medium | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:128 | Edits during a Refresh could re-run old values | Version the inputs | CONFIRMED | Fixed, no test |
| R247-07 | Low | apps/web/src/features/m2-deployment/wizard/deploy-wizard.tsx:707 | Refresh and copy errors stayed after the selection changed | Clear them | CONFIRMED | Fixed, no test |
| R247-08 | Low | apps/web/src/features/m2-deployment/wizard/parameters-step.tsx:66 | A refresh error there ignores Retry-After | Pass it through | CONFIRMED | Open, owner Dulmina |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Copy the address: a message confirms it | no handoff | Not verified | DOM test passes; no run in the app |
| Old estimate: the page asks to refresh | no handoff | Not verified | DOM test passes; no run in the app |
| [#247] Match Figma | no handoff | Not verified | No browser comparison |

Not counted as requirements: the 60 s limit (LATER-M2-005) and the fixed Google Cloud faucet URL (LATER-M2-006), both ASSUMPTION.

## 7. Security observations
No security surface touched: web wizard only. The faucet link has rel="noopener noreferrer".

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| pnpm --filter @chainops/web lint | none | PASS |
| pnpm typecheck | none | PASS |
| pnpm --filter @chainops/web test | none | PASS (102 + 250, 0 failed) |
| pnpm lint | none | FAIL only on a git-ignored local file under .github/modernize/.runtime/ |

- Missing tests: R247-06, R247-07.

## 9. Unverified items
- Run `pnpm dev` and `pnpm db:seed:demo`, open the deploy wizard with run #128: copy the address (frame 6290:45925), compare the account card (frame 6290:45274), wait 60 s for the notice, and check the faucet link shows only for Sepolia.
- The faucet URL answered HTTP 200 on 16 Dec 2026; that it gives funds is not verified.

---

## Review round 2 - 2026-12-16
- Previous reviewed SHA: 695ddd16; new reviewed SHA: cdda49491a8f3c3f46144452f05ac7d555edea97 (rebased onto origin/main 5993ae98, no conflicts)
- Manual browser run by the author: reported as "all passed" for the steps given (copy, faucet, Refresh, old-estimate notice, Refresh on Review). No screenshots were saved. This is not the non-author run that DoD A19 needs.

| Criterion | Outcome |
|---|---|
| Copy the address: a message confirms it | Met (author run, `[#247]` DOM test) |
| Old estimate: the page asks to refresh | Met (author run, `[#247]` DOM test) |
| [#247] Match Figma | Not verified: no side-by-side comparison with 6290:45274 and 6290:45925 |

- Re-run after the rebase: web lint, typecheck and web tests PASS (102 + 250).
- New findings: none. R247-08 stays open (Low).
- Decision: **FAIL** - only "Match Figma" is not verified. It blocks marking the PR ready, not opening a draft.

---

## Review round 3 - 2026-12-16
- No code change since round 2.
- The author compared the account card with 6290:45274 and the copy message with 6290:45925 and reported "Figma ok". No screenshots were saved.

| Criterion | Outcome |
|---|---|
| [#247] Match Figma | Met (author comparison) |

- Decision: **PASS WITH WARNINGS** - no open Critical or High finding and the criteria are met.
- Warnings, owner Dulmina: R247-08 (Low, Retry-After); R247-06 and R247-07 have no test; the 60 s limit and faucet URL are ASSUMPTION for the lead.
- Still needed outside this review: the DoD A19 run of the test steps by a non-author.

## Rebase check (17 Dec 2026)
Branch rebased onto `main` `707960b7` (PR #491). Old to new SHAs: ff883a42→53f463ea, 3802f047→81d786dd, cdda4949→4f724017 (reviewed code), a48edf86→76eafa0a, 6deec2da→800aab0a, bf77a898→3b7eb7ac. The review range and SHAs quoted above are history and no longer exist on the branch. New reviewed code tip: `4f724017`.

Conflicts: `deploy-wizard.tsx` and `parameters-step.tsx` (kept both the #213 Deploy now props and the #247 refresh props). A second problem: `parameters-dom.spec.mjs` had two `reachReview` helpers after the merge. The #247 one was renamed to `reachReviewScreen` and folded into 4f724017.

Re-run after the rebase: web tests (105 passed), api tests (256 passed), typecheck, web lint, all PASS. The earlier PASS decision was given on the old SHAs; manual and Figma checks were not repeated.
