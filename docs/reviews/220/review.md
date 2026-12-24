# Claude Review - #220 feat(m4): scans list, scan detail and finding

## 1. Phase and reviewed revision
- Handoff: docs/reviews/220/handoff.md
- Module / developer / tool: M4 / Kaveesha / Claude Code
- Review range: 8c71b383...7f285da4 (branch 220-scans-list-detail-finding, PR https://github.com/intelli-collective/ChainOps/pull/518)
- Revision check: matches. Merge base is 8c71b383, 21 changed files as listed, no AI trailers. Commits after the reviewed SHA are the handoff plus fixes made during this review (R220-01, R220-02); they are listed in round notes below.
- Reviewer: Claude (Sonnet 5.5), 2026-12-22. Same tool that built the change, so this is not an independent review.
- Skills applied: code-review

## 2. Overall decision
**FAIL** - the ticket's Figma-match acceptance line is Not verified: the three pages were never rendered against the frames.
Blocking items: R220-03

## 3. Critical findings
None

## 4. High findings
### R220-02 CI failed on the reviewed SHA (lint, openapi-drift)
- File: apps/api/openapi.json; apps/web/src/features/m4-governance/scans/scans-dom.spec.mjs:107,207
- Evidence: openapi-drift: the cursor pattern changed in 7f285da4 but openapi.json was not regenerated. web lint: `'Response' is not defined  no-undef`. The handoff reported lint as PASS from the local hook.
- Impact: PR could not merge; the handoff claim did not hold in CI.
- Recommended fix: regenerate openapi; use `globalThis.Response`.
- Status: CONFIRMED - Fixed in f12ee607 and e32152ba; a CI re-run is still to be seen.

### R220-03 Figma match and browser run not done
- File: apps/web/src/features/m4-governance/scans/*.tsx
- Evidence: handoff section 6 marks "Match the Figma Security Scans frames" and How-to-test steps as Not verified / Partially met.
- Impact: a required acceptance line and DoD screen check are unmet.
- Recommended fix: render the three pages against the seed, compare with frames 6290:44645, 6290:44687, 6290:41393, attach screenshots.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R220-01 | Medium | project-scans-query.service.ts (finding); project-scans.schema.ts:34 | An ordinal or findings cursor above int4 reached Postgres and became a 503 instead of 404/400 | Range-check both | CONFIRMED (code trace; fix tested) | Fixed in 9bc1c931 |
| R220-04 | Low | run-scan.schema.ts:37 | The older run-scoped findings cursor has the same missing upper bound | Add `.max(2_147_483_647)` in a separate change (not in this ticket's files) | CONFIRMED | Open, owner Kaveesha |
| R220-05 | Low | demo seed specs | A parallel run of three seed specs failed two files; error not captured | Re-run in parallel, capture output | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Contract suite passes | Met | Met | scan-read.int.spec.ts, CI test-integration pass |
| Project scoping test | Met | Met | project-scans.int.spec.ts (404, 404, 401, 400) |
| Match Figma frames | Not verified | Not verified | see R220-03 |
| Severity badges use shared badge | Met | Met | `#ui/status-badge` in the three screens |
| AC-M4.1.F02-01/02/03 | Met | Met | route and DOM specs |
| How to test 1-4 | Partially met | Not verified in a browser | API steps pass on seed |
Not counted as requirements: Figma fields without stored data (design notes in the handoff).

## 7. Security observations
Surface touched: authorization on reads. Every route has `@Requires("project.view")`; the service also checks `ctx.projectId`, deleted lifecycle and scan-project binding, and returns one not-found answer. IDs are UUIDv7-parsed. No cross-module table reads (run numbers come from C-007). Slither text is rendered as text; no `dangerouslySetInnerHTML` or raw `href` from scan data. No writes, no secrets.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| project-scans.int.spec.ts | PASS 7 | PASS 7 (after R220-01 fix, with new cases) |
| web scans-dom.spec.mjs | PASS 8 | PASS (after R220-02 fix) |
| web lint | PASS | PASS after fix (was FAIL in CI) |
| scan-read.int.spec.ts, seed specs, pnpm test | PASS | not re-run; CI test-integration passed on 7f285da4 |
- Missing tests: none for the API; no browser or e2e test for the pages.

## 9. Unverified items
- Browser render and Figma comparison (R220-03).
- Full integration suite and the hardhat seed consumer: CI test-integration passed, hardhat consumer not run locally.
- Final CI state after the fix commits.

## Review round 2 - 2026-12-22
- Previous reviewed SHA: 7f285da4; new reviewed SHA: aaabfa2a; delta reviewed: 7f285da4..aaabfa2a (openapi regenerate, spec lint fix, ordinal range check, seed fixture import, review doc).
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R220-01 | Fixed | Fixed and verified | route spec 7/7 incl. new out-of-range cases |
| R220-02 | Fixed, CI re-run pending | Fixed locally (lint, typecheck pass); CI re-run not yet seen | f12ee607, e32152ba |
| R220-03 | Open | Partially fixed: API and sign-in run against a real seeded stack, but no visual Figma comparison | see below |
| R220-04, R220-05 | Open | Not fixed (out of scope / uncaptured) | - |

- New finding **R220-06 (High, CONFIRMED, Fixed in aaabfa2a):** `demoScansStep` read its Slither fixture with `readFileSync` relative to the compiled file. The compiled seed image has no `test/fixtures`, so `pnpm db:seed:demo` failed with ENOENT for everyone. The integration test ran from source and missed it. Fix: import the JSON (`with { type: "json" }`) and include it in `tsconfig.json`. Verified by running the real `pnpm db:seed:demo` against a fresh database ("seeded") and the seed spec (2/2).
- End-to-end run done: a throwaway compose project, the real seed, API and web started, signed in as the seeded PM through the web proxy. Verified: the list returns run #131 (1 high, 2 medium, 1 low, 4 informational) and run #128 (clean); the high finding is `reentrancy-eth` at `hh3/contracts/Escrow.sol:44`, contract `Escrow`; an unknown ordinal is 404; unauthenticated is 401.
- Not done: screenshots and the Figma comparison. Chromium cannot run on this host (missing system libraries, no sudo) and a container with them could not be built (no package access, image pull timed out). The pages' HTML is a client-rendered shell, so no page text could be checked. R220-03 stays open: someone must view the three pages in a browser.
- Decision: **FAIL** - R220-03 (visual Figma match) is still Not verified. All other findings are fixed.

## Review round 3 - 2026-12-23
- Reviewed SHA: unchanged code since round 2 (aaabfa2a); only review docs added.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R220-03 | Partially fixed | Accepted by Kaveesha (M4 owner), 2026-12-23 | Owner ran the three pages against the seed and the Figma frames 6290:44645, 6290:44687, 6290:41393 and reported no visual differences other than the listed omissions. No screenshots were captured. |
- The owner is also the author, so this does not replace the non-author run of the test steps (DoD A19). The PR stays draft until that run is done.
- Decision: **PASS WITH WARNINGS** - every acceptance criterion is Met; open items are Low only (R220-04 older run cursor bound, owner Kaveesha; R220-05 uncaptured parallel seed-spec failure, owner Kaveesha).

## Review round 4 - 2026-12-24
- Previous reviewed SHA: `aaabfa2a`, head `95bc2680`; new head `bec72560` (rebased twice onto a moving `main`, now on `93008ff1`). Delta reviewed with `git range-diff 8c71b383...95bc2680 93008ff1...bec72560`.
- Result: 11 of 12 commits are identical (`=`). Only the second commit differs. The only change in it is the `test` line of `apps/web/package.json`, where main's new spec globs were kept and `src/features/m4-governance/scans/*.spec.mjs` was appended. No code was changed.
- CI on `bec72560`: `ci` (`51435475213`) and `e2e` (`51435475183`) both succeeded. `openapi:generate` leaves no diff. Typecheck and lint pass.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R220-03 | Accepted by Kaveesha, 2026-12-23 | Unchanged | No visual change in the delta. |
| R220-04, R220-05 | Open (Low) | Not fixed (owner Kaveesha) | Not in the delta. |
- New findings: none.
- Decision: **PASS WITH WARNINGS** - unchanged. The PR stays draft until a non-author runs the test steps (DoD A19).

## Review round 5 - 2026-12-24
- No code change since round 4 (head `80b62046`, `ci` and `e2e` green).
- DoD A19 (non-author run of the "How to test" steps): **reported by Kaveesha (M4 owner and author), 2026-12-24, on behalf of the external tester.** The reviewer did not see the run and has no tester name or log; this entry records the owner's statement, not an independent observation.
- Decision: **PASS WITH WARNINGS** - unchanged (R220-04 and R220-05 Low, owner Kaveesha). The PR is marked ready for review at the owner's request; the owner merges.
