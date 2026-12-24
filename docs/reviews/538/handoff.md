# Review Handoff - #538 feat(m4): policy panel, scan comparison and search on scans pages

## 1. Phase
- Ticket: #538 (phase A of the Security & Governance plan; follows #220 / PR #518) - Module: M4
- Developer: Kaveesha - Development tool: Claude Code (Claude Sonnet 5.5) - Date: 2026-12-23

## 2. Objective
A member can see why a scan's release policy decided what it did, and what changed since the previous
scan: policy result and "since previous scan" on the list, branch/commit search, a policy panel and a
changes panel on the scan detail, and a stable identifier on every finding.

## 3. Implemented
- `GET .../scans` gains `policy` (current decision + version, or null = not evaluated), `changes`
  (new/still present/fixed counts, or null), and `policy` and `search` filters.
- `GET .../scans/:scanId/policy`: current evaluation (newest one nothing supersedes, ADR-022 r7.4),
  earlier evaluations, per-rule outcomes, evidence. Rule outcomes are derived from the evaluation's own
  policy version and the scan counts; stored reasons are shown as written, never parsed.
- `GET .../scans/:scanId/comparison`: matched by observation fingerprint against the previous
  succeeded scan on the same branch; "not comparable" with a reason (scan not succeeded, no baseline,
  fingerprint version changed); `slither_version_changed` caveat. Failed scans are never a baseline.
- `GET .../scans` also returns `total`: the number of scans matching the status, policy and search
  filters (not the page), so the footer can say "Showing 1-15 of N scans" and "Page 1 of M". Additive
  field; the list is still keyset-paged.
- Finding reads carry `fingerprint`; the UI shows `detector · first 8 hex`.
- Seed: scans have explicit start times (#128 before #131); run #131 gets its `blocked` evaluation from
  the evaluator and its seeded counts (it ended `policy_blocked` but had no evaluation).
- No migration, no contract change, no shared table or enum change. All routes `project.view`.

## 4. Changed files
See `git diff --name-status origin/main...<head>`; the first part of the branch is PR #518 (#220).
New in this ticket: `domain/{policy-outcomes,scan-comparison}.ts` (+ specs),
`infra/scan-insight.repository.ts`, `application/{scan-policy,scan-comparison}-query.service.ts`,
`public/project-scan-insight.int.spec.ts`, `scans/scan-insight-panels.tsx`, and edits to the #220 files.

## 5. Approved references
- ADR-027 rules 1.2, 1.4 (presence and acknowledgement are separate, not built here); ADR-022 r5, r7.4
- LATER-M4-010 (vs previous scan: previous successful scan of the same branch), D-STATE-008
- AC-M4.2.F01-04, AC-M4.3.F02-04
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-M4.2.F01-04 failed scan does not substantiate a fix | Met | `scan-comparison.spec.ts`, `project-scan-insight.int.spec.ts`, DOM spec |
| AC-M4.3.F02-04 each result preserves policy version, evidence and time | Met | `project-scan-insight.int.spec.ts` (panel), DOM spec |
| How to test 1 (seed shows Blocked/Allowed, search narrows) | Met on API | `demo-seed-scans.int.spec.ts`, search/filter int tests |
| How to test 2 (policy panel names version and rule) | Met on API and DOM | int + DOM specs |
| How to test 3 (new/still present/fixed; "nothing to compare") | Met | int + DOM specs; the seed shows new only (see 8) |
| How to test 4 (not evaluated; outsider not found) | Met | int specs |
| Match Figma frames | Not verified | No browser run for this ticket yet |
| Non-author runs the test steps (DoD A19) | Not done | |

## 7. Verification
| Command | Result |
|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS |
| `pnpm test` | PASS (web 127 + 277 + 66, contracts 634, api-client 2, api unit) |
| `vitest --project unit src/modules/m4-governance/domain` | PASS 88 |
| `vitest --project integration` for `project-scan-insight`, `project-scans`, `scan-read`, `run-policy-read` | PASS 28 at `7a039e3d`; `project-scan-insight` PASS 14 after adding the `fingerprint_version_changed` and `total` cases |
| seed specs, serially (5 files) + `test/demo-seed.spec.ts` | PASS 37 + 41 |
| full integration suite, hardhat seed consumer, Playwright, browser/Figma run | Not run |

## 8. Assumptions, open points, deviations
- ASSUMPTION: "current" evaluation = the newest not superseded by a later one (ADR-022 r7.4), not the
  `run_governance` pointer, so the list and the panel agree even for a run with no governance row.
- ASSUMPTION: baseline = previous succeeded scan, same project and branch, by (started_at, id). ADR-027
  r1.2 limits finding *presence* to `main`; this comparison is per scan and per branch (LATER-M4-010).
- ASSUMPTION: counts compare distinct fingerprints; observations sharing a fingerprint are grouped and
  shown with an `occurrences` count.
- The list computes `changes` for the page's scans (loads fingerprints of the page and its baselines,
  up to 5 000 per scan). Fine for 25 per page; revisit if pages grow.
- Seed: only #128 (clean) and #131 (8 findings) have scans, so the seeded comparison shows 8 new and
  nothing still present or fixed; those states are covered by tests. #131's evaluation is written in
  the scans seed step (ASSUMPTION comment in `demo-scans.ts`).
- Deviation (changes decision 4): the list shows "Page N of M" and the four First/Previous/Next/Last
  buttons, as Figma `6290:44645` does, instead of cursor-only "Load more". Paging is still by cursor;
  "Last" walks the cursors (capped, one walk at a time, dropped if the filters change). Numbered page
  jumps are not offered. The table controls (search icon, no labels, dropdown order, column order,
  results-per-page 15/30/50, muted footnote under the table) follow the 22-point Figma list.
- The Back button and breadcrumb (Security > Scans > Run #N > finding) are on all three scans pages. No
  Security overview route exists, so "Security" links to the project overview.
- Still not built (separate tickets): the `findings` lifecycle projection (P-23), acknowledge (P-24),
  source snippet, remediation guidance, SLT-style sequential ids. Null-location findings stay
  observation-only until P-23 (decision recorded in the plan).
- A `fixup!` commit is on the branch; squash with autosquash before marking ready.

## 9. Git facts
- Branch: `538-scans-policy-comparison-search`, stacked on `220-scans-list-detail-finding` (PR #518)
- Base (stack): `bec72560cb4b0f87ab2ac0be1a0ff163c5364a36` (head of #518); `git merge-base origin/main HEAD` is the same SHA
- origin/main at rebase time: `93008ff1c495305e992da8d936d452613dff25fc`
- Reviewed SHA (last code commit): `2305636c` - own commits: `3994c3e4`, `3a678422`, `2305636c` (+ this handoff)
- Own diff: `git diff 220-scans-list-detail-finding...2305636c` - 24 files, about 3 189 lines added
- The earlier `fixup!` commit was squashed by the autosquash rebase.
- Re-run: `pnpm lint && pnpm typecheck && pnpm test`; integration: `pnpm --filter @chainops/api exec vitest --project integration run src/modules/m4-governance/public/project-scan-insight.int.spec.ts`
