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
- **List controls:** omitted search input, network/contract/status filters, and page controls (the list has a "Load more" button instead).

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

## Acceptance criteria & approved references (R244-07)

| Criterion | Status (Part 1) | Evidence |
|---|---|---|
| Confirmed contract listed with address and ABI | Met | `RegistryListScreen`, `RegistryEntryScreen`, `registry.controller.int.spec.ts`, `registry-dom.spec.mjs` |
| Deploy again: new version supersedes old | Deferred | Needs `m2.sync-registry` and `#228` |
| Outsider gets not found | Met | `registry-read.int.spec.ts` (`getReleaseEvidence`), `registry.controller.int.spec.ts` (list & detail) |
| `[#244]` Replay, version per family, handoff job | Deferred | Needs `#228` |
| `[#265]` Contract suite passes | Met | `registry-read.int.spec.ts` (`stand-in` + `real`) |
| `[#265]` Match Figma frames | Deviations listed | `docs/reviews/244/evidence/*.png` |
| `[#282]` Watcher summary (`C-025`) | Deferred | `WATCHER_READ_SERVICE` not wired in `apps/api` yet |
| `[#259]` Contract code at address; gate denial | Deferred | Needs `#228` |

- **Approved references:** `ADR-025` rules 6–7, `ADR-027` rules 3.5–3.6, `C-013`, `C-017`, `C-007`, `C-020`–`C-023`, `C-025`, `C-026`, `T-30 deploy.registry_entries`, Figma frames `6290:42209`, `6290:42244`, `6290:43427`.
- **Security surfaces:** `GET /api/v1/projects/:projectId/registry` and `GET /api/v1/projects/:projectId/registry/:entryId` both enforce `@Requires("project.view")` and `permissions.can(ctx, "project.view", ...)`; cross-project entry lookups and outsiders return `404 PLATFORM_NOT_FOUND`. `RegistryReadFacade.getReleaseEvidence` checks `project.view` against the entry's own project. No signer, wallet, key, contract, or migration changes.

## Fix round 1

- **Previous reviewed SHA:** `a85008fcc16a919cc1a50b177edfeac2d37cf9e2`
- **New reviewed SHA:** `a77f97be698bf9079c40d03ff399f3b02372d821`
- **Commits:**
  - `8c99441f` `docs(m2): record claude review for #244`
  - `7c749fbe` `fix(m2): add cursor pagination and confirmedat to registry api`
  - `a77f97be` `fix(m2): enable registry nav, load more and confirmedat display`

### Findings addressed

| Finding | Change | Tests |
|---|---|---|
| R244-01 | Enabled `registry: true` in `apps/web/src/shell/feature-availability.ts`; updated `navigation.spec.mjs` (`[#103]` + new `[#244]` test). | `[#244] Contract Registry is enabled in navigation by default` (`navigation.spec.mjs`) |
| R244-02 | Added `registry.schema.ts` (`limit` default 25 max 100, `cursor`), microsecond keyset pagination in `RegistryRepository` / `RegistryQueryService` / `RegistryController` returning `{ items, nextCursor }`, regenerated OpenAPI/api-client, and added `useInfiniteQuery` + `"Load more"` in `RegistryListScreen`. | `registry.controller.int.spec.ts` (`limit=1` paging + 400 bad cursor), `registry.spec.mjs`, `registry-dom.spec.mjs` |
| R244-03 | Joined `deployments` in `findEntryByIdInProjectInTx` to return `confirmedAt` (`coalesce(deployments.confirmed_at, registry_entries.registered_at)`), and rendered `formatUtcTimestamp(data.confirmedAt)` as `"Deployed"` in `RegistryEntryScreen`. | `registry-query.service.spec.ts`, `registry.controller.int.spec.ts`, `registry-dom.spec.mjs` |
| R244-04 | Added `sepoliaDeployment` to the stand-in seed so `registry-read.int.spec.ts` asserts the full expected `getLatestDeployments` list on both `stand-in` and `real`. | `registry-read.int.spec.ts` |
| R244-07 | Added acceptance criteria, approved references, and security surfaces above. | — |
| Outsider detail test | Added assertion that an outsider gets `404 PLATFORM_NOT_FOUND` on `GET /projects/:projectId/registry/:entryId`. | `registry.controller.int.spec.ts` |

### Verification

- `pnpm --filter @chainops/api lint`: PASS
- `pnpm --filter @chainops/web lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m2-deployment/application/registry-query.service.spec.ts`: PASS (1 file, 3 tests passed)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m2-deployment/public/registry-read.int.spec.ts src/modules/m2-deployment/http/registry.controller.int.spec.ts`: PASS (2 files, 14 tests passed: 10 + 4)
- `pnpm --filter @chainops/web test`: PASS (105 pure unit tests + 248 DOM/component tests = 353 passed, 0 failed)
- **Not run in Fix round 1:** full `pnpm test` across unrelated packages (`@chainops/contracts`, `@chainops/config`), full `pnpm test:int`, `pnpm test:e2e`, `pnpm --filter @chainops/web build`, and R244-05 (`select distinct on` optimization in `listDeploymentsNewestFirstInTx`).

## Manual check (developer, not a non-author run)

- **Tester:** Dulmina (developer of this ticket) · **Commit:** `64e090ec` · **Date:** 2026-12-16

| Check | Result |
|---|---|
| Registry opens from the sidebar; list shows the seeded Escrow entry | Pass |
| Contract page shows its details | Pass |
| ABI tab and copy buttons | Pass |
| Outsider gets not found | Pass |
| Comparison with the Figma screenshots, within the listed deviations | Pass |

## Part 2 — remaining acceptance (#282, #259, replay/version/handoff)

- **Branch:** `244-registry-sync-checks` (from `main` at `22ff2f7c`)
- **Commits:**
  - `5fbdb073` `feat(m2): show the watcher state on the registry screens`
  - `de792ad4` `fix(m2): check contract code before registering a deployment`
  - `c89b7a5e` `test(m2): name registry sync and gate denial tests by criterion`
- **Changed areas:** `registry-query.service.ts`, `domain/watcher-display.ts`, `temp-stand-in.providers.ts`, `deployment.module.ts`, `sync-registry.handler.ts`, registry web screens and parsers, and the specs next to them. No migration, no `packages/contracts` change, no OpenAPI change (the registry responses are plain typed returns).

### Acceptance (all items)

| Criterion | Status | Evidence |
|---|---|---|
| Confirmed contract listed with address and ABI | Met (Part 1) | `registry-dom.spec.mjs`, `registry.controller.int.spec.ts` |
| Deploy again: new version supersedes old | Met | `[AC-#244-04]` in `sync-registry.handler.int.spec.ts` (not run here: needs Docker) |
| Outsider gets not found | Met (Part 1) | `registry.controller.int.spec.ts` |
| `[#244]` Replay returns the existing entry | Met | `[AC-#244-01]` unit and int |
| `[#244]` Version unique per family | Met | `[AC-#244-02]` int (not run here) |
| `[#244]` Handoff job only when the setting is on | Met | `[AC-#244-03]` unit and int |
| `[#265]` Contract suite passes | Met (Part 1) | `registry-read.int.spec.ts` |
| `[#265]` Match Figma frames | Part 1 deviations listed; Part 2 adds a Watcher column and row that I did not compare with Figma | ASSUMPTION |
| `[#282]` Watcher summary uses the C-025 mapping | Met against the stand-in | `[AC-#282-01…06]`; `watcher-display.ts`; real M3 service still pending (#205) |
| `[#259]` Contract code exists at the Registry address | Met (also `[AC-#259-06]` int) | `[AC-#259-01…04]` unit; hardhat int spec asserts non-empty bytecode (skipped without a node) |
| `[#259]` Gate denial → Failed "Blocked before signing", wallet not blocked | Met (already on `main`) | `[AC-#259-05]` in `submit-deployment.handler.int.spec.ts` (frees the wallet via `expectRefused`) |

### Assumptions and open questions

- **ASSUMPTION (watcher stand-in):** until M3's `WatcherReadService` is bound (#205), `temp-stand-in.providers.ts` binds a stand-in that returns "no watcher" for every entry, so screens show "Not monitored". If M3 binds the token first, remove the stand-in. T-INT-009 flags a forgotten one.
- **ASSUMPTION (C-036):** `toWatcherDisplay` is not in `packages/contracts`, and contracts are fixed here, so M2 has a local copy (`domain/watcher-display.ts`). If C-036 lands with another shape, swap it.
- **ASSUMPTION (no code at address):** a missing contract code throws inside `m2.sync-registry`; the job retries, then `recover` marks the sync Failed and no entry exists. No new `failure_reason` value. If the lead wants another outcome, only `assertCodeAtAddress` changes.
- **ASSUMPTION (Figma):** the Watcher column and row are not in frames `6290:42209`, `6290:42244`, `6290:43427`. Ask the design owner if they should stay.
- **Unreadable M3:** the API returns `watcher: null` and the screens say "Unavailable", so an M3 error is not shown as "Not monitored".

### Tests

- `pnpm typecheck`: PASS. `pnpm --filter @chainops/api test`: 800 passed. `pnpm --filter @chainops/web test`: 106 + 256 passed. ESLint: clean on changed files.
- `pnpm lint` fails at the root only on the untracked-by-this-branch file `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs` (prettier), as in review round 1.
- **Not run (no Docker in this session):** all `*.int.spec.ts` (including the two sync-registry specs whose handler constructor I changed and the new `watcher` assertions in `registry.controller.int.spec.ts`), the hardhat spec, `pnpm test:e2e`, and the manual "How to test" steps in a browser. CI runs the integration specs; the manual steps need the Compose stack and a non-author.
- **Security surfaces:** no change to permissions, signer, wallet, keys or sandbox. The new RPC read uses the existing `deploy` client from `RPC_CLIENT_FACTORY`, outside any transaction.
