# Review handoff — #244 (F-11 Part 1: Contract registry and contract page)

## Metadata

- **Issue:** #244 (`F-11` Part 1: registry read API, registry list screen, contract page)
- **Branch:** `244-contract-registry-and-page`
- **Base SHA:** `5993ae98634f3dff824146619e97f5d9ea2c219f`
- **Reviewed SHA:** `a85008fcc16a919cc1a50b177edfeac2d37cf9e2`
- **Commits:**
  - `84f2b83d` `feat(m2): add registry repository and real c-026 facade`
  - `a906a81a` `feat(m2): add registry read routes and openapi client`
  - `a85008fc` `feat(m2): add contract registry list and contract detail screens`

## Changed files

- `apps/api/openapi.json`
- `apps/api/src/modules/m2-deployment/application/registry-query.service.spec.ts`
- `apps/api/src/modules/m2-deployment/application/registry-query.service.ts`
- `apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.spec.ts`
- `apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.ts`
- `apps/api/src/modules/m2-deployment/deployment.http.module.ts`
- `apps/api/src/modules/m2-deployment/deployment.module.ts`
- `apps/api/src/modules/m2-deployment/http/registry.controller.int.spec.ts`
- `apps/api/src/modules/m2-deployment/http/registry.controller.ts`
- `apps/api/src/modules/m2-deployment/infra/registry.repository.ts`
- `apps/api/src/modules/m2-deployment/public/registry-read.facade.ts`
- `apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts`
- `apps/web/package.json`
- `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/registry/[entryId]/page.tsx`
- `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/registry/page.tsx`
- `apps/web/src/features/m2-deployment/registry/index.ts`
- `apps/web/src/features/m2-deployment/registry/registry-api.ts`
- `apps/web/src/features/m2-deployment/registry/registry-dom.spec.mjs`
- `apps/web/src/features/m2-deployment/registry/registry-entry-screen.tsx`
- `apps/web/src/features/m2-deployment/registry/registry-list-screen.tsx`
- `apps/web/src/features/m2-deployment/registry/registry.module.css`
- `apps/web/src/features/m2-deployment/registry/registry.spec.mjs`
- `apps/web/src/features/m2-deployment/registry/registry.ts`
- `apps/web/src/features/m2-deployment/registry/use-registry.ts`
- `docs/reviews/244/evidence/6290-42209.png`
- `docs/reviews/244/evidence/6290-42244.png`
- `docs/reviews/244/evidence/6290-43427.png`
- `packages/api-client/src/schema.ts`

## Summary of changes

- **C-026 `RegistryReadService` (real):**
  - Added `RegistryRepository` (`infra/registry.repository.ts`) and `RegistryReadFacade` (`public/registry-read.facade.ts`), wired into `DeploymentModule` and removed `m2.REGISTRY_READ_SERVICE` from `tempStandInProviders`.
  - `getReleaseEvidence` checks `project.view` against the entry's own project (outsider gets `PLATFORM_NOT_FOUND`).
  - `listLatestReleases` returns only `active` entries per environment (never `superseded` or `local_network_reset`).
- **Registry HTTP routes:**
  - `GET /api/v1/projects/:projectId/registry` and `GET /api/v1/projects/:projectId/registry/:entryId` in `RegistryController`, decorated with `@Requires("project.view")`.
  - Cross-project entry lookups and outsiders return `404 PLATFORM_NOT_FOUND`; archived projects remain readable (`200`).
  - Enriches entries with `linkedRelease` (`C-007` `getRunSummaries`) and `abi` + `compilerVersion` (`C-017` `ArtifactReadService.get`), returning `abi: null` if `C-017` fails while still showing the entry.
  - Regenerated `apps/api/openapi.json` and `packages/api-client/src/schema.ts`.
- **Web screens:**
  - Replaced placeholder `registry/page.tsx` and `registry/[entryId]/page.tsx` with thin wrappers importing `RegistryListScreen` and `RegistryEntryScreen` from `#m2/registry`.
  - List screen shows `Name`, `Version` (`vN`), `Address`, `Network`, `Status`, and `Linked Release` (when `C-007` provides it).
  - Contract page shows `Overview` and `ABI` tabs, copyable address, network, chain ID, deployed UTC time, status, transaction hash, block number, compiler version, and formatted/copyable ABI (or `"ABI is unavailable for this contract."` when `abi === null`).

## Figma deviations

Built from `docs/reviews/244/evidence/` (`6290-42209.png`, `6290-42244.png`, `6290-43427.png`), intentionally omitting items without backend data or out of scope for Part 1:
- **Monitoring:** omitted the `Monitoring` column on the list, the `Monitoring` card on Overview, `"Healthy/Degraded"` labels, and `"Not monitored"` (`WATCHER_READ_SERVICE` / `C-025` is not wired in `apps/api` yet).
- **Tabs & sections:** omitted `Activity` tab, `Versions` tab, `Recent events` table, and `"View release report"` link.
- **Unbacked metadata:** omitted `"Verified"`, `"Approved"`, contract type, EVM target, optimizer, source file, metadata IPFS link, and license.
- **Versions:** formatted as `v1`, `v2` (ADR-025 rule 7) rather than `"v1.4"`.
- **List controls:** omitted search input, network/contract/status filters, and pagination controls.

## Remaining (out of scope for Part 1)

- `m2.sync-registry` handler and `m3.init-watcher` handoff (needs `#228`).
- Monitoring / `WatcherState` (`C-025`) integration once `WATCHER_READ_SERVICE` is provided in `apps/api`.
- `[entryId]/report` page.

## Verification

- `pnpm --filter @chainops/api lint && pnpm --filter @chainops/web lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm test`: PASS (`7 successful, 7 total`):
  - `@chainops/api`: 94 test files, 777 passed
  - `@chainops/web`: 352 passed (104 pure unit + 248 DOM/component)
  - `@chainops/contracts`: 630 passed
  - `@chainops/config`: 24 passed
  - `@chainops/api-client`: 2 passed
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/registry-read.int.spec.ts src/modules/m2-deployment/http/registry.controller.int.spec.ts`: PASS (2 test files, 14 tests passed: `registry-read.int.spec.ts` 10/10, `registry.controller.int.spec.ts` 4/4)
- **Not run:** full `pnpm test:int` across unrelated modules, `pnpm test:e2e`, `pnpm --filter @chainops/web build`.
