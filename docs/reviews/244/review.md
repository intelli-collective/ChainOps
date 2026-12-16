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

---

## Review round 2 - 2026-12-16
- Previous reviewed SHA: a85008fc; new reviewed SHA: a77f97be; delta reviewed: a85008fc..a77f97be. Only the handoff was added after it.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R244-01 | Open | Fixed and verified | `registry: true`; shell specs pass |
| R244-02 | Open | Fixed and verified | `limit`/`cursor`/`nextCursor` with microsecond keyset; paging and bad-cursor tests; "Load more" test |
| R244-03 | Open | Fixed and verified | detail returns `confirmedAt`; screen shows it |
| R244-04 | Open | Fixed and verified | suite asserts the full list on stand-in and real |
| R244-05 | Open | Not fixed (Low, left open) | handoff says so |
| R244-07 | Open | Fixed and verified | handoff has the sections |

New findings:

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R244-08 | High | apps/web/src/features/m2-deployment/registry/registry.spec.mjs | Fails `prettier --check`, so root `pnpm lint` (a required CI check) fails; only the per-package lint was run | `pnpm exec prettier --write` on the file | CONFIRMED | Open |
| R244-09 | Low | apps/web/src/features/m2-deployment/registry/registry-list-screen.tsx | A failed "Load more" shows no error | Show an error under the button | CONFIRMED | Open |
| R244-10 | Low | docs/reviews/244/handoff.md | "Figma deviations" still says pagination controls were omitted | Update the line | CONFIRMED | Open |

- Re-run: typecheck PASS; package lint PASS; `pnpm test` PASS (API 777, web 105+248); M2, demo-seed and worker-wiring integration PASS (77 passed, 2 skipped); web build PASS; `openapi:generate` no drift; prettier FAIL (R244-08).
- Still unverified: screens in a browser and against Figma; e2e; full `pnpm test:int`.
- Decision: **FAIL** - R244-08 would fail CI. The deferred ticket criteria (round 1, section 6) stay unmet until #228, so the PR can only be partial (`Refs #244`, lead approval).

## Review round 3 - 2026-12-16

Fixes made by the reviewer (Claude) at the developer's direction, so they have no independent review.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R244-08 | Open | Fixed and verified | `prettier --check` passes on the branch's files |
| R244-09 | Open | Fixed and verified | error message under "Load more"; new DOM test |
| R244-10 | Open | Fixed and verified | handoff line updated |
| R244-05 | Open | Not fixed (Low, left open; owner M2) | - |

- Re-run: web tests PASS (105+249); typecheck PASS; package lint PASS. `pnpm lint` warns only on the untracked local `.github/modernize` file.
- Browser and Figma check: passed, reported by the developer on `64e090ec` (handoff, "Manual check"); not a non-author run.
- Decision: **FAIL for the full ticket** (the criteria that need #228 are unmet). No open finding above Low in Part 1; it can go up as a partial PR (`Refs #244`) with the lead's approval.
- After round 3 the branch was rebased onto `origin/main` 92f2eb66 (second part of #213) with no conflicts, so the SHAs above are pre-rebase. Re-run: typecheck, package lint and unit tests PASS; no OpenAPI drift. The M2, demo-seed and worker-wiring integration set had 2 failures in one run and passed (94, 3 skipped) in the next; treat as intermittent and watch CI.
