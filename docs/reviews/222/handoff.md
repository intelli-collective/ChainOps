# Review Handoff - #222 follow a finding across runs

## 1. Phase
- Ticket: #222 / P-23 (TM13). Module: M4. Developer: Kaveesha. Tool: Claude Code. Date: 2026-12-29.

## 2. Objective
A member sees whether a finding is New, Still present or Fixed on `main`, with its history.

## 3. Implemented
- One presence rule (SM-5); `governance.findings` reconciled inside the scan-finish transaction.
- Migration 0047: `findings.file`, `line`, `contract` nullable.
- `tracking` on the finding detail response; state badge and history on the screen.

## 4. Changed files
- A	apps/api/db/migrations/0047_m4_relax_finding_location.sql
- A	apps/api/db/migrations/meta/0047_snapshot.json
- M	apps/api/db/migrations/meta/_journal.json
- M	apps/api/openapi.json
- M	apps/api/src/modules/m4-governance/application/project-scans-query.service.ts
- A	apps/api/src/modules/m4-governance/domain/finding-presence.spec.ts
- A	apps/api/src/modules/m4-governance/domain/finding-presence.ts
- M	apps/api/src/modules/m4-governance/http/project-scans.schema.ts
- A	apps/api/src/modules/m4-governance/infra/finding-tracking.repository.int.spec.ts
- A	apps/api/src/modules/m4-governance/infra/finding-tracking.repository.ts
- M	apps/api/src/modules/m4-governance/infra/scan-observations.repository.ts
- M	apps/api/src/modules/m4-governance/infra/tables/findings.table.ts
- M	apps/api/src/modules/m4-governance/public/project-scans.int.spec.ts
- M	apps/web/src/features/m4-governance/scans/finding-screen.tsx
- M	apps/web/src/features/m4-governance/scans/scans-dom.spec.mjs
- M	apps/web/src/features/m4-governance/scans/scans.module.css
- M	apps/web/src/features/m4-governance/scans/scans.ts
- M	docs/predev/03-Shared-Data/Shared-Tables.md
- M	docs/predev/07-Development-Plan/Deferred-Decisions/M4.md
- A	docs/reviews/222/plan.md
- M	packages/api-client/src/schema.ts

## 5. Approved references
- ADR-027 rule 1; Shared-Enums SM-5 and #35; Shared-Tables T-23; Deferred-Decisions/M4.md; ticket #222.
- Not approved / open: nullable T-23 columns need the lead (PROPOSED). Plan: `docs/reviews/222/plan.md`.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Scan twice: Still present | Met in tests, not live | `finding-tracking.repository.int.spec.ts` |
| Fix and push: Fixed | Met in tests, not live | same; `project-scans.int.spec.ts` |
| Bring it back: came back | Met in tests, not live | same; `scans-dom.spec.mjs` |
| [#222] Reappearance across three runs | Met | `finding-tracking.repository.int.spec.ts` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint`, `pnpm typecheck` | workspace | PASS | pre-commit hook |
| `vitest run --project unit src/modules/m4-governance/domain` | M4 domain | PASS | 92 |
| `vitest run --project integration --maxWorkers=1` on M4, platform/db and demo-seed specs | 23 files | FAIL | 271 passed, 6 failed (below) |
| `vitest run` on `project-scans.int.spec.ts` after the last edit | API | PASS | 8 |
| `pnpm --filter @chainops/web test` | web | PASS | |
- Failures, all timeouts or startup waits: `database.int.spec` [#99 AC3], [DB-37] x2; `governance-service.int.spec` [F-06] concurrent finalization, [F-07] HTTP; `project-policy.int.spec` [#253] small pool. Reported before this branch in #571 and `docs/reviews/457/acceptance-round-1.md`; not re-run on `main` here.
- Coverage: UNAVAILABLE - not collected.
- Not run: full unit and integration suites, Playwright, the screen in a browser.

## 8. Known limitations
- The project-wide Findings list (Figma 6290:41160) is not built; #236 expects such a list.
- Figma 6290:41393 also shows source code, remediation and Acknowledge: not stored, or #233. Its "Open" label is shown as New / Still present (stored values).
- Reconcile cost grows with the number of `main` scans in a project.
- A new fingerprint version would show every finding as Fixed and New.
- Findings from scans stored before this change appear in T-23 after the project's next `main` scan; the detail page computes them at once.

## 9. Git
- Base: main @ ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0. Branch: 222-track-finding-presence.
- Reviewed implementation commit: 8b98b6556c5f76eb8a87f43ea20f8954521842f8. Pushed: yes. PR: opened as draft after this commit.

## 10. Instructions for Claude's review
- Range: `ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0...8b98b6556c5f76eb8a87f43ea20f8954521842f8`
- Focus: `finding-tracking.repository.ts` (ordering, locking, transaction failure turning a scan unreadable, project scoping), migration 0047, the finding route's scoping.
- Security surfaces: untrusted scanner text; tenant scoping of a new read. Docs consistency: T-23, SM-5.
- Re-run: `finding-tracking.repository.int.spec.ts`, `project-scans.int.spec.ts`.
