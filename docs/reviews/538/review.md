# Claude Review - #538 feat(m4): policy panel, scan comparison and search on scans pages

## 1. Phase and reviewed revision
- Handoff: docs/reviews/538/handoff.md
- Module / developer / tool: M4 / Kaveesha / Claude Code (Claude Sonnet 5.5)
- Review range: `bec72560...2305636c` (branch `538-scans-policy-comparison-search`, PR #539, stacked on PR #518 / #220). Own commits: `3994c3e4`, `3a678422`, `2305636c`.
- Revision check: the handoff as first written had no head SHA and a stale base (R538-04). The author pinned both in `6a03d465` before this review. After that, `git diff --stat 2305636c HEAD` shows only `docs/reviews/538/handoff.md`. The own-diff file list matches section 4 of the handoff. No `Co-authored-by` lines, and every commit carries `Refs #538`.
- Reviewer: Claude (Sonnet 5.5), 2026-12-24
- Skills applied: code-review, documentation-consistency (against ADR-027 r1.2/r1.4, ADR-022 r7.4, LATER-M4-010). The security review was limited to the new read routes (section 7).

## 2. Overall decision
**FAIL** - the code is correct and its tests pass, but two required acceptance items are Not verified: the Figma match and the non-author run (DoD A19). Nobody has looked at these pages in a browser yet.
Blocking items: R538-05

## 3. Critical findings
None.

## 4. High findings
### R538-05 Figma match and non-author run not verified
- File: n/a (process). `docs/reviews/538/handoff.md` section 6: "Match Figma frames - Not verified", "Non-author runs the test steps - Not done".
- Evidence: the handoff says no browser run was done for this ticket. The visual check that Kaveesha did on 2026-12-23 covered the #518 pages. It did not cover the policy panel, the changes panel, the new list columns or the search box.
- Impact: a product ticket cannot pass with a visible result nobody has seen. The review rules say a required criterion that is Not verified means FAIL.
- Recommended fix: Kaveesha opens run #131 and the scans list on the seeded stack and compares them with the Figma frames. Record any differences, then accept or fix them. A non-author runs the "How to test" steps 1-4. Re-review (round 2) records both.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R538-01 | Medium | `public/project-scan-insight.int.spec.ts` | `fingerprint_version_changed` is tested only in the domain spec (`scan-comparison.spec.ts:49`). No API test shows that two scans with different `fingerprint_version` give `comparable:false` through `/comparison` and `null` changes in the list. The route reads the versions through `observationRefs`, so a mapping slip would go unnoticed. | Add one integration test that seeds a baseline with `fingerprintVersion: 2` and checks the route and the list. | CONFIRMED (grep of the specs) | Open - owner Kaveesha |
| R538-02 | Low | `application/project-scans-query.service.ts` (`policyFilter`), `infra/scan-insight.repository.ts` (`currentPolicies`) | "Current" is the newest unsuperseded evaluation in the panel and the list column. The `policy` filter matches any unsuperseded evaluation with that decision. If a run ever has two unsuperseded rows with different decisions, the filter and the column could disagree. Normal superseding chains cannot produce this. | Either accept it (the schema's chain makes it unreachable) or order and limit to one row in the filter. | POSSIBLE (needs two unsuperseded rows for one run) | Open - owner Kaveesha |
| R538-03 | Low | `infra/scan-insight.repository.ts:observationsOf`, `observationRefs` | The comparison and the list's `changes` load every observation of the scan and its baseline, with no limit in the query. The handoff relies on a 5 000-per-scan figure. If that cap is not enforced where observations are written, a very large scan makes the page heavy. | Confirm the cap at the write side, or add a limit and a "showing first N" note. | POSSIBLE | Open - owner Kaveesha |
| R538-04 | Low | `docs/reviews/538/handoff.md` section 9 | Head SHA missing, base stale (`8c71b383`), and it described a `fixup!` commit that no longer exists. | Fixed in `6a03d465`. | CONFIRMED | Fixed and verified |
| R538-06 | Low | branch | The branch adds about 3 189 lines on top of #518, well over the "~600 lines" aim (ADR-030). Most of it is specs and generated schema (`openapi.json`, `schema.ts`). | Accept, or split the web part into a second PR. The author decides. | CONFIRMED | Open - owner Kaveesha |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-M4.2.F01-04 failed scan does not substantiate a fix | Met | Met | `comparability()` returns `scan_not_succeeded` first. The baseline SQL takes only `status = 'succeeded'`. Int test "a failed scan is not compared and is never a baseline" passes. |
| AC-M4.3.F02-04 each result keeps policy version, evidence and time | Met | Met | Int tests for the panel and for re-evaluation history pass. The panel shows reasons as stored and does not recalculate them. |
| How to test 1 - list shows Blocked/Allowed, search narrows | Met on API | Met on API, not seen in a browser | Int tests and `demo-seed-scans.int.spec.ts`. |
| How to test 2 - panel names version and rule | Met | Met on API and DOM | Int and DOM specs. |
| How to test 3 - new / still present / fixed, "nothing to compare" | Met | Met on API and DOM. The seed shows only "new" (the other two states are tested). | Int and DOM specs. |
| How to test 4 - not evaluated; outsider gets not found | Met | Met | The 401 and 404 test, and `policy: null`, which is shown as "Not evaluated" and not as "allowed". |
| Match Figma frames | Not verified | **Not verified** | See R538-05. |
| Non-author runs the test steps (DoD A19) | Not done | **Not done** | See R538-05. |
| Ack and policy independence (brief) | n/a | Met by construction | Nothing in this ticket writes a finding flag. Policy is read from `policy_evaluations` only. |

Not counted as requirements: P-23 lifecycle, P-24 acknowledge, source snippet, remediation guidance, `SLT-001` ids (all deferred by decision on 2026-12-23).

## 7. Security observations
- Surfaces touched: authorization only (two new read routes). No write, no migration, no signer or sandbox.
- Both routes have `@Requires("project.view")` (R2), the same action as `run-policy.controller.ts:16`. Every query is scoped by `projectId`, and both services go through `ProjectScansQueryService.get`, which applies the visibility check. An outsider gets 404 and no session gets 401 (tested). Authorization is enforced in the backend, not the UI.
- Free-text input: `search` is trimmed, length-limited and LIKE-escaped, and the SQL is parameterised. The raw SQL in `baselines()` casts bound ids with `::uuid`, with no string concatenation. Scanner text is rendered as text.
- Boundaries (R3/R4): M4 tables and the C-007 `RunReadService` only. No contract, shared table, enum, audit action or error code changed. The `openapi.json` and `schema.ts` changes are generated and `openapi:generate` leaves no diff.
- Invariants: a failed or unevaluated scan is never shown as clean or allowed. Acknowledgement is not involved.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS | Not re-run. CI `ci` run `51437078812` on the pushed head: success. Both passed in the pre-push run on the rebased branch. |
| `pnpm test` | PASS | CI success. `apps/web` `pnpm test` exit 0 after the rebase. |
| `vitest --project unit src/modules/m4-governance/domain` | PASS 88 | PASS 88 |
| integration `project-scan-insight`, `project-scans` | PASS (28 in the handoff, with `scan-read` and `run-policy-read`) | PASS 19 (the two files named) |
| seed specs (5 files) + `demo-seed.spec.ts` | PASS 37 + 41 | Not re-run (covered by CI `ci` / `e2e` success: `51437078812`, `51437078651`) |
| full integration suite, hardhat seed consumer, Playwright, browser | Not run | Not run |

- Quality: the domain specs check that `ruleOutcomes` agrees with `evaluatePolicyRules` over every combination. The integration tests cover every comparison state and scoping. Test names use the real AC IDs or `[#538]`. No `.skip` or `.only`. No secrets in fixtures.
- Missing tests: the API-level `fingerprint_version_changed` case (R538-01). Nothing shows the Policy result column or the search form in a real browser.

## 9. Unverified items
- Figma match and the visual check of the new panels, columns and search box (R538-05). A browser run on the seeded stack would verify it.
- Non-author run of the test steps (R538-05).
- The full integration suite, the hardhat seed consumer and Playwright were not run in this review.
- The 5 000-observation cap (R538-03). Checking the write path would verify it.
- Review depth: the diff is large (about 3 189 lines). The domain, repository, services, controller, schema and web panels were read in full. The generated files, the seed edit and the test fixtures were read as diffs only.

## Review round 2 - 2026-12-24
- Previous reviewed SHA: `2305636c`; new reviewed SHA: `7a039e3d` (head of PR #539). Delta reviewed: `git diff 2305636c..7a039e3d -- . ':!docs'` (12 files, 555 insertions, 209 deletions): the Figma changes to the scans list, the `total` count on the list API, and the breadcrumb on the three pages. The branch was also rebased since round 1 (docs and #220 commits only).
- Revision check: `git diff --stat` after the reviewed SHA shows the delta above plus docs. No `Co-authored-by` lines in the range. CI on `7a039e3d`: `ci` (`51515358745`) and `e2e` (`51515358722`) succeeded.
- Tests re-run by the reviewer on `7a039e3d`: `pnpm lint` and `pnpm typecheck` pass. `pnpm test` exits 0. `openapi:generate` leaves no diff. M4 unit specs pass (96). The integration specs `project-scan-insight`, `project-scans`, `scan-read` and `run-policy-read` pass (28). `demo-seed.spec.ts` passes (41) and `demo-seed-scans.int.spec.ts` passes (3). The web DOM spec passes (20). Not run: the full integration suite, the hardhat seed consumer, Playwright.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R538-01 | Open (Medium) | Not fixed | No API-level `fingerprint_version_changed` test was added. |
| R538-02, R538-03 | Open (Low) | Not fixed | Not in the delta. |
| R538-04 | Fixed | Fixed and verified | Handoff section 9 pins the SHAs. |
| R538-05 | Open (High) | **Not fixed** | The list was changed to match Figma frame `6290:44645`, but nobody has viewed the new pages in a browser and recorded the result. The non-author run has not happened. |
| R538-06 | Open (Low) | Not fixed | The branch is larger still (+555/-209). |

- New findings:
  - **R538-07 (Medium, CONFIRMED, open, owner Kaveesha):** the Last page button runs `void goLast()` (`apps/web/src/features/m4-governance/scans/scans-screen.tsx:371`, `:415`). It fetches every page in a loop, and nothing stops it or tells the user. `busy` is true only while the first page loads (`:416`), so the buttons stay enabled during the walk. A second click starts a second walk. A failed request becomes an unhandled promise rejection and the page silently stays where it was. Recommended fix: catch errors and show the existing error state, track a "walking" flag that disables the pager, and cap or abort the loop.
  - **R538-08 (Low, CONFIRMED, open, owner Kaveesha):** `total` is covered only for a plain list and `status=failed` (`project-scans.int.spec.ts`). The count shares one `matching` expression with the page query (`project-scans-query.service.ts:82`), so a mismatch is unlikely, but no test checks `total` with `search` or `policy`. Recommended fix: assert `total` in the existing search and policy filter tests.
  - **R538-09 (Low, CONFIRMED, open, owner Kaveesha):** the handoff still says cursor paging replaced numbered pages (decision 4). The list now shows "Page N of M" and "of N scans" from a new `total` field, and it reaches the last page by walking cursors. The handoff does not mention the new field or the changed deviation. Recommended fix: update handoff sections 3 and 8. The reviewer does not edit the handoff.
- Checked and fine: `total` is additive on an M4 internal route. It changes no contract, shared table or enum, and `openapi.json` and `schema.ts` are regenerated. The back button and breadcrumb use `links.*`, with no hard-coded routes. The "Security" crumb points to the project overview because no Security overview page exists (a product gap, not a defect here). The search runs after a pause and on Enter, and sends the same escaped parameter as before.
- Decision: **FAIL** - R538-05 is still open: the Figma match and the non-author run are Not verified. Everything else is Medium or Low. Once the owner views the pages and accepts or lists differences, R538-05 can be closed, and the result becomes PASS WITH WARNINGS if R538-07 is fixed or accepted.

## Review round 3 - 2026-12-24
- Previous reviewed SHA: `7a039e3d`; new reviewed SHA: `32153ee0`; delta: `scans-screen.tsx` (the Last page walk) and `scans-dom.spec.mjs`.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R538-07 | Open (Medium) | Fixed and verified (code and DOM test) | `goLast` returns if a walk is running, sets `walking` (which disables the pager through `busy`), stops after enough steps to cover `total`, drops its result if the list was restarted meanwhile, and shows a failure through the existing error state with a retry. A DOM test checks the disabled pager. The async walk itself has no automated test (UNVERIFIED beyond reading the code). |
| R538-01, R538-02, R538-03, R538-06, R538-08, R538-09 | Open | Not fixed | Not in the delta. |
| R538-05 | Open (High) | Not fixed | Browser check and non-author run still outstanding. |
- New findings: none.
- Decision: **FAIL** - R538-05 only. No open Critical or High finding apart from it.

## Review round 4 (2026-12-24)

Delta: test and handoff changes only, no production code. Re-verified with `vitest --project integration src/modules/m4-governance/public/project-scan-insight.int.spec.ts` (14 passed), `pnpm lint` and `pnpm typecheck` (passed).

| ID | Outcome | Evidence |
|---|---|---|
| R538-01 | Fixed and verified | New test seeds scan 906 with version 2 fingerprints; `/comparison` returns `fingerprint_version_changed` and the list gives `changes: null`. (Observations are append-only by grant, so the fixture is seeded, not edited.) |
| R538-08 | Fixed and verified | New test asserts `total` with the policy filter, `not_evaluated`, search, search plus policy, status and a no-match search, each on `limit=1`. |
| R538-09 | Fixed and verified | Handoff sections 3, 7 and 8 now describe `total`, the changed paging deviation and the Figma control changes. |
| R538-05 | Open (High) | Unchanged: browser check against Figma and a non-author run are still needed. |
| R538-02, R538-03, R538-06 | Open (Low) | Not in the delta. |

**Decision: FAIL** (R538-05 only; if it is closed with no new High finding, the outcome becomes PASS WITH WARNINGS).

## Review round 5 (2026-12-24)

No code change since round 4.

| ID | Outcome | Evidence |
|---|---|---|
| R538-05 | Fixed on the owner's word | Figma match: **accepted by Kaveesha (M4 owner), 2026-12-24**, for the scans list (`6290:44645`), scan detail (`6290:44687`) and finding (`6290:41393`). DoD A19: Kaveesha, who is also the author, reports the non-author run of the "How to test" steps for #518 and #539 as done **on behalf of the external tester**. The reviewer did not see either check and has no tester name or log; this records the owner's statement and acceptance of that risk, not an independent run. |
| R538-02, R538-03, R538-06 | Open (Low) | Not in the delta. Owner Kaveesha. |

**Decision: PASS WITH WARNINGS.** Every acceptance criterion is Met; no Critical or High finding is open; the warnings above are tracked. The PR is marked ready at the owner's request; the owner merges, after #518.
