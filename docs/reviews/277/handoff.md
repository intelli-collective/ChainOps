# Review Handoff - #277 feat(m3): search events and export them

## 1. Phase
- Ticket: #277 / P-36 - feat(m3): search events and export them
- Module: M3 Monitoring & Alerts
- Developer: Achintha
- Development tool: Claude Code
- Date: 2026-12-23

## 2. Objective
Let a member export the currently filtered contract-events list as a CSV, safe from spreadsheet formula injection. The search/filter/detail screens already existed from an earlier ticket; this phase's only new scope was CSV export.

## 3. Implemented
- Shared `toCsvCell()` helper in `packages/contracts` (ADR-021 rule 5.1 / IMP-S-044): quotes every field, doubles embedded quotes, prefixes `'` to cells starting with `=`, `+`, `-`, `@`, tab, CR, LF or their full-width forms.
- `eventsToCsv()` in the events feature: builds the CSV (full, untruncated addresses/hashes, unlike the UI table's shortened display) from the currently filtered rows.
- "Export CSV" button next to the existing "Live" pill on the events screen; disabled when there are no matching rows; downloads via `Blob` + an anchor click, no network round-trip.

## 4. Changed files
- `packages/contracts/src/common/helpers.ts` (M), `src/common/helpers.spec.ts` (M)
- `apps/web/src/features/m3-monitoring/events/`: `events.ts` (M), `events-screen.tsx` (M), `events.module.css` (M), `events-dom.spec.mjs` (M)

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-021-audit-integrity-and-untrusted-input.md` rule 5.1 (IMP-S-044) - the exact CSV-escaping algorithm; `toCsvCell()` is its first implementation.
- Figma 6290:42510 (list), 6290:42567 (detail), page 6290:39578 - confirmed both frames already matched the pre-existing `events-screen.tsx`; the only new element was the Export CSV button.
- Not approved / open: none.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#277] Exported `=cmd` cell escaped | Met | `packages/contracts/src/common/helpers.spec.ts` (`toCsvCell` describe block, all 7 dangerous prefixes + 4 full-width forms); `events-dom.spec.mjs` "[#277] exported CSV cells are quoted and formula-prefixed cells are escaped" |
| How to test: filter by contract/type/time, list matches | Met (pre-existing) | Not part of this phase's new code; covered by the existing filter tests in `events-dom.spec.mjs` from the prior ticket that built the screen |
| How to test: Export downloads the same rows as the filtered list | Met | `events-dom.spec.mjs` "[#277] Export CSV is disabled with no matching rows and downloads the filtered rows otherwise" |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run src/common/helpers.spec.ts` (packages/contracts) | `toCsvCell` unit tests | PASS | 40/40 |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m3-monitoring/events/*.spec.mjs` (apps/web) | events DOM suite | PASS | 7/7 |
| `pnpm turbo run lint typecheck` (root) | all 5 packages | PASS | 12/12 tasks |
- Coverage: not collected (runner doesn't print it by default here).
- Not run, and why: none.
- Test limitations: none beyond the usual jsdom-based DOM harness.

## 8. Known limitations and unfinished items
- `packages/contracts`'s own full `vitest run` shows 145 pre-existing failures in `src/facades.spec.ts`, unrelated to this change - a Windows-only path-separator bug (`readdirSync(..., {recursive:true})` returns backslash paths, but the spec assumes `/`). Not fixed here; flagged only, since it predates this ticket and is unrelated to CSV/events code.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: 94101dd37f49349be9515f888e3a56b0e6d1326a
- Implementation branch: 277-search-export-events
- Reviewed implementation commit SHA: 82b0cd31062c4945d594c5cc828389424a963f01
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/531

## 10. Instructions for Claude's review
- Review range: `94101dd3...82b0cd31`
- Focus first on: `packages/contracts/src/common/helpers.ts` (`toCsvCell`) against ADR-021 rule 5.1, and `events.ts`'s `eventsToCsv` for which columns it exports.
- Security surfaces touched (A-K): none (no auth/permission/signer/webhook changes; CSV injection mitigation is the whole point of this change and is covered above).
- Documentation consistency check needed: yes, ADR-021 rule 5.1 wording vs. `toCsvCell`'s prefix list and quoting.
- Commands to re-run: the three in section 7.
- Out of scope, don't review: the pre-existing `facades.spec.ts` Windows path-separator failures (section 8).
