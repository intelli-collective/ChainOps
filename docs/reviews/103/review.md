# Claude Review - #103 feat(web): add app shell with sidebar, header and project switcher

## 1. Phase and reviewed revision
- Handoff: docs/reviews/103/handoff.md (on branch at a1d9414)
- Module / developer / tool: platform web shell (M5-owned `shell/`, ADR-003 r7) / Kaveesha Nethmal / Codex
- Review range: d907a4bd5bc7f45c8312374cfe8fbf6a5ff028c2...aa1ab82ac8e9fd6230c36487de08a956b2b71e7f (branch 103-app-shell-navigation, PR https://github.com/intelli-collective/ChainOps/pull/346)
- Revision check: handoff matches the code. `git merge-base origin/main aa1ab82` = d907a4b; the changed files match the grouped list (28 page.tsx + `placeholder-page.tsx`, 2 layouts, `shell/**`, styles, package.json, brand PNG, docs/reviews/103). aa1ab82..a1d9414 changes only `docs/reviews/103/` (15 files). main has moved 24 commits since the base, none of them in `apps/web`.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + documentation-consistency. Security-deployment-review was limited to fixture/preview isolation, because no A-K surface is touched.

## 2. Overall decision
**PASS WITH WARNINGS** - All three ACs are met and production fixture isolation is verified in a real build. The warnings are approval provenance, one navigation-state edge case and a browser run I could not reproduce.
Blocking items: none. R103-01 must be closed by the named owners before merge (human approval step).

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R103-01 | Medium | docs/reviews/103/handoff.md:24 (§5 owner approvals) | Three decisions rest on issue comments 7452903741, 7453005242 and 7453550056: 14 items instead of the ticket's 15, the plan with a 900-1,200-line PR-size exception, and acceptance of the 2.70:1 SC 1.4.11 contrast limitation. All three were posted by the developer (`kaveesha-neth`), relaying that Trishan0 and Fazreen11 agreed in an AI session. Neither owner has recorded the decision themselves. Only a human owner can accept a risk, and ADR-003 r7 / the ticket note make M5 the approver of `shell/`. | Trishan0 (lead) and the M5 owner confirm the three decisions on #103 or #346, with name and date. Then record them under "Accepted by". | CONFIRMED (`gh api .../issues/103/comments`: author `kaveesha-neth` on all three) | Open |
| R103-02 | Low | apps/web/src/shell/sidebar.tsx:60 | `useState(current)` sets the Build group's expanded state only on mount. `AppShell` is keyed by org/project (`layout.tsx:21`), so it stays mounted during client navigation within a project. Example: the user is on Overview with Build collapsed, then a future in-page link opens `/build/runs/N`. The Build group stays collapsed and the current Runs item is hidden. Today only the sidebar reaches `/build`, and only through the expanded group, so nothing triggers this yet. | Open the group when it becomes current, e.g. `useEffect(() => { if (current) setExpanded(true); }, [current])`. Add a test. | CONFIRMED by code trace (not reproduced in a browser) | Open |
| R103-03 | Low | docs/predev/07-Development-Plan/tickets.json (T-P-021 scope) | The ticket scope still says "15 items" of ADR-003 r6. The code, ADR-003 context and Navigation-Map have 14 groups (the report is nested). The doc drift remains after the comment-level clarification. | Lead corrects T-P-021 scope text in a docs PR (lead path, not inside #103). | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Matches the Figma app shell frames | Met | Met (evidence reviewed, browser not re-run) | Compared `evidence/figma-builds.png` with `evidence/browser-builds.png`: same layout, sections, labels, icons, expanded Build/Runs states and switcher block. Configuration and extra chevrons are deliberately omitted (no approved destinations). The tokens in `tokens.css:74-78` trace to `figma-tokens.json` source node/variable IDs. `browser-results.json` measurements (256px sidebar, 206×30 row, 40px padding) are consistent with the CSS. |
| Every sidebar link resolves to a route (placeholder page) | Met | Met (verified) | Re-ran `[#103] fourteen sidebar destinations and all settings tabs resolve to existing routes`: it checks `page.tsx` exists for all 14 hrefs and 4 settings tabs. Hrefs come only from `links.*` (ADR-003 r8). The Registry report stays nested (`isCurrent` test). |
| Keyboard navigation and focus visible | Met | Met (code trace + committed evidence; live run not reproduced) | Only native elements are used: `<a>`, `<button>`, `<details>/<summary>` and modal `<dialog>` with Escape and focus return (`context-switcher.tsx` `onClose`). A skip link is present. `shell.module.css:244` gives a `:focus-visible` outline to a, button, summary, input and main. Hidden items are filtered out of the DOM (`availableNavigation`), so they get no focus. |
| WCAG 2.2 SC 1.4.11 main selected state (not an AC) | Not met, accepted | Not met; acceptance unconfirmed (R103-01) | `contrast.json`: 2.70:1 < 3:1; follow-up #349. |
Not counted as requirements: M5.3.F02 tenancy isolation (backend, T-M5-013); the 15-item count (superseded; see R103-03).

## 7. Security observations
- No A-K surface touched: no API calls, auth, permissions, contracts, tables or module-internal imports in the diff.
- Fixture/preview isolation: CONFIRMED. `layout.tsx:14-18` loads `stand-in-context` only when `NODE_ENV === "development"`. `featureAvailability(false, *)` returns all false (unit test). In my production `pnpm build` output, `.next/static` and non-map `.next/server` JS contain no fixture names (LedgerBridge, ReserveFlow, demo-*). The only dev string shipped is the preview-toggle label, and it renders only when `development` is true.
- No invented authorization: availability is labelled UX-only (`feature-availability.ts:1`, ADR-003 "hiding a sidebar item is UX, not security"). The switcher states "No membership or permissions are granted". The bell is disabled.
- `projectId as ProjectId` casts the URL param without validation. It is display-only, and `links` builders `encodeURIComponent` each segment. No finding.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| pnpm --filter @chainops/web test | PASS | 16/17 PASS; all 6 `[#103]` tests PASS. 1 FAIL: `tokens.spec.mjs:139` "Cannot find module .../L2%20SE%20Project/..." is the pre-existing R91-02 URL.pathname defect (my checkout path has spaces). The handoff discloses it and it is out of scope. CI `test-unit` passes. |
| pnpm lint | PASS | PASS |
| pnpm typecheck | PASS | PASS |
| pnpm build | PASS | PASS (production; bundle scanned, see §7) |
| CI (`gh pr checks 346`) | - | All 9 checks pass: install, lint, typecheck, test-unit, build, commitlint, commit-hygiene, pr-title, pr-body |
| browser-check.cjs | PASS | not re-run (no Playwright/Chromium on reviewer machine; adding one would be a new dependency) |
| pnpm test:int | FAIL (infra) | not re-run: the diff changes no backend file, so the result cannot be caused by #103 |
- Coverage and quality: the unit tests cover the pure logic (route existence, prefix matching, production flag lock-out, nested filtering, Runs reuse, context resolution) and would fail without the change. Component rendering and keyboard behaviour are covered only by the committed browser script.
- Missing tests: expanded-state update on navigation (R103-02).
- Hygiene: 7 commits, all Conventional with `Refs #103`, author Kaveesha Nethmal. No Co-Authored-By or AI trailers. No secrets or `.env`.

## 9. Unverified items
- Live browser evidence (5 widths, 28 routes, computed styles, drawer/switcher keyboard, production probe). I reviewed only the committed PNG/JSON. To verify: run `docs/reviews/103/browser-check.cjs` against `pnpm dev` with an existing Playwright install, or have a human reviewer do a keyboard walk-through on the PR.
- Owner approvals and the risk acceptance (R103-01). To verify: comments by the owners themselves.
- The full `pnpm test:int` failure (169/1/17) is an environment issue the handoff states. Merge readiness needs a healthy run or CI evidence, per the handoff §8.
