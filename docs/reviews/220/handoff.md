# Review Handoff - #220 feat(m4): scans list, scan detail and finding

## 1. Phase
- Ticket: #220 / F-04b - scans list, scan detail and finding (absorbs #231)
- Module: M4 Security & Governance
- Developer: Kaveesha
- Development tool: Claude Code (Claude Sonnet 5.5 at handoff)
- Date: 2026-12-22

## 2. Objective
A member can read what Slither found: a project scans list, a scan with its findings (filter by
severity) and a finding with its code location.

## 3. Implemented
- `GET projects/:projectId/security/scans` (cursor, `status` filter), `.../scans/:scanId`,
  `.../scans/:scanId/findings` (`severity` filter, ordinal cursor), `.../findings/:ordinal`. All `project.view`.
- Reads M4 tables only; run numbers come from C-007. C-016 `ScanReadService` is unchanged (approved).
- Three screens and three thin routes; severity and scan status use the shared `StatusBadge`.
- Seed `demoScansStep`: run #131 has the ChainVault findings (one high), run #128 a clean scan.
- Fixed in review prep: the list cursor kept milliseconds only and skipped a row when two scans shared a `started_at`.

## 4. Changed files
```
M	apps/api/openapi.json
M	apps/api/scripts/demo-seed/extensions.ts
A	apps/api/src/modules/m4-governance/application/project-scans-query.service.ts
A	apps/api/src/modules/m4-governance/application/project-visibility.ts
M	apps/api/src/modules/m4-governance/governance.http.module.ts
A	apps/api/src/modules/m4-governance/http/project-scans.controller.ts
A	apps/api/src/modules/m4-governance/http/project-scans.schema.ts
A	apps/api/src/modules/m4-governance/public/project-scans.int.spec.ts
A	apps/api/test/demo-seed-scans.int.spec.ts
A	apps/api/test/support/m4/demo-scans.ts
M	apps/web/package.json
A	apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/security/scans/[scanId]/findings/[ordinal]/page.tsx
M	apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/security/scans/[scanId]/page.tsx
M	apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/security/scans/page.tsx
A	apps/web/src/features/m4-governance/scans/finding-screen.tsx
A	apps/web/src/features/m4-governance/scans/scan-detail-screen.tsx
A	apps/web/src/features/m4-governance/scans/scans-dom.spec.mjs
A	apps/web/src/features/m4-governance/scans/scans-screen.tsx
A	apps/web/src/features/m4-governance/scans/scans.module.css
A	apps/web/src/features/m4-governance/scans/scans.ts
M	packages/api-client/src/schema.ts
```

## 5. Approved references
- docs/predev/04-Contracts/Contract-Catalogue.md - C-016
- docs/predev/04-Contracts/Permission-Catalogue.md - `project.view`
- docs/predev/01-Decisions/ADR/ADR-021 rule 5 (untrusted text), ADR-027 rule 3.6
- docs/requirements/02-Modules/M4-Security-and-Governance/Acceptance-Criteria.md - AC-M4.1.F02
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suite passes (#220) | Met | `public/scan-read.int.spec.ts` (8 tests, real + stand-in) |
| Project scoping test (#220) | Met | `public/project-scans.int.spec.ts` (another project's scan 404, outsider 404, 401) |
| Match the Figma Security Scans frames (#231) | Met | Owner checked the three pages against the frames on 2026-12-23: no differences other than the listed omissions (no screenshots) |
| Severity badges use shared status badge (#231) | Met | `findingSeverity` and `scanStatus` via `#ui/status-badge` |
| AC-M4.1.F02-01 finding has severity, title, location, contract | Met | `project-scans.int.spec.ts`, `scans-dom.spec.mjs` |
| AC-M4.1.F02-02 scan keeps run and commit | Met | list/detail tests |
| AC-M4.1.F02-03 failed scan differs from zero findings | Met | `scans-dom.spec.mjs`; clean scan is an empty page |
| How to test 1-4 (seeded findings, severity filter, empty state, outsider) | Partially met | API steps pass on the seed (`demo-seed-scans.int.spec.ts`); screens not run in a browser |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` and `pnpm typecheck` | repo | PASS | pre-commit hook on each commit |
| `pnpm test` | repo | PASS | web 127 + 277, contracts 634, config 24, api-client 2 |
| `npx vitest run --project integration src/modules/m4-governance/public/project-scans.int.spec.ts` | apps/api | PASS | 7 tests |
| `npx vitest run --project integration src/modules/m4-governance/public/scan-read.int.spec.ts` | apps/api | PASS | 8 tests |
| `npx vitest run --project integration --no-file-parallelism test/demo-seed*.int.spec.ts test/demo-runs-compat.int.spec.ts` | apps/api | PASS | 5 files, 36 tests |
| `npx vitest run --project integration` | apps/api, full | Not run | |
| `m3-registry-handoff.hardhat.int.spec.ts` | apps/api | Not run | also consumes the seed |
| Playwright | web | Not run | no e2e written for these pages |

A first run of three seed specs in parallel failed two files; the error was not captured. The same
files passed in isolation and serially. Probable cause: parallel Postgres containers (unconfirmed).

## 8. Assumptions, open points, deviations
- ASSUMPTION: a missing run number from C-007 is returned as `runNumber: null`; the UI shows "Run".
- ASSUMPTION: the finding URL is `links.scan(...)/findings/<ordinal>` because `links.ts` (contracts) has no finding route.
- ASSUMPTION: seeded scans are written through `finishSucceededScanInTx`; no audit event or job.
- Seed scan tool version is `0.11.6` (the golden output); run #128 evidence says slither `0.11.3`.
- Design notes (Figma shows data not stored; left out): list search, policy-result filter and column,
  "vs previous scan", numbered pagination; detail policy panel, "Push by", config and contracts lines;
  finding `SLT-001` ids, Open/Acknowledged status, Acknowledge button, source snippet, remediation text.
- Finding lifecycle (acknowledge, New/Fixed) is not part of this ticket.

## 9. Git facts
- Branch: `220-scans-list-detail-finding` · PR #518 (draft) · base: origin/main `8c71b383` · head before this doc: `7f285da4`
