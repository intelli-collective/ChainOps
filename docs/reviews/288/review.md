# Phase Review - #288 feat(m3): watch a contract by hand and stop watching

## 1. Handoff check
Handoff at `docs/reviews/288/handoff.md`, all fields filled. Reviewed SHA `6e76028c8d85a9192fa769db44773d3f4ee8f743` exists; `git merge-base origin/272-pause-resume-test-watcher 6e76028c` = `da5b2d29624d1fd9c49dbadeed43c4a0782dcfbc`, matching the handoff's stated base (stacked on #272, PR #515, not yet merged - the handoff explains this explicitly). `git diff --name-status da5b2d29...6e76028c` matches the handoff's changed-file list exactly. `git diff --stat 6e76028c 1ddd2265` shows only `docs/reviews/288/handoff.md` after the reviewed SHA - in range.

## 2. Revision checked
Range `da5b2d29...6e76028c` (3 commits: `f9246f39` backend, `559752d0` openapi/api-client, `6e76028c` web). No `Co-Authored-By` in any commit (`git log --format=%B da5b2d29..6e76028c | grep -i co-authored-by` empty). No `.skip`/`.only` in the new test file.

## 3. Findings

### High
**R288-01: Add Contract's actual 201 response is documented as 200 in the OpenAPI spec**
- File: `apps/api/src/modules/m3-monitoring/http/watchers.controller.ts:102-104`
- Evidence: `add()` has no `@HttpCode` override, so NestJS's default POST status (201) is what actually runs - confirmed by the integration tests themselves, e.g. `watchers.controller.int.spec.ts:244` (`expect(added.status).toBe(201)`). But the decorator is `@ApiOkResponse({ standardSchema: watcherDetailResponse })`, which documents status `200` in the generated spec - checked directly: `apps/api/openapi.json`'s `paths./api/v1/projects/{projectId}/watchers.post.responses` has only a `"200"` key, no `"201"`. The established precedent for this exact situation, `alert-rules.controller.ts`'s `create()` (its own 201-returning POST), uses `@ApiResponse({ status: 201, standardSchema: alertRuleResponse })` instead.
- Impact: the published OpenAPI document and the generated `packages/api-client/src/schema.ts` both describe this route as returning 200, when the server actually returns 201. The in-repo `api.POST(...)` client still works today because it only checks `response.ok` (200-299), not the documented code, but this is a real spec/behaviour drift on the exact kind of thing `apps/api/openapi.json` + api-client generation exists to keep in sync (T-P-015), and would mislead any other OpenAPI consumer.
- Recommended fix: `@ApiResponse({ status: 201, standardSchema: watcherDetailResponse })` on `add()`, matching the alert-rules precedent, then regenerate `openapi.json` and `packages/api-client/src/schema.ts`.
- CONFIRMED.

### Medium
None open.

### Low
**R288-02: The Add Contract picker (`GET /watchers/targets`) also lists Registry entries already being watched**
- File: `apps/api/src/modules/m3-monitoring/application/watcher-registration.service.ts:59-71`
- Evidence: `targets()` returns every row from `this.registry.listActiveReleases(ctx, projectId)` with no exclusion of entries that already have a (non-removed) watcher. `listActiveReleases` (`registry-read.stand-in.ts:61-76`) filters only by `lifecycle === "active"`.
- Impact: cosmetic only - selecting an already-watched contract and submitting is a safe no-op (ADR-023 r3.1, verified by `watchers.controller.int.spec.ts:264-276`), so this cannot create a duplicate watcher. The ticket's acceptance criteria don't ask for the already-watched entries to be hidden from the picker, and the Figma mock (6290:42975, confirmed a static prototype with no real dropdown-filtering interaction data) gives no guidance either way.
- Recommended fix: optional follow-up, not blocking - filter the picker's items against the project's non-removed `watchers.registryEntryId` set if product wants a cleaner list.
- POSSIBLE (UX opinion, not a correctness defect).

## 4. Acceptance criteria (re-verified)
| AC | Status | Evidence |
|---|---|---|
| Add contract creates a watcher in the list | Met | `watchers.controller.int.spec.ts:240-262`; web `watchers-dom.spec.mjs` "[#288] Add Monitored Contract loads targets, submits the choice, and returns to the list" |
| Remove a watcher leaves the list | Met | `watchers.controller.int.spec.ts:289-306`; web test "[#288] Remove hides a running watcher and returns to the watchers list" |
| Add the contract again: one watcher appears | Met | `watchers.controller.int.spec.ts:318-335` (reactivation, same watcher id, one start job) |
| Adding it twice is refused (no duplicate) | Met | `watchers.controller.int.spec.ts:264-276` (returns existing row unchanged, per ADR-023 r3.1's literal wording, no new job) |
| [#288] One watcher per entry still holds | Met | DB-level `unique("watchers_registry_entry_id_key")` (`watchers.table.ts:60`) plus the two tests above |

## 5. Re-ran verification
- `pnpm exec turbo run lint typecheck` (root): PASS, 12/12 tasks.
- `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring/http/watchers.controller.int.spec.ts` (apps/api): PASS, 16/16 (re-run during this review).
- `pnpm run test:m3` (apps/web): PASS, 42/42.
- Not re-run: full `--project unit`/`--project integration` M3 suites and `packages/contracts` `links.spec.ts` - already reported PASS in the handoff with exact counts (72/72, 109 passed/2 skipped, 42/42) and not touched since; re-running the ticket's own HTTP spec file and the root gate was enough to confirm the reviewed SHA's state.

## 6. Security observations
Surfaces touched: **B** (authorization) and **K** (idempotency/retries).
- B: all three new/changed routes (`targets`, `add`, `remove`) carry `@Requires("watcher.manage")`; `assertManage` additionally re-checks `ctx.projectId === projectId` before calling `permissions.assertCan`. Verified refused for an outsider (404), a project member without `watcher.manage` (403), and a signed-out caller (401) - `watchers.controller.int.spec.ts:337-358`.
- K: Remove is idempotent (`lockAnyInTx` + early return on `removedAt !== null`, tested twice in a row at lines 308-316); Add Contract on an already-watched or just-reactivated entry never queues a duplicate `m3.start-watcher` job (verified via `singleton_key` + `jobs(...)` row counts in the same spec file). No new secret or key handling introduced.
No Critical or other High findings on these surfaces beyond R288-01, which is a documentation/spec-accuracy issue, not an authorization or data-exposure bug.

## 7. Decision
**FAIL** (round 1) - one open High finding (R288-01: a broken OpenAPI contract - the generated spec and typed api-client document the wrong success status for `POST /watchers`). Every acceptance criterion is otherwise Met and verified; this is the only blocker. R288-02 is Low/POSSIBLE and does not affect the decision.

See "Review round 2" below for the fix and re-verification.

## Review round 2
- New reviewed SHA: `61d4399af67d7e09153be766207c0f530f230efb` (previous: `6e76028c8d85a9192fa769db44773d3f4ee8f743`)
- Delta: one commit, `fix(m3): document add contract's real 201 status in the openapi spec`
  - `apps/api/src/modules/m3-monitoring/http/watchers.controller.ts`: `add()`'s decorator changed from `@ApiOkResponse({ standardSchema: watcherDetailResponse })` to `@ApiResponse({ status: 201, standardSchema: watcherDetailResponse })`, matching `alert-rules.controller.ts`'s `create()` precedent.
  - `apps/api/openapi.json` and `packages/api-client/src/schema.ts` regenerated; confirmed `paths./api/v1/projects/{projectId}/watchers.post.responses` now has only a `"201"` key.

| Finding | Outcome |
|---|---|
| R288-01 | Fixed and verified |
| R288-02 | Not fixed - optional, left for the owner (not blocking) |

- Commands re-run on `61d4399a`:
  - `vitest run --project integration --maxWorkers=1 src/modules/m3-monitoring/http/watchers.controller.int.spec.ts` (apps/api): PASS, 16/16
  - `pnpm exec turbo run lint typecheck` (root): PASS, 12/12 tasks
- New problems scanned for in the delta: none - the change is a decorator plus regenerated generated files.
- No new findings.

**Decision: PASS.** No open Critical or High finding; every acceptance criterion Met and verified; R288-02 remains open as a non-blocking Low/POSSIBLE item for the owner to pick up or accept.
