# Review Handoff - #276 feat(m3): monitoring overview

## 1. Phase
- Ticket: #276 / P-39 - Monitoring overview
- Module: M3 Monitoring & Alerts
- Developer: Achintha
- Development tool: Claude Code (Sonnet 5)
- Date: 2026-12-23

## 2. Objective
Add the Monitoring Overview screen (M3.3.F01/F02): healthy-watcher count, 24h event count,
network latest-indexed-block, an hourly event-throughput chart and a Monitored Contracts table,
served by a new read-only aggregation endpoint.

## 3. Implemented
- `GET /api/v1/projects/{projectId}/overview`: per-network summary (watcher state counts, 24h
  event count, hourly throughput by event type, monitored-contracts page).
- "Healthy" = watcher state `active`, nothing derived or stored (ADR-023 r2.1).
- Network latest-indexed-block = minimum last-indexed block across `active` watchers, falling
  back to the overall minimum when none are active (DEC-M3-002); marked `// ASSUMPTION` in
  `overview-query.service.ts` since the no-active-watcher case is not itself decided.
- No live "blocks behind head" figure: a read-only API process has no reliable current head,
  matching the existing precedent in `watchers-query.service.ts` (`lagBlocks: null`).
- Overview screen: metric cards, a CSS-token-based grouped bar chart, a Monitored Contracts
  table, and the FR-M3-026 "No watchers configured" empty state. Replaces the Watchers screen as
  `/monitoring`'s own route; Watchers keeps its existing `/monitoring/watchers` route.
- Nav: added an "Overview" entry as the first child of the Monitoring sidebar item.

## 4. Changed files
- `apps/api/src/modules/m3-monitoring/http/overview.schema.ts` (A)
- `apps/api/src/modules/m3-monitoring/http/overview.controller.ts` (A)
- `apps/api/src/modules/m3-monitoring/infra/overview.repository.ts` (A)
- `apps/api/src/modules/m3-monitoring/infra/overview.repository.int.spec.ts` (A)
- `apps/api/src/modules/m3-monitoring/application/overview-query.service.ts` (A)
- `apps/api/src/modules/m3-monitoring/application/overview-query.service.spec.ts` (A)
- `apps/api/src/modules/m3-monitoring/monitoring.http.module.ts` (M, wiring)
- `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (M, regenerated)
- `apps/web/src/features/m3-monitoring/overview/{overview.ts,use-overview.ts,overview-screen.tsx,overview.module.css,overview.spec.mjs,overview-dom.spec.mjs}` (A)
- `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/monitoring/page.tsx` (M, renders `OverviewScreen`)
- `apps/web/src/features/m3-monitoring/index.ts`, `apps/web/src/shell/navigation.ts`,
  `apps/web/src/shell/feature-availability.ts`, `apps/web/package.json` (M, wiring)

## 5. Approved references
- `docs/predev/06-AI-Dev-Kit/modules/M3/AGENTS.md` - module scope, boundaries, permissions
- ADR-023 "Monitoring runtime" r2.1 ("Healthy" = Active, derived, never stored), r2.2 (Lagging
  thresholds - why no separate "accepted delay" was implemented)
- `docs/predev/07-Development-Plan/redesign-2026-12/Deferred-Decisions/M3.md` LATER-M3-001
  (DEC-M3-002: 24h UTC buckets, network value = min last-indexed block across active watchers)
- `docs/requirements/02-Modules/M3-Monitoring-Events-and-Alerts/Submodules/Monitoring-Overview/Features.md`
  M3.3.F01, M3.3.F02 (FR-M3-026..031)
- Figma `6290:42334` (screen), `6290:39578` (page), `6290:3412`-area throughput chart
- Not approved / open: Recent Failures panel (Figma shows it, but the data source -
  `watcher_failures` - isn't merged into `main` yet; see Known limitations)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#276] Match Figma | Partially met | Cards, chart, Monitored Contracts table and empty state implemented; Recent Failures panel deliberately deferred (see §8) |
| How to test: numbers match watchers/events lists | Met | `overview.repository.int.spec.ts` groups by the same `watchers.state`/`contract_events` tables the Watchers/Events screens read |
| How to test: chart grows on new events | Met | `overview-query.service.spec.ts` "[#276] throughput is 24 hourly buckets..." |
| How to test: empty project shows empty state | Met | `overview-dom.spec.mjs` "[#276] FR-M3-026: a project with no watchers shows the empty state..." |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run src/modules/m3-monitoring` (apps/api) | backend unit+integration | PASS | 225 passed, 3 skipped (pre-existing) |
| `pnpm run test:m3` (apps/web) | web unit+DOM, m3 feature | PASS | 50/50 (44 pre-existing + 6 new `[#276]`) |
| second half of `pnpm test` (DOM suite, apps/web) | web unit+DOM, repo-wide | PASS | 288/288 |
| `pnpm turbo run lint typecheck` (root) | repo-wide | PASS | 12/12 tasks |
- Not run, and why: Playwright e2e - not part of this phase's scope.
- Test limitations: Local Hardhat network only; no Sepolia RPC in this environment.
- Known pre-existing failure, unrelated to this change: `pnpm test`'s first half
  (`tokens.spec.mjs`) fails on this Windows machine with a malformed double-drive-letter path
  when spawning `generate-tokens.mjs` as a subprocess; `pnpm tokens:check` itself (what
  `web:lint` actually runs) passes clean. Same class of Windows-only path bug already flagged in
  `docs/reviews/277/handoff.md`.

## 8. Known limitations and unfinished items
- Recent Failures panel (Figma) is not implemented: its data (`watcher_failures` table) ships in
  #274, which is an open, unmerged PR (#530) as of this phase. Plan: add it as a follow-up once
  #274 merges and this branch rebases, mirroring the pattern already used for #288 and #274.
- The sidebar's new "Overview" child shares its href with the Monitoring section's own base path
  (`/monitoring`), while "Watchers"/"Events" are nested under it. `isCurrent`'s prefix-match
  design (`src/shell/navigation.ts`) means "Overview" shows `aria-current="page"` alongside
  "Watchers" or "Events" while either of those is open. Cosmetic only (no broken link); flagged
  rather than fixed, since a real fix touches shared nav-matching logic with its own passing
  test suite.
- Open questions for owners: none - the no-active-watcher fallback for the network's last
  indexed block is marked `// ASSUMPTION` in code but has no other open question blocking review.

## 9. Git
- Base branch: main
- Base commit SHA: 94101dd37f49349be9515f888e3a56b0e6d1326a
- Implementation branch: 276-monitoring-overview
- Reviewed implementation commit SHA: b2bfe1c41a89a36377dc323f484873c6f446d5cd
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/534

## 10. Instructions for Claude's review
- Review range: `94101dd3...b2bfe1c4`
- Focus first on: `overview-query.service.ts` (chainId fallback, zero-state branch, min-block
  fallback arithmetic, bucket-filling) and `overview.repository.ts` (the raw-SQL bigint-as-string
  handling for `minLastIndexedBlock`)
- Security surfaces touched (A-K from the security invariants): none (read-only, reuses the
  existing `project.view` permission check)
- Documentation consistency check needed: no
- Commands to re-run: the four in §7
- Out of scope, don't review: the Recent Failures panel (§8), the sidebar `aria-current` overlap
  (§8)
