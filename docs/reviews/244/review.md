# Claude Review - #244 Contract registry and contract page (Part 1)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/244/handoff.md
- Module / developer / tool: M2 / Dulmina / Antigravity
- Review range: 5993ae98...a85008fc (branch 244-contract-registry-and-page, PR none)
- Revision check: handoff matches the code (base, changed files; only the handoff was added after the reviewed SHA). The handoff has no acceptance-criteria table or approved-references list (R244-07).
- Reviewer: Claude, 2026-12-16
- Skills applied: code-review (permission and cross-project checks traced by hand)

## 2. Overall decision
**FAIL** - the Contract Registry is still switched off in the sidebar, and several ticket criteria are not met in Part 1 (deferred to #228).
Blocking items: R244-01. For a partial PR (`Refs #244`, lead approval needed): fix R244-01, decide R244-02.

## 3. Critical findings
None

## 4. High findings
### R244-01 Contract Registry is not enabled in navigation
- File: apps/web/src/shell/feature-availability.ts:10
- Evidence: `registry: false`. The file says "Module delivery enables its ID"; the branch does not touch it.
- Impact: a user cannot open the new list from the sidebar (only by URL, or with the development preview switch).
- Recommended fix: set `registry: true`; update shell specs if any assert the old value. Shared web shell, so the lead reviews it.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R244-02 | Medium | apps/api/src/modules/m2-deployment/http/registry.controller.ts:31 | List is not paginated and returns `{ items }` only; API-15 requires `limit`, `cursor`, `nextCursor` (deployments list does this). Changing later alters the response. | Add cursor pagination like the deployments list; page controls can wait | CONFIRMED | Open |
| R244-03 | Low | apps/web/src/features/m2-deployment/registry/registry-entry-screen.tsx:155 | "Deployed" shows `registeredAt`, not the deployment's `confirmedAt`; differs if registry sync is late | Return `confirmedAt` in the detail, or label it "Registered" | CONFIRMED | Open |
| R244-04 | Low | apps/api/src/modules/m2-deployment/public/registry-read.int.spec.ts:150 | Shared contract assertion narrowed to the local environment so extra real rows pass | Seed the real side to match the suite, or assert the full expected list | CONFIRMED | Open |
| R244-05 | Low | apps/api/src/modules/m2-deployment/infra/registry.repository.ts:77 | `getLatestDeployments` loads every project deployment and reduces in memory | `select distinct on (environment_id)` | CONFIRMED | Open |
| R244-07 | Low | docs/reviews/244/handoff.md | No acceptance criteria, approved references or security surfaces fields | Add them in the fix round | CONFIRMED | Open |

(R244-06 not used.)

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Confirmed contract listed with address and ABI | not stated | Not met | Code and tests show it, but navigation is off (R244-01); not opened in a browser |
| Deploy again: new version supersedes | remaining | Not met | Needs m2.sync-registry and #228 |
| Outsider gets not found | not stated | Met | registry.controller.int.spec.ts |
| [#244] replay, version per family, handoff job | remaining | Not met | Needs #228 |
| [#265] contract suite passes | PASS | Met | re-run |
| [#265] match Figma frames | deviations listed | Not verified | no browser comparison |
| [#282] watcher summary (C-025) | remaining | Not met | WATCHER_READ_SERVICE not wired |
| [#259] code at address; gate denial | not stated | Not met | needs #228 |

Not counted as requirements: none.

## 7. Security observations
Both routes carry `@Requires("project.view")`. Detail reads filter by project and entry ID; another project's entry gives 404. `getReleaseEvidence` checks the entry's own project, and the permission service denies a project outside the caller's organization or context project. Unauthenticated request to the running API returns 401. No signer, wallet, key or contract change; no migration.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| lint (api, web) | PASS | PASS (`turbo run lint`, 7/7) |
| `pnpm lint` | not reported | FAIL, only on an untracked local file `.github/modernize/.runtime/...` outside this branch |
| `pnpm typecheck` | PASS | PASS |
| `pnpm test` | PASS | PASS (API 777, web 104+248, contracts 630) |
| M2 integration + demo seed specs | 14 passed | PASS (75 passed, 2 skipped) |
| worker-wiring.int.spec.ts | not run | PASS (2) |
| web build | not run | PASS |
| `pnpm openapi:generate` | not reported | no drift |

- Coverage: good for permission, cross-project, archived and ABI-unavailable paths.
- Missing tests: outsider on the detail route; the registry is enabled in navigation.

## 9. Unverified items
- Screens in a real browser and against Figma: run the stack, open the seeded Escrow entry, check its ABI loads.
- Full `pnpm test:int` and e2e: not run.
- The local `chainops-worker-1` container fails on invalid `CHAINOPS_STAGE_TIMEOUT_*` configuration; not caused by this branch.
