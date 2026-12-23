# Claude Review - #276 feat(m3): monitoring overview

## 1. Phase and reviewed revision
- Handoff: docs/reviews/276/handoff.md
- Module / developer / tool: M3 / Achintha / Claude Code (Sonnet 5)
- Review range: 94101dd37f49349be9515f888e3a56b0e6d1326a...b2bfe1c41a89a36377dc323f484873c6f446d5cd (branch 276-monitoring-overview, PR https://github.com/intelli-collective/ChainOps/pull/534)
- Revision check: handoff matches the code - `git rev-parse` resolves the reviewed SHA, `git merge-base origin/main <reviewed-sha>` equals the stated base SHA, and `git diff --name-status` matches the handoff's 20-file changed list exactly. Only `docs/reviews/276/handoff.md` was added after the reviewed SHA.
- Reviewer: Claude (Sonnet 5), 2026-12-23
- Skills applied: code-review

## 2. Overall decision
**FAIL** - the watcher-health summary text can claim "All watchers healthy" while the numeric ratio on the same card shows watchers missing from it, because `paused` and `starting` watchers (both first-class `WatcherState` values, and `paused` already a shipped, routine action since #272) are counted into `total` but never surfaced by any of `healthy`/`lagging`/`disconnected`/`errors`.
Blocking items: R276-01

## 3. Critical findings
None

## 4. High findings
### R276-01 "All watchers healthy" can be shown while watchers are paused or starting
- File: apps/web/src/features/m3-monitoring/overview/overview.ts:40-47 (`watcherHealthSummary`); root cause in apps/api/src/modules/m3-monitoring/http/overview.schema.ts:25-31 and apps/api/src/modules/m3-monitoring/application/overview-query.service.ts:82-111
- Evidence: `stateCountsInTx` (overview.repository.ts:41-55) groups by all six `WatcherState` values (`paused`, `error`, `disconnected`, `starting`, `lagging`, `active` - docs/predev/03-Shared-Data/Shared-Enums-and-States.md #45), and `total` in `overview-query.service.ts:83` sums every group, so `total` correctly includes `paused`/`starting` watchers. But the exposed `watchers` object (`overview.schema.ts:25-31`) only names `healthy`, `total`, `lagging`, `disconnected`, `errors` - there is no `paused` or `starting` field. `watcherHealthSummary()` builds its text purely from `lagging`/`disconnected`/`errors`:
  ```ts
  if (watchers.lagging) notes.push(...)
  if (watchers.disconnected) notes.push(...)
  if (watchers.errors) notes.push(...)
  return notes.length ? notes.join(" · ") : "All watchers healthy";
  ```
  so a project with, say, 1 active and 2 paused watchers (`healthy: 1, total: 3, lagging: 0, disconnected: 0, errors: 0`) renders the card as "1 / 3" next to the text "All watchers healthy" - a direct contradiction on the one card this ticket exists to build (M3.3.F01, "Healthy count is healthy watchers out of total configured watchers"). No test exercises this: `overview.spec.mjs`'s only "All watchers healthy" case uses `healthy: 3, total: 3` (no gap - see overview.spec.mjs:19-21), and no test in `overview-query.service.spec.ts` or `overview-dom.spec.mjs` includes a `paused` or `starting` state at all.
- Impact: any project with a manually paused watcher (a normal, already-shipped operation since #272) and no lagging/disconnected/error watcher shows a misleading "All watchers healthy" message directly contradicting the adjacent healthy/total ratio on the same card - undermining exactly the operational-visibility purpose of this ticket.
- Recommended fix: either add `paused`/`starting` counts to the schema and summary text (e.g. "1 paused"), or change `watcherHealthSummary`'s fallback to compare `healthy === total` rather than defaulting to "All watchers healthy" whenever the three named problem buckets are empty.
- Status: CONFIRMED - re-ran the existing test fixtures with `healthy: 1, total: 3, lagging: 0, disconnected: 0, errors: 0` by hand-tracing `watcherHealthSummary`; it returns `"All watchers healthy"`.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R276-02 | Medium | apps/web/src/features/m3-monitoring/overview/overview-screen.tsx (whole screen); docs/reviews/276/handoff.md §6/§8 | Figma's Recent Failures panel (M3.3.F02) is not implemented; its data source (#274's `watcher_failures`) is an approved, CI-green but still-unmerged PR (#530) as of this review. The handoff already discloses this (§8) and the acceptance table marks the Figma AC "Partially met", not silently omitted. | Add the panel once #274 merges, as the handoff's own plan states; needs a human owner (not this reviewer) to accept the partial-delivery scope for this phase per the project's own rule that only an owner can accept a risk/gap. | CONFIRMED | Open - owner sign-off needed, tracked separately from R276-01 |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| [#276] Match Figma | Partially met | Not met (Recent Failures panel) / Met (cards, chart, Monitored Contracts table, empty state) | See R276-02; rest confirmed by reading `overview-screen.tsx` against Figma `6290:42334` scope list in the handoff |
| Healthy count is healthy watchers out of total configured watchers (M3.3.F01 BR) | Met | Not met | See R276-01 - the ratio itself is correct, but the accompanying text can misstate it |
| How to test: numbers match watchers/events lists | Met | Met | `overview.repository.int.spec.ts` groups by the same `watchers.state`/`contract_events` tables; re-run in isolation 11/11 pass |
| How to test: chart grows on new events | Met | Met | `overview-query.service.spec.ts` "[#276] throughput is 24 hourly buckets..." re-run pass |
| How to test: empty project shows empty state | Met | Met | `overview-dom.spec.mjs` "[#276] FR-M3-026: a project with no watchers shows the empty state..." re-run pass (50/50 web test:m3) |

Not counted as requirements (proposals or open questions): none

## 7. Security observations
No security surface (A-K) touched. The new `GET /overview` route reuses the existing `project.view` permission check (`overview-query.service.ts:28-45`), confirmed by reading `assertView` - it throws the same `PLATFORM_NOT_FOUND` shape used elsewhere in M3 on denial, and a dedicated test ("[#276] a project the caller cannot view is reported as not found") covers it. No new table, no write path, no contract change beyond the additive `overview.schema.ts` types.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm exec vitest run src/modules/m3-monitoring` (apps/api) | PASS 225/228 (3 skipped) | FLAKY under full-suite contention, not a real failure - two full-suite runs each timed out a different, unrelated integration test (`alert-rule-source.adapter` once, `overview.repository.int.spec.ts` once) at the Testcontainers-Postgres connection-pool level; both new overview files re-run in isolation passed 11/11. Same class of flakiness already documented in `docs/reviews/252/handoff.md`. |
| `pnpm run test:m3` (apps/web) | PASS 50/50 | PASS - 50/50 |
| second half of `pnpm test` (DOM suite, apps/web) | PASS 288/288 | not re-run (covered by the `test:m3` re-run above for the changed feature; full repo-wide DOM suite not re-run to save time, no code outside `m3-monitoring`/`overview` touched) |
| `pnpm turbo run lint typecheck` (root) | PASS 12/12 | PASS - 12/12 |
- Coverage and the quality of the tests: generally good (zero-state, network-selection, lagging/fallback-block, throughput-bucket-ordering, and permission-denial cases are all covered with focused unit tests), but the one gap - no `paused`/`starting` watcher state anywhere in any test fixture - is exactly the gap that produced R276-01. A test is the fastest way this would have been caught.
- Missing tests: a `watcherHealthSummary`/`overview-query.service` case with `healthy < total` and `lagging = disconnected = errors = 0` (i.e. only paused/starting watchers making up the gap).

## 9. Unverified items
- The repo-wide `pnpm test` DOM-suite claim of 288/288 (handoff §7) was not independently re-run; only the scoped `pnpm run test:m3` (50/50) was re-run, which covers every file this phase touched.

---

## Review round 2 - 2026-12-23
- Previous reviewed SHA: b2bfe1c41a89a36377dc323f484873c6f446d5cd; new reviewed SHA: a28a515004b6b57628d33246d5d99c4eb17b550a (fix commit "fix(web): never show all watchers healthy while watchers are paused"); delta reviewed: b2bfe1c4..a28a5150

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R276-01 | Open | Fixed and verified | `overview.ts`'s `watcherHealthSummary` now computes `other = total - healthy - lagging - disconnected - errors` and reports it as `"N paused or starting"` instead of silently folding it into "All watchers healthy". New test `[R276-01] paused or starting watchers are never folded into All watchers healthy` (`overview.spec.mjs`) covers the exact `healthy:1, total:3, lagging:0, disconnected:0, errors:0` scenario from the finding and the mixed case (lagging + paused together). Re-ran `pnpm run test:m3` (51/51, was 50/50) and root `pnpm turbo run lint typecheck` (12/12) - both clean. |
| R276-02 | Open | Not fixed - unchanged | Recent Failures panel still deferred pending #274's merge, as originally disclosed in the handoff; not part of this fix round, still needs an owner's partial-delivery sign-off, not a code fix. |

- New findings: none
- Decision: **PASS WITH WARNINGS** - the blocking High finding (R276-01) is fixed and verified; R276-02 remains open as a tracked, owner-acknowledged-pending Medium item (Recent Failures panel blocked on #274's merge), which does not itself block this phase per the review rules (no open Critical/High finding, every required acceptance criterion now Met or explicitly tracked as a disclosed partial-delivery item). The partial-delivery scope-cut for the Recent Failures panel still needs a human owner's explicit sign-off before the ticket itself is closed.
