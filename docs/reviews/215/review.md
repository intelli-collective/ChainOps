# Claude Review - #215 search deployment history

## 1. Phase and reviewed revision
- Handoff: docs/reviews/215/handoff.md
- Module / developer / tool: M2 / Dulmina / Claude Code
- Review range: 4333deebab99c593315a75c5ffe1b1c67722168d...2eb290191abb1c0780c3ad7d0db5c9fa8037a8f6 (branch 215-deployment-history-filters, draft PR)
- Revision check: handoff matches the code (14 changed files match `git diff --name-status`; no code after the reviewed SHA).
- Reviewer: Claude (Sonnet 5.5), 2026-12-15. **Not independent**: the same session built the change. A non-author must still run the test steps (DoD A19).
- Skills applied: code-review

## 2. Overall decision
**PASS WITH WARNINGS** - every acceptance criterion is met in tests; no Critical or High finding; the screen is not verified in a browser or against Figma.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R215-01 | Medium | `apps/web/.../deployments-list-screen.tsx` (`DeploymentFiltersBar`, `DeploymentsListScreen`) | Tests only render the bar. The behaviour "choosing a filter resets to page 1" and "keeps the other filter" has no test. | Extract the filter-change step into a pure function in `deployments.ts` and unit-test it, or add a DOM test. | CONFIRMED | Open |
| R215-02 | Medium | `deployments-list-screen.tsx`, `deployments.module.css` | Filter bar layout not compared with Figma 6290:41811; the frame may not include filters. | Open the screen next to the frame; raise a design note if they differ (AGENTS §8.4). | POSSIBLE | Open |
| R215-03 | Low | `infra/deployments.repository.ts` `listByProjectInTx` | Ordering uses `date_trunc('milliseconds', created_at)`, so an index on `created_at` could not serve it. There is no such index today (only the unique wallet index), so this is no regression. | If lists grow, add an index on `(project_id, date_trunc(...), id)` through the lead (migration). | CONFIRMED | Open |
| R215-04 | Low | `application/deployments-query.service.ts` cursor | The cursor does not encode the filter or sort. A cursor reused with different filters returns a valid but unrelated page. The web resets the cursor on change. | Acceptable for now; encode filter hash in the cursor if clients other than the web appear. | CONFIRMED | Open |
| R215-05 | Low | `docs/predev/07-Development-Plan/Deferred-Decisions/M2.md` | LATER-M2-007 / 008 decisions ("Decisions recorded for both LATER items" is in the ticket scope) are only in the handoff. | Lead path: record them through the lead. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Filter by status and environment: list matches | Met | Met (environment = network, ASSUMPTION) | int test `[AC-#215]` checks single and combined filters, empty result, other project 404 |
| Next page and back: order stable | Met | Met | int test pages with `limit=1` in both sorts including two rows with equal `createdAt`; the reproduced loop bug is fixed |
| Status changes listed in order | Met | Met | `[AC-#215-03]`; out-of-order data and missing moments handled |
| Filters covered by tests | Met | Met | API and web tests |
| Figma frames | Not verified | Not verified | R215-02 |
Not counted as requirements: LATER-M2-007/008 recommended options (proposals), export.

## 7. Security observations
No security surface changed. Route keeps `@Requires('project.view')`; cross-project and denied-permission cases still return 404 (existing test). Query values are enum-validated (strict Zod, 400 on bad values, tested) and reach SQL only as bound parameters; the `date_trunc` expression is a fixed string. Wei stays a decimal string. No secrets in fixtures. No `packages/contracts`, shared table, enum, queue or audit change; the OpenAPI document and api-client schema are generated and regenerate with no further diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| m2 controller integration spec | 3/3 PASS | PASS (re-run after final edit) |
| m2 unit specs | 23/23 PASS | PASS |
| web m2 deployments specs | 13/13 PASS | PASS |
| api and web lint, typecheck | PASS | PASS |
- Quality: the integration test uses real PostgreSQL and would have caught the paging loop. Web tests check rendered markup and the pure history function.
- Missing tests: R215-01; archived-project list with filters (read-only, unchanged path); no hook commit-time CI evidence yet.

## 9. Unverified items
- Running screen against Figma 6290:41811 and 6290:42121, and the "How to test" steps by a non-author on `main`-based stack.
- CI results for the PR (checks not yet seen).
- Root `pnpm lint` fails on an unrelated `.github/modernize` file; confirm CI on `main` is not affected.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: 2eb2901 (before rebase); new reviewed SHA: 4669783 (rebased on main `4009556`); delta reviewed: `git range-diff` of the two code commits plus the new fix-up (web only: `deployments.ts`, `deployments-list-screen.tsx`, `deployments.spec.mjs`).
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R215-01 | Open | Fixed and verified | `withFilter` / `firstPageOf` in `deployments.ts`, test `[AC-#215-04]`; web specs 14/14 PASS |
| R215-02 | Open | Accepted by Dulmina (M2 owner), 2026-12-15 | author and Trishan ran all steps and report pass; owner-reported, no screenshot in the PR |
| R215-03 | Open | Not fixed (accepted as a note) | no index existed before; revisit when lists grow |
| R215-04 | Open | Not fixed (accepted as a note) | web resets the cursor on every filter change |
| R215-05 | Open | Fixed (PROPOSED until lead confirms) | `Deferred-Decisions/M2.md` LATER-M2-007 and 008 |
- New findings: none. The delta only moves existing logic into pure functions; behaviour and API are unchanged.
- Decision: **PASS WITH WARNINGS** - no Critical or High finding; R215-03 and R215-04 stay as Low notes; the lead must confirm the recorded decisions and the author's/Trishan's manual run is owner-reported. Still a self-review.
