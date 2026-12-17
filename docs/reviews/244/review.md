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

## Review round 4 - 2026-12-17 (Part 2: remaining acceptance, branch 244-registry-sync-checks)

- Range: base `22ff2f7c` (= `origin/main`, merge-base confirmed) to reviewed SHA `c89b7a5e`; head `bfcbf788` adds only the handoff (Part 2 section). 4 commits, all `Refs #244`, no AI trailers, no `.skip`/`.only`, no secrets in the diff.
- Revision check: the changed files match the handoff's areas (16 files; no migration, no `packages/contracts`, no OpenAPI change). Reviewer: Claude. Skills applied: code-review; security surfaces traced by hand (no signer, wallet, key or permission change).
- Not an independent build: the same session wrote the code and asked for this review.

### Findings

| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R244-11 | Medium | apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.int.spec.ts | The new "no code at the address" behaviour is tested only with mocks. No integration test shows the dead-letter path ending as Sync Failed with no entry after a failed code read. | Add one int case: stub `getCode` returning `0x`, run `handle` (expect a throw), then `recover`, and assert `sync_failed` and zero entries | CONFIRMED | Open |
| R244-12 | Low | apps/api/src/modules/m2-deployment/jobs/sync-registry.handler.spec.ts and others | `[AC-#244-01…04]`, `[AC-#282-…]`, `[AC-#259-…]` are numbers chosen by the developer, not IDs from the ticket. TST-02 wants the AC ID from the ticket. | Use the ticket's IDs, or write one mapping table in the handoff (the Part 2 acceptance table is a start) | CONFIRMED | Open |
| R244-13 | Low | apps/api/src/modules/m2-deployment/application/temp-stand-in.providers.ts | The new M3 stand-in answers "no watcher" instead of failing closed like the other bindings, and its own spec still says bindings fail closed. It is read-only and labelled ASSUMPTION, but the screen will say "Not monitored" for a contract that M3 may in fact watch. | Keep, but make sure #205 removes it (T-INT-009 lists TEMP-STAND-IN). Say so in the PR | CONFIRMED | Open (accepted risk needs an owner) |
| R244-14 | Low | apps/web/src/features/m2-deployment/registry/registry-list-screen.tsx | The Watcher column and the contract page row are not in Figma `6290:42209`, `6290:42244`, `6290:43427`; not compared | Ask the design owner, or remove the column | CONFIRMED | Open |

No Critical or High finding. Traced by hand:
- The code read runs before the transaction (BE-12 respected). A throw before `markSyncRegisteredInTx` leaves the attempt `sync_pending`, so the retry is safe and a replay of a registered deployment skips the RPC call (unit-tested).
- `clientFor` is given the job context, which carries the project, so it only serves the entry's own project's environment. Default retry is 3 with 5 s delay, so a lagging node gets a few chances; after that the existing `recover` marks Sync Failed (Jobs-and-Events row for `m2.sync-registry`).
- The watcher read is one batched C-025 call per request; an M3 failure gives `watcher: null` and the entry still loads. `project.view` is checked before any of it.
- The gate-denial criterion needed no code: `[AC-#259-05]` (the renamed BR-007 test) shows `blocked_before_signing` and a free wallet.

### Requirements compliance

| AC | Result | Evidence |
|---|---|---|
| Replay returns the existing entry | Met in unit; int not run | unit `[AC-#244-01]` PASS; int spec UNVERIFIED |
| Version unique per family | Not verified | int only; Docker not available |
| Handoff job only when the setting is on | Met | unit PASS (two cases); int UNVERIFIED |
| Deploy again: new version supersedes | Not verified | int only |
| [#282] Watcher summary (C-025 mapping) | Met against the stand-in | unit and web tests PASS; real M3 pending (#205) |
| [#259] Code exists at the address | Met in unit; hardhat spec skipped | unit PASS |
| [#259] Gate denial → Failed, wallet not blocked | Met | int spec on `main`; renamed here; int UNVERIFIED in this session |
| Visible result and the three "How to test" steps | Not verified | no browser run, no non-author run (DoD A19) |

### Re-run by the reviewer
- `pnpm typecheck` PASS (7/7). `pnpm --filter @chainops/api test` PASS (97 files, 800 tests). `pnpm --filter @chainops/web test` PASS (106 + 256). `prettier --check` on every changed file PASS.
- Not run: all `*.int.spec.ts`, the hardhat spec, e2e, a browser check (no Docker in this session). No PR exists yet, so there are no CI results to read (`gh pr checks`).

### Decision
**FAIL (unverified, no open High finding).** Three required criteria rest on integration specs that nobody has run (unique version, supersede, gate denial through the full path), and the ticket's visible-result steps have no non-author run. Next steps:
1. Push the branch and open the draft PR; read `gh pr checks`. Green `test-integration` closes the three Not-verified rows.
2. Fix R244-11 (one int case), then re-review the delta.
3. A non-author runs the three "How to test" steps on `main` after merge. Keep `Closes #244` only if the lead accepts R244-13 and R244-14.

### Round 4 fix (same day)
- R244-11: added `[AC-#259-06]` to `sync-registry.handler.int.spec.ts` (no code → `handle` throws, no entry, no job, stays `sync_pending`; `recover` then gives `sync_failed`). Typecheck and ESLint pass; the case itself is UNVERIFIED until CI runs `test-integration` (no Docker here). Status: fixed, pending CI.
