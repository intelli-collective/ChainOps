# Claude Review - #283 feat(m2): sort the registry and see versions

## 1. Phase and reviewed revision
- Handoff: none (plain PR review against ticket P-45 in `ChainOps-Post-Demo-Tickets.md`)
- Module / developer / tool: M2 / Dulmina / Claude Code
- Review range: 51fe6276...3195d1b0 (branch 283-registry-sort-versions, PR #501)
- Revision check: no handoff to compare; branch head equals 3195d1b0; one commit, Conventional, `Refs #283`, no AI trailers
- Reviewer: Claude (Sonnet 5.5), 2026-12-18
- Skills applied: code-review

## 2. Overall decision
**FAIL** - the original acceptance "Match Figma" is only partly met (Activity tab has no content; list/Versions columns and list filters differ from the frames). The code itself is correct and CI is green.
Blocking items: R283-01 (needs a fix, or a named owner accepting the gap / splitting it to LATER-M2-010)

## 3. Critical findings
None

## 4. High findings
### R283-01 Figma match not met for Activity tab and tables
- File: apps/web/src/features/m2-deployment/registry/registry-entry-screen.tsx (Activity panel), registry-table.tsx (column headers)
- Evidence: frame 6290:45038 shows an event table (Time, Event, Transaction, Decoded data, Block, Details); the Activity panel renders only "No contract activity is available here yet." Frames 6290:42209 / 6290:45128 label the column "Monitoring"; the code says "Watcher". Frame 6290:42209 also shows search + network/contract/status filters and a pagination footer, not built.
- Impact: the ticket's only original acceptance line is "[#283] Match Figma"; a reviewer running it against the frames will see differences. The empty state is honest (no M3 events read exists, LATER-M2-010) but it is not the frame.
- Recommended fix: rename the header to "Monitoring" (cheap, in scope). For Activity and filters, the owner records the gap: accept it by name/date in the PR, or split a follow-up ticket. Do not invent an events API in this PR (R4/R6).
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R283-02 | Medium | use-registry.ts `useAllRegistryEntries`, registry-entry-screen.tsx | The contract page pages through the whole project registry on every visit, even while on Overview/ABI, only to build the Versions tab. Cost grows with registry size (25 per request). | Enable the all-pages loop only once the Versions tab is opened (add an `enabled` flag), or add a server filter by contract name later. | CONFIRMED | Open |
| R283-03 | Medium | registry-list-screen.tsx | Sort is client-side on loaded pages only. With more than 25 entries, "Name A-Z" is not a global order until every page is loaded; a hint appears only while more pages exist. Disclosed in the PR as an assumption. | Owner decision: accept, or add server-side sort (query param + cursor change, openapi regen, M2 API). | CONFIRMED | Open |
| R283-04 | Low | registry-entry-screen.tsx | If a later page fails while loading versions, the Versions tab silently shows a partial family. | Show an alert when `isFetchNextPageError` is true. | CONFIRMED | Open |
| R283-05 | Low | registry-entry-screen.tsx | Tabs have no `aria-controls` / panel ids and no arrow-key navigation (pre-existing pattern, now four tabs). | Follow-up, not blocking. | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| How to test: deploy twice, both versions listed, newest marked | n/a | Met (by test) | `[AC-#283]` DOM test lists v2 "Latest" and v1; `familyVersions` uses family = environment + contract name (ADR-025 r7.1) |
| How to test: sort registry by date and name | n/a | Met for loaded pages (see R283-03) | `[AC-#283]` sort unit + DOM tests |
| Visible result: contract page has Activity and Versions tabs | n/a | Met (Activity is empty) | tabs render; see R283-01 |
| Reset entries greyed with Redeploy (LATER-M2-009 recommended option) | n/a | Met | DOM test `[AC-#283]` Redeploy link; `.resetRow` style |
| Original acceptance: Match Figma | n/a | Not met (partial) | R283-01 |
Not counted as requirements: LATER-M2-009 "recommended starting option" (non-binding); group-by-family sort order.

## 7. Security observations
No security surface touched: web-only read screens, no new routes, no contract/table/enum change (R4 respected), no cross-module imports. Redeploy is a plain link to Deployments; permissions stay server-side.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `node --test registry.spec.mjs` | n/a | PASS (5 tests, run during implementation) |
| `node --import ... --test registry-dom.spec.mjs` | n/a | PASS (7 tests, run during implementation) |
| PR #501 CI (14 checks incl. lint, typecheck, e2e, test-unit) | n/a | PASS (gh pr checks 501) |
- Coverage: new rules covered by unit tests (sort, family, latest) and three DOM tests. Names start with `[AC-#283]`.
- Missing tests: reset row inside the Versions tab; failed list load on the Versions tab; "newest" with equal timestamps.

## 9. Unverified items
- Visual match to Figma at 1440 px was not checked in a browser; only the code was compared to the screenshots. A non-author must run the ticket's test steps (DoD A19).
- #266 (accept-after) is still open.

---

## Review round 2 - 2026-12-18
- Previous reviewed SHA: 3195d1b0; new reviewed SHA: 682e568c; delta reviewed: 3195d1b0..682e568c (the code fixes landed inside the commit titled "docs(m2): record review rounds for #283" because the first fix commit failed commitlint)
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R283-01 | Open | Partially fixed | Header renamed to "Monitoring" (registry-table.tsx), tested. Activity content and list filters/pagination still differ from Figma; needs owner acceptance or a follow-up ticket |
| R283-02 | Open | Fixed and verified | `useAllRegistryEntries(projectId, tab === "versions")`; DOM test asserts no list request before the Versions tab opens |
| R283-03 | Open | Not fixed (awaiting owner decision) | Client-side sort kept; hint shown while more pages exist |
| R283-04 | Open | Fixed | Alert shown when a later page fails (registry-entry-screen.tsx); no dedicated test |
| R283-05 | Open | Not fixed (follow-up) | Pre-existing tab pattern |
- New findings: none
- Decision: **FAIL** - R283-01 stays open until the owner accepts the Activity/filters gap or splits it out. No other Critical or High items remain.
