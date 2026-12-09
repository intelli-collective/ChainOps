# Review Handoff - #164 Add organization create and projects list screens

## 1. Phase
- Ticket: #164 / T-M5-016 - feat(m5): add organization create and projects list screens
- Module: M5 Platform & Access (web)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-09

## 2. Objective
Let a user create an organization and see its projects, with the Figma empty state, and feed the shell switcher with real endpoints instead of the dev fixtures.

## 3. Implemented
- `/orgs/new`: name, slug (suggested from the name, editable), optional team size. Slug and validation errors from the API show on their fields; success goes to the org projects page.
- `/orgs/[orgSlug]`: org shell (Projects / People / Integrations / Settings), project cards, search, All/Active filter, empty state, loading and error states.
- "+ New project" and "Create first project" show only for Owner/Admin (ADR-027 r5.1). UX only; the API enforces `project.create`.
- Switcher: `useShellContext` and `ContextSwitcher` now read `GET /api/v1/orgs` and `GET /api/v1/orgs/{slug}/projects`. `stand-in-context.ts` and the dev fixtures are deleted.
- Org pages (`people`, `settings`, `integrations`) moved into the `(org)` route group so they share the org shell. URLs are unchanged.
- Two link builders added to contracts: `links.newOrganization()`, `links.newProject(orgSlug)`.

## 4. Changed files
`git diff --name-status c602dfc...4b64f5a` (26 files)
- `packages/contracts/src/links.ts` (M, lead path)
- `apps/web/package.json` (M: `#m5/orgs`, `#shell/shell-context`, `#shell/org-shell` aliases; test script includes the new spec)
- `apps/web/src/features/m5-platform/orgs/` (A, 8 files: parsers and rules, api calls, hooks, form, screen, css, spec)
- `apps/web/src/shell/` (M: app-shell, sidebar, context-switcher, use-shell-context, navigation, shell-context.spec; A: org-shell, shell-context; D: stand-in-context)
- `apps/web/src/app/orgs/new/page.tsx` (M), `apps/web/src/app/orgs/[orgSlug]/(org)/` (A layout, page; R people, settings, integrations), `apps/web/src/app/orgs/[orgSlug]/page.tsx` (D), `.../projects/[projectId]/layout.tsx` (M)

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - thin pages, features folder, typed client
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md - r5.1 hide actions a role can never perform
- docs/predev/04-Contracts/Permission-Catalogue.md - `project.create` is Owner/Admin
- Requirements: M5.3.F01, M5.3.F02 (`docs/requirements/02-Modules/M5-Platform-and-Access/Acceptance-Criteria.md`)
- Figma (file WS4Vdr0VXtoBYKx1FatKyX, finalized nodes via `Finalized-Frame-Crosswalk-2026-12-01.csv`): 6290:39906, 6290:39941, 6290:39971
- Not approved / open: see section 8.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Match the Figma organization and projects frames | Partially met | Mocked-API render in Edge compared to 6290:39906/39941/39971; layout, labels, empty state match. Repository/Network/Pipeline rows and the public top bar are not built (section 8). Not an automated test. |
| Empty state when no projects | Met | `[AC-M5.3.F02] an empty project list parses` (orgs.spec.mjs); visual check of the empty frame |
| Replace the shell switcher stand-in hook with real endpoints | Met | `shell-context.spec.mjs` (3 tests); `stand-in-context.ts` deleted; no `standIn` references remain |
| M5.3.F01 duplicate slug refused | Partially met | Server error shown on the slug field in the mocked render; the refusal itself is #144's `orgs.int.spec.ts`, not re-run |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/web typecheck` | web | PASS | also ran in the commit hook |
| `pnpm --filter @chainops/web lint` | web | PASS | |
| `node --test src/shell/*.spec.mjs src/features/m5-platform/orgs/*.spec.mjs` (in apps/web) | new + shell specs | PASS | 15 of 15 |
| `node --import ./src/components/register-test-modules.mjs --test src/components/*.spec.mjs src/lib/**/*.spec.mjs` | shared web specs | PASS | 60 of 60 |
| `pnpm --filter @chainops/web test` | web | FAIL | `[#91] drift check detects edited output without overwriting it` in `src/styles/tokens.spec.mjs`. Fails the same on clean `main`. The `&&` chain stops there, so the groups above were run separately. |
| `pnpm --filter @chainops/web build` | routes compile | PASS | |
| `pnpm --filter @chainops/contracts test` | links.spec | PARTIAL | 472 pass, 141 fail in `AC-T-P-006-01` (same 141 on clean `main`); the two new `links.*` tests pass |
- Coverage: UNAVAILABLE - the web test runner prints none.
- Not run, and why: `pnpm test:e2e` (needs the Compose stack and a session; sign-in is still a placeholder); `pnpm test:int` (no API change).
- Test limitations: components are verified by a mocked-API browser render (Edge, throwaway script, not committed), not a committed test. The parsers and filters are unit tested.

## 8. Known limitations and unfinished items
- Response types are parsed locally in `orgs.ts` because the generated api-client has no response types for the #144 routes (decision: local parse, ASSUMPTION). If the API shape changes, the screen shows its error state.
- Project cards show Framework only. Repository, Network and Pipeline rows (Figma) are M1/M2 data, not in the M5 list. Follow-up needed once those facades exist.
- The Figma org-setup frame has the public top bar; the page here is the form only.
- No dev fixtures: project pages need a real session; sign-in UI does not exist yet, so a 401 redirects to the placeholder `/sign-in`.
- Header bell, profile deck and notification dot are unchanged placeholders (other tickets).
- Web changes are one commit, not several: the pre-commit hook typechecks the whole tree, and the shell refactor and new screens depend on each other.
- Open questions for owners: (1) lead to confirm the two new `links.*` builders (R4, contracts is a lead path). (2) Owner to confirm hiding project-creation actions by the `role` returned in the org response (no org-level permission endpoint exists).

## 9. Git
- Base branch: main
- Base commit SHA: c602dfce760721c67d02ec706a1b1167ab05e688
- Implementation branch: 164-org-create-projects-list
- Reviewed implementation commit SHA: 4b64f5abf3f67eec701f3114a199453964fdd4e0
- Pushed to origin: yes
- Working tree at handoff: clean except this handoff file
- PR: https://github.com/intelli-collective/ChainOps/pull/395 (draft)

## 10. Instructions for Claude's review
- Review range: `c602dfc...4b64f5a`
- Focus first on: `orgs.ts` parsers (no unchecked cast), `create-organization-form.tsx` error mapping and double-submit guard, `context-switcher.tsx` (the org list filters by name only), the `(org)` route move not changing URLs, `canCreateProject` used only for display.
- Security surfaces touched (A-K): none directly. UI only; no permission, session, cookie or validation change. The 401 redirect in `lib/api/client.ts` is unchanged.
- Documentation consistency check needed: no.
- Commands to re-run: web typecheck, lint, the two `node --test` groups, `pnpm --filter @chainops/web build`.
- Out of scope, don't review: the `tokens.spec.mjs` and `AC-T-P-006-01` failures (already on `main`), `apps/web/src/styles/README.md` (still mentions the old fixtures; a docs follow-up).

## Fix round 1
- Previous reviewed SHA: 4b64f5abf3f67eec701f3114a199453964fdd4e0. New reviewed SHA: e5d5222459e95f18dda293dbf342f9296cb3e458 (a `fixup!` commit; it will be autosquashed into 4b64f5a before the PR is marked ready, which changes the SHAs, so a `git range-diff` will be needed then). Delta: `git diff 4b64f5a..e5d5222`.

| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R164-01 | Render tests for the empty state per role, hidden create actions for Member, card links, escaped text, and the form's fields. They fail when `canCreateProject` is mutated to `true` (2 of 5 fail). | `apps/web/src/features/m5-platform/orgs/orgs-screens.spec.mjs`, `test-stubs.mjs`, `apps/web/package.json` (test script) | `node --import ./src/components/register-test-modules.mjs --test src/features/m5-platform/orgs/orgs-screens.spec.mjs`: 5 pass |
| R164-03 | `Retry-After` now passed to `ErrorDisplay` | `create-organization-form.tsx` | typecheck, lint |
| R164-04 | Local name/slug errors clear when the field changes | `create-organization-form.tsx` | typecheck, lint |
| R164-06 | README sentence about the switcher fixtures updated | `apps/web/src/styles/README.md` | read |
| R164-05 | Not changed: the file count in section 4 should read 27, and the PR size stays as is. Owner to accept or split. | - | - |
| R164-02 | Not a code change: needs the lead's approval on the PR. | - | - |

- Not covered by a render test: the form's server-error mapping and the pending/disabled state (need interaction). Still read-in-code and developer-render only.
- Commands re-run: web typecheck PASS; `eslint .` PASS; `node --test src/shell/*.spec.mjs src/features/m5-platform/orgs/orgs.spec.mjs` 15/15; the `register-test-modules` group (now with the new spec) 65/65.

## Rebase note (autosquash before the PR)
- The `fixup!` commit was squashed into the implementation commit. Base is unchanged (`c602dfc`, `origin/main` had not moved).
- Reviewed implementation commit is now `a756781b5227e8d07194f567937204579dd87e63` (was `4b64f5a` + fixup `e5d5222`). Its tree is identical to `e5d5222`.
- Range for the current code: `c602dfc...a756781`. Old to new: `git range-diff c602dfc..e5d5222 c602dfc..a756781`.

## Rebase note 2 (CI lint fix squashed)
- A Prettier fix for `orgs.spec.mjs` (CI `lint`) was squashed into the implementation commit. Base unchanged (`c602dfc`).
- Reviewed implementation commit is now `c676bbb0def8f3556f8b955a65afdf54077b63ea`. Range: `c602dfc...c676bbb`. Same code as the earlier reviewed commit plus the formatting change only.
