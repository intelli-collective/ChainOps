# Review Handoff - #215 / P-44 search deployment history

## 1. Phase
- Ticket #215 / P-44, TM15, size M. Module M2. Developer Dulmina (built with Claude Code). Date 2026-12-15.
- Branch `215-deployment-history-filters`. Base `4333dee` (original; rebased later, see section 9). Reviewed SHA `2eb2901` (round 1), `4669783` (after fix round 1). PR: draft, see PR list for the branch.
- Starts after #203 (merged, PR #450).

## 2. Objective
A member can find a past deployment: filters (status, target), stable paging, and each deployment shows its status changes in order. Serves LATER-M2-007, LATER-M2-008, M2.3.F01.

## 3. Implemented
- API: `GET /projects/{projectId}/deployments` takes `status`, `network`, `sort` (`newest` default, `oldest`). Still `@Requires('project.view')`, read-only.
- Keyset paging orders and compares on `date_trunc('milliseconds', created_at)` then `id`. The cursor holds milliseconds; the column holds microseconds. Without this, `sort=oldest` re-returned the same row forever (found by the new integration test).
- Web: Status, Target and Sort selects; changing one returns to page 1; "No deployments match these filters" state. Detail timeline built by a pure `statusHistory()` (time order, only moments that happened).
- `apps/api/openapi.json` and `packages/api-client/src/schema.ts` regenerated (`pnpm openapi:generate`).

## 4. Changed files (`git diff --name-status 4333dee...2eb2901`)
`apps/api/openapi.json`, `packages/api-client/src/schema.ts`, in `apps/api/src/modules/m2-deployment/`: `application/deployments-query.service.ts`, `http/deployments.controller.ts`, `http/deployments.schema.ts`, `http/deployments.controller.int.spec.ts`, `infra/deployments.repository.ts`; in `apps/web/src/features/m2-deployment/deployments/`: `deployment-detail-screen.tsx`, `deployments-api.ts`, `deployments-list-screen.tsx`, `deployments.module.css`, `deployments.spec.mjs`, `deployments.ts`, `use-deployments.ts`. No migration, no `packages/contracts` change.

## 5. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Filter by status and environment: list matches | Met in API tests; screen render tested | `[AC-#215]` int test, `[AC-#215-01/02]` |
| Next page and back: order stable | Met in API tests (both sorts, one row per page, equal timestamps) | `[AC-#215]` int test |
| Open one: status changes listed in order | Met in unit tests | `[AC-#215-03]` |
| Filters covered by tests | Met | as above |
| Figma 6290:41811, 6290:42121 | Not verified in a running browser | no screenshot taken |

## 6. Verification
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/http/deployments.controller.int.spec.ts`: 3/3 PASS (Testcontainers).
- `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m2-deployment`: 23/23 PASS.
- `node --import ./src/components/register-test-modules.mjs --test src/features/m2-deployment/deployments/*.spec.mjs` (in apps/web): 13/13 PASS.
- `pnpm --filter @chainops/api lint`, `pnpm --filter @chainops/web lint`, `pnpm typecheck`: PASS. Root `pnpm lint` fails on prettier for `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`, a file this branch does not touch.
- Not run: full `pnpm test:int`, Playwright e2e, the screen in a browser.

## 7. Assumptions and open items
- ASSUMPTION: "environment" in the ticket means the network target (`local_hardhat` / `sepolia`), the Target column. If a specific environment is wanted, add an `environmentId` filter and read M1's environments through the web client. 
- ASSUMPTION (LATER-M2-008): status history is derived from existing timestamps (`createdAt`, `signedAt`, `submittedAt`, transaction `receiptAt`, `confirmedAt`, `failedAt`, `unknownAt`). The Deferred-Decisions starting option is a module-private events table; that needs a migration and the lead, so it was not built. Ticket says "Data: none new expected".
- OPEN: whether the Figma frames show filter controls. Layout of the filter bar is not checked against Figma.
- OPEN: LATER-M2-007 and LATER-M2-008 decisions should be recorded in `Deferred-Decisions/M2.md` (not done here; docs/predev is a lead path).
- No export (per recommended starting option).
- A non-author must run the "How to test" steps (DoD A19).

## 8. Git
`257ba26 feat(m2): filter and sort deployment history by status and target`, `2eb2901 feat(m2): add deployment history filters and ordered status history`. Both `Refs #215`. No AI trailers (`git log --format=%B 4333dee..2eb2901 | grep -ci co-authored-by` = 0).

## 9. Fix round 1 (2026-12-15)
- Rebased onto `main` (`4009556`). Code SHAs changed: `f5a9294` (API) and `4669783` (web, includes the fix-up below). New reviewed SHA `4669783`; later commits are docs only (`docs/reviews/215/*`, `Deferred-Decisions/M2.md`).
- R215-01: filter-change rules moved into pure `withFilter` and `firstPageOf` in `deployments.ts`; test `[AC-#215-04]`. Web specs now 14/14 PASS; web lint and typecheck PASS.
- R215-05: LATER-M2-007 and LATER-M2-008 recorded in `Deferred-Decisions/M2.md` (PROPOSED until the lead confirms; lead path).
- R215-02: the screen was run by the author and Trishan; both report all test steps pass, including the Figma comparison (owner-reported, not a GitHub approval).
