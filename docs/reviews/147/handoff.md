# Review Handoff - #147 project audit log screen

## 1. Phase
- Ticket: #147 / F-16 - feat(m5): project audit log screen
- Module: M5 Platform & Access
- Developer: Fazreen
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-14

## 2. Objective
The project audit page lists who did what and when, for the PM and org Owner/Admin. A Developer is refused.

## 3. Implemented
- `GET /api/v1/projects/{projectId}/audit`: newest first, cursor paged, `audit.view`, scoped to organization and project.
- Audit screen with paging, forbidden, not-found, empty and error states; `audit` sidebar flag on.
- Generated OpenAPI spec and api-client for the new route.

## 4. Changed files
`git diff --name-status 5672734...1393bb7` (22 files):
- `apps/api/openapi.json` (M)
- `apps/api/src/modules/m5-platform/`: `application/audit-log.service{,.spec}.ts` (A), `application/audit.service.spec.ts` (M), `http/audit.{controller,schema,int.spec}.ts` (A), `infra/audit-events.repository.ts` (M), `platform-access.http.module.ts` (M)
- `apps/web/`: `package.json` (M), `src/app/orgs/[orgSlug]/projects/[projectId]/audit/page.tsx` (M), `src/features/m5-platform/audit/` (A, 9 files), `src/shell/feature-availability.ts` (M), `src/shell/navigation.spec.mjs` (M)
- `packages/api-client/src/schema.ts` (M)

## 5. Approved references
- `docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md` - F-16
- `docs/predev/04-Contracts/Permission-Catalogue.md` - row 9 `audit.view`
- `docs/predev/02-Platform/API-Conventions.md` - API-06, API-15
- `docs/predev/01-Decisions/ADR/` - ADR-021 (redaction), ADR-027 r5 (hide vs disable)
- Requirements: FR-M5-082, FR-M5-083, FR-M5-084 (M5.8.F02)
- Figma: `6290:41726` (page `6290:39578`)
- Not approved / open: none

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Visible result: the audit page lists who did what and when | Met | `audit.spec.mjs`, `audit.int.spec.ts` |
| How to test 1: approval and deployment entries are listed | Not verified | Tests seed the rows; no approval writer on `main` (#208 open) |
| How to test 2: a developer is refused | Met | `audit.int.spec.ts` developer 403 |
| #147: match the Figma Audit frame | Not met | Frame not used while building; see review |
| #147: no audit permission gives the forbidden state | Met | `audit.spec.mjs` forbidden state |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | workspace | PASS | |
| `pnpm lint` | workspace | FAIL (local only) | `apps/web/next-env.d.ts`, ignored generated file |
| `pnpm --filter @chainops/api exec vitest run --project unit` | api | FAIL | 599 passed, 1 failed: M1 symlink test, from `main` |
| `audit.int.spec.ts` + `cleanup.service.int.spec.ts` | api | PASS | 16/16 |
| `pnpm --filter @chainops/api test:int` | api | NOT RUN at this SHA | local run in progress; see review section 8 |
| `pnpm test` in `apps/web` | web | FAIL (local only) | 71 passed, 1 failed: `[#91]` token drift; `test-unit` passed in CI |
| `pnpm openapi:generate` | drift | PASS | no diff |

- Coverage: UNAVAILABLE - no coverage run
- Not run, and why: Playwright e2e locally (CI runs it)
- Test limitations: no browser check of the screen against the running stack

## 8. Known limitations and unfinished items
- Search, filters, export: P-55.
- Run entries have no link; `details` is not returned.
- Open questions for owners: who builds the frame's detail drawer and Project/View columns?

## 9. Git
- Base branch: main
- Base commit SHA: 5672734b4d7e2a7392bd1770792a0a0b2b0c2a89
- Implementation branch: 147-project-audit-log-screen
- Reviewed implementation commit SHA: 1393bb7c3a27f8a98c4b4245d0a3c8685ef6b2d4
- Pushed to origin: no (rebased locally; push follows this review)
- Working tree at handoff: clean apart from `docs/reviews/147/`
- PR: https://github.com/intelli-collective/ChainOps/pull/460

## 10. Instructions for Claude's review
- Review range: `5672734...1393bb7`
- Focus first on: tenant scoping and the permission check in `audit-log.service.ts`; Figma match
- Security surfaces touched: B, J
- Documentation consistency check needed: yes, ADR-027 r5 and FR-M5-083
- Commands to re-run: the two int specs, the web audit spec
- Out of scope, don't review: M1-M4 audit writers

## Fix round 1

- Previous reviewed SHA: 1393bb7c3a27f8a98c4b4245d0a3c8685ef6b2d4; new reviewed SHA: 108c5919dee156385466f94218edcba542ea33f5
- Delta: `git diff a150647..108c591` (web audit feature only)

| Finding | Change | Path | Evidence |
|---|---|---|---|
| R147-01 (part) | Title, breadcrumb, subtitle, column names, Project and View columns, time format | `audit-screen.tsx`, `audit.ts` | `audit.spec.mjs` header and columns test |
| R147-03 | Label uses the last 8 characters of the ID | `audit.ts` | distinct-labels test |
| R147-05 | Previous control kept when a later page fails | `audit-screen.tsx` | later-page test |

- Re-run: web audit spec PASS 10/10; `pnpm typecheck` PASS; `pnpm test` in `apps/web` 71 passed, 1 failed (`[#91]`)
- Not fixed: R147-01 (drawer, resource names, paging footer, sortable headers), R147-02 (waits for #208), R147-04, R147-06, R147-07
