# Review Handoff - #168 feat(m5): project team page

## 1. Phase
- Ticket: #168 / P-07 - feat(m5): project team page (TM10; replaces T-M5-029)
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-22

## 2. Objective
A PM can see and manage who is on the project: the Team page lists members and roles, a PM changes a role or removes someone, a Developer sees it read-only. Partial delivery: pending invitations are left out on purpose (section 8).

## 3. Implemented
- API `GET /projects/{projectId}/members`, `POST .../members/{userId}/set-role`, `DELETE .../members/{userId}`; they call the #150 `changeProjectRole` and `removeProjectMember`.
- Read service and repository for the member list (PM first, `self`, `solePm` flags).
- Team screen (`/orgs/{slug}/projects/{id}/team`): members table, Manage and Remove dialogs, "Project roles" side card, read-only note.
- "Can manage" read from the existing project permissions list (`project.member.manage`); no new endpoint.
- Regenerated `openapi.json` and `packages/api-client` schema.

## 4. Changed files
From `git diff --name-status 201d242a...67d4c304` (19 files, all A except M where noted):
- apps/api/openapi.json (M)
- apps/api/src/modules/m5-platform/application/project-members.service.ts
- apps/api/src/modules/m5-platform/http/members.schema.ts (M)
- apps/api/src/modules/m5-platform/http/project-members.controller.ts
- apps/api/src/modules/m5-platform/http/project-members.int.spec.ts
- apps/api/src/modules/m5-platform/infra/project-member-list.repository.ts
- apps/api/src/modules/m5-platform/platform-membership.http.module.ts (M)
- apps/web/package.json (M: `#m5/team` import, two spec files in `test`)
- apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/team/page.tsx (M)
- apps/web/src/features/m5-platform/team/ (index, team, team-api, use-team, team-dialogs, team-screen, team.module.css, team.spec.mjs, team-dom.spec.mjs)
- packages/api-client/src/schema.ts (M, generated)

## 5. Approved references
- docs/predev/04-Contracts/Permission-Catalogue.md - `project.view`, `project.member.manage` (row 11)
- docs/predev/04-Contracts/Error-Codes.md - `M5_SOLE_PM`, `M5_PROJECT_ARCHIVED`
- docs/predev/04-Contracts/Contract-Catalogue.md - C-030 membership commands (unchanged)
- ADR-027 r4 (project roles, PM to Developer) and r5 (hide vs disable); ADR-020 (authorization)
- docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Post-Demo-Tickets.md - P-07
- Requirements: M5.5.F01, M5.5.F03
- Not approved / open: Figma 6290:43464 shows pending invitations; project invites have no ticket decision yet.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Open Team: members and roles match the seed | Met (API + jsdom); screen not checked in a browser | `[AC-M5.5.F01-01]` in project-members.int.spec.ts and team-dom.spec.mjs |
| Change a project role and see it in the list | Met | `[AC-M5.5.F03-21]` int and dom tests |
| As a developer the page is read-only | Met | `[AC-M5.5.F03-20]` int (403) and dom (no Manage buttons) |
| [#168] Match Figma People and Team Info frames | Partially met | Members, roles and side card built; pending-invitations block not built; no visual check |
| Sole PM cannot be demoted or removed | Met | `[AC-M5.5.F03-22]` int and dom |
| Archived project readable, not changeable | Met | `[AC-M5.5.F03-25]` int |
| Removed member loses access | Met | `[AC-M5.5.F03-23]` int |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/project-members.int.spec.ts` (apps/api) | new routes, real PostgreSQL | PASS | 7 tests |
| `node --test src/features/m5-platform/team/team.spec.mjs` (apps/web) | pure rules | PASS | 4 tests |
| `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/team/team-dom.spec.mjs src/features/m5-platform/people/members-dom.spec.mjs` | Team screen + People regression | PASS | 13 tests |
| `pnpm typecheck` | all workspaces | PASS | |
| `pnpm lint` | all workspaces | FAIL | Only `lint:root`: Prettier warning on `apps/web/next-env.d.ts`, not in this diff. ESLint and Prettier are clean on the changed files. |
| `pnpm openapi:generate` | openapi.json + api-client | PASS | output committed |
- Coverage: UNAVAILABLE - not run with coverage.
- Not run, and why: `pnpm test`, `pnpm test:int` (full suites), `pnpm test:e2e` - only the changed areas were run; no Playwright test written.
- Test limitations: web tests stub `#api/client`; no browser check against Figma.

## 8. Known limitations and unfinished items
- Pending project invitations (Figma block) are not built: invitations are org-scope only (`invitations.repository.ts` pins `project_id IS NULL`). Decided with the developer; the PR uses `Refs`. Moves to the project-invites ticket.
- No Owner/Admin-who-is-not-a-member test for the manage buttons in the UI (API covers it for `admin`).
- Response shapes are M5-internal, not in `packages/contracts` (same ASSUMPTION as #150).
- Figma 6290:40122 is the create-project invite step, not this page; nothing built from it.
- Open questions for owners: Lead approval of partial delivery; should the Remove button show for the viewer's own row? (hidden now).

## 9. Git
- Base branch: main
- Base commit SHA: 201d242a840036b573ea719d859319433a63d6ed
- Implementation branch: 168-project-team-page
- Reviewed implementation commit SHA: 67d4c3046728faa187691f39fe443ca8f3e0f260
- Pushed to origin: yes
- Working tree at handoff: clean (before this file)
- PR: https://github.com/intelli-collective/ChainOps/pull/521 (draft)
- Update after fix round 2 (R168-06): `main` was merged into the branch three times (799734fb, 584ebf46, eb80fcec) instead of a rebase, so the reviewed SHAs above stay valid. The merge-base with `main` is now 9825ffd2 (it was 201d242a when this handoff was written). The only merge conflict was `apps/web/package.json` (the test list); both sides were kept. Latest code commit: 9194c784. `git diff origin/main...HEAD` still lists only this ticket's files (checked in review round 3).

## 10. Instructions for Claude's review
- Review range: `201d242a840036b573ea719d859319433a63d6ed...67d4c3046728faa187691f39fe443ca8f3e0f260`
- Focus first on: project-members.controller.ts and project-members.service.ts (permission check, other-organization project IDs return 404); the sole-PM and archived paths through `MembershipService`; team-screen.tsx hide vs disable.
- Security surfaces touched (A-K): UNAVAILABLE - letters not looked up; touches authorization and membership routes (no auth, signer, sandbox or secrets).
- Documentation consistency check needed: yes - ticket text lists Figma 6290:40122, which is a different screen.
- Commands to re-run: the three test commands in section 7 and `pnpm typecheck`.
- Out of scope, don't review: apps/api/openapi.json and packages/api-client/src/schema.ts (generated), `apps/web/next-env.d.ts`.

## Fix round 1
- Previous reviewed SHA: 67d4c3046728faa187691f39fe443ca8f3e0f260; new reviewed SHA: e456aafb7a31bee11adf1b66768dfec14ce57075 (base unchanged: 201d242a840036b573ea719d859319433a63d6ed; no rebase)
| Finding | What changed | Paths | Evidence |
|---|---|---|---|
| R168-01 | Team tests renumbered to unused IDs AC-M5.5.F03-27 to -34 | apps/api/src/modules/m5-platform/http/project-members.int.spec.ts; apps/web/src/features/m5-platform/team/team.spec.mjs, team-dom.spec.mjs | grep shows each ID only in team tests |
| R168-02 | New test: a user of another organization gets 404 on GET, set-role and remove | project-members.int.spec.ts (AC-M5.5.F03-35) | integration run: 8 tests pass |
| R168-04 | New DOM test for the archived (disabled) view | team-dom.spec.mjs (AC-M5.5.F03-36) | DOM run: 7 tests pass |
- Commands re-run: vitest integration project-members.int.spec.ts PASS (8); team.spec.mjs PASS (4); team-dom.spec.mjs PASS (7); tsc --noEmit (apps/api) PASS; eslint on the changed API spec clean.
- Not fixed: R168-03 (lead approval of partial delivery) belongs to the lead; PR #521 still says "pending".

## Fix round 2
- Reason: the Figma visual check (frame 6290:43464) and a tester's note found UI mismatches. Previous reviewed SHA: e456aafb7a31bee11adf1b66768dfec14ce57075; code since then: merge of main (799734fb, only apps/web/package.json conflicted) and the fix commit 9194c7848ec0da0ac8bdcc8c0270fd7f4a18a3c8.
| Mismatch | What changed | Paths | Evidence |
|---|---|---|---|
| Card fill was #171717, Figma is #202020 | Both cards use --co-bg-card | apps/web/src/features/m5-platform/team/team.module.css | token value read from styles/tokens.css; NOT checked in a browser |
| Project roles card copy, size and colour differ | Figma copy, 16px primary text, "Pending ≠ Active" note; the PM/Developer rule list was removed because it is not in the design and stated rules no document gives | team-screen.tsx, team.module.css | DOM test AC-M5.5.F03-37 |
- Commands run: team-dom.spec.mjs PASS (8); eslint on the team folder clean; tsc --noEmit (apps/web) clean; prettier unchanged.
- OPEN: the "Role permissions →" link in the frame has no target in the docs; it is not drawn. Needs the lead or the designer.
- Not fixed: pending invitations table and its intro line (partial delivery, R168-03). The shell breadcrumb and sidebar highlight were not checked.
