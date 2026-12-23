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
