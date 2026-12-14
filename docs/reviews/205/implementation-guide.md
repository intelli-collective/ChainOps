# #205 — watcher frontend and backend files

This checkout is `work-205`, on branch `205-watcher-health`. It is a separate Git
worktree of ChainOps. Implementation is committed at
`b0c363c951ec85757834f4550569bb10e39a2083` after rebasing onto main
`cda177f9d8e52f28a0059db55318205721e396e7`; the draft handoff records remaining acceptance.

## Frontend — Next.js

| File, relative to the repository root | What it does |
| --- | --- |
| `apps/web/src/features/m3-monitoring/watchers/watchers-screen.tsx` | Watchers table and detail screen; filters, pagination, exact state badges, subscriptions and address copying. |
| `apps/web/src/features/m3-monitoring/watchers/use-watchers.ts` | Calls the typed API client and refreshes data while the browser tab is visible. |
| `apps/web/src/features/m3-monitoring/watchers/watchers.ts` | Screen data types, current-page filtering and display helpers. |
| `apps/web/src/features/m3-monitoring/watchers/watchers.module.css` | Watcher layouts using existing design tokens. |
| `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/watchers/page.tsx` | Thin Next.js route for the list. The existing `/monitoring` route also opens the list until the overview ticket lands. |
| `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/watchers/[watcherId]/page.tsx` | Thin Next.js route for one watcher. |
| `apps/web/src/shell/navigation.ts`, `feature-availability.ts` | Makes the delivered Monitoring → Watchers destination visible. |
| `apps/web/public/monitoring/` | Local search/connection SVGs from the approved Figma frame. |

The screen reads real API responses. Its product code does not import test fixtures.
Contract name comes from the immutable M1 artifact accepted at handoff. An old watcher
without that context is shown by its Registry reference rather than an invented name.
Unknown indexing progress stays “Not indexed yet” / “Not available”.

## Backend — NestJS

| File under `apps/api/src/modules/m3-monitoring/` | What it does |
| --- | --- |
| `http/watchers.controller.ts` | Permission-protected GET list/detail routes, UUID validation and ETags. |
| `http/watchers.schema.ts` | Query validation and OpenAPI response schemas. |
| `application/watchers-query.service.ts` | Checks project access, builds the screen responses, and implements the existing C-025 watcher-read facade. |
| `infra/watchers.repository.ts` | M3 database queries, idempotent inserts and state updates that refuse stale observations. |
| `jobs/watchers.handler.ts` | Registers the init/recovery handlers on the designated watcher host; checks job permissions first. |
| `application/init-watcher.service.ts` | Resolves Registry/environment/artifact references through their public facades; inserts watcher, subscriptions and recovery context, with its audit call in the same transaction. |
| `application/watcher-runtime.service.ts` | Runs sequential RPC health polls, handles failures/recovery, starts missing loops and shuts down cleanly. |
| `domain/watcher-health.ts` | Pure six-state health rules, including three failures to Disconnected and lag hysteresis. |
| `infra/tables/watcher-contexts.table.ts` | M3-private tenant/artifact references and immutable contract display name needed after a worker restart. |

`apps/api/db/migrations/0028_m3_watcher_recovery_context.sql` creates that private table.
The existing shared watcher table/enums and facade signatures are unchanged.
`apps/api/src/worker-cross-module-wiring.module.ts` supplies existing M1/M2 public
facade providers at the composition root; M3 does not import their internal services.
The generated endpoint description/client are `apps/api/openapi.json` and
`packages/api-client/src/schema.ts`.

## What can be tested now

- A seeded **history** watcher is intentionally Paused. It is an offline fixture,
  not evidence that a real contract has been deployed or that a live RPC is healthy.
- The list/detail UI, filters, address copying, exact statuses and permission errors
  can be checked with seeded history. `test/support/m3/demo-watchers.ts` extends the
  normal demo seed without overwriting existing rows.
- Unit tests cover the health/runtime rules. Integration tests use real PostgreSQL
  and real read permissions, with public provider stand-ins for unmerged services.

## What remains before final acceptance

- #244 must deliver the real Registry handoff/read provider. This branch now includes
  the merged #459 artifact provider through the 2026-12-14 rebase; real initialization
  acceptance still needs #244.
- #230 owns event indexing. This ticket must not advance an indexed checkpoint just
  because an RPC head was observed. C-025 returns unknown lag as null in API reads.
- A non-author must run the real local-contract handoff and stop/restart the Local
  Hardhat node, after those providers land. Fixture browser checks do not replace it.
- One enabled watcher host is implemented as authorized. The lead must reconcile the
  old two-worker acceptance line with ADR-023; there is no multi-host lease claim.
- Manual add/remove, pause/resume/test controls and subscription editing belong to
  #288, #272 and #273. Their Figma controls are not presented as working features here.
- Obtain the mandatory review and record non-author acceptance before marking #205
  complete. Owner-run seed/UI checks are recorded in `manual-ui-results.md`.
