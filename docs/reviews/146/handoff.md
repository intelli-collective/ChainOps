# Review Handoff - #146 feat(m5): add notification bell and inbox screen

## 1. Phase
- Ticket: #146 / T-M5-018 - feat(m5): add notification bell and inbox screen (**backend part only**, see §8)
- Module: M5 Platform & Access
- Developer: Fazreen Fathima
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-07

## 2. Objective
Give the signed-in user their own in-app inbox through the API: the newest notifications with an unread count (for the bell, polled every 30 s), and opening one marks it read. The bell and `/notifications` page wait for T-P-024 (#136).

## 3. Implemented
- `GET /api/v1/notifications?limit=` → `{ items, nextCursor: null, unreadCount }`, caller's rows only, newest first (ties by id), `limit` 1–100 default 25
- `POST /api/v1/notifications/{id}/read` → 204; keeps the first `read_at`; unknown, malformed or another user's id → 404 `PLATFORM_NOT_FOUND`
- Both routes `@Requires('account.self')`; the service checks it through `can()` (K1, K2)
- Index `notifications_recipient_user_id_created_at_idx` on `(recipient_user_id, created_at desc, id desc)` + migration 0018
- Regenerated `openapi.json` and `packages/api-client/src/schema.ts` (output of `pnpm openapi:generate`)

## 4. Changed files
```
A apps/api/db/migrations/0018_m5_notifications_inbox_index.sql
A apps/api/db/migrations/meta/0018_snapshot.json          (generated)
M apps/api/db/migrations/meta/_journal.json                (generated)
M apps/api/openapi.json                                    (generated)
A apps/api/src/modules/m5-platform/application/notification-inbox.service.ts
A apps/api/src/modules/m5-platform/application/notification-inbox.service.spec.ts
A apps/api/src/modules/m5-platform/http/notifications.controller.ts
A apps/api/src/modules/m5-platform/http/notifications.schema.ts
A apps/api/src/modules/m5-platform/http/notifications.int.spec.ts
M apps/api/src/modules/m5-platform/infra/notifications.repository.ts
M apps/api/src/modules/m5-platform/infra/tables/notifications.table.ts
M apps/api/src/modules/m5-platform/infra/tables/notifications.table.spec.ts
M apps/api/src/modules/m5-platform/platform-access.http.module.ts
M packages/api-client/src/schema.ts                        (generated)
```

## 5. Approved references
- docs/predev/04-Contracts/Permission-Catalogue.md - row 34 `account.self` (own notifications: list, mark read; K1, K2)
- docs/predev/04-Contracts/Error-Codes.md - `PLATFORM_NOT_FOUND`, `M5_EMAIL_NOT_VERIFIED`
- docs/predev/03-Shared-Data/Shared-Tables.md - T-11 (`read_at` only mutable field; recipient reads through M5 inbox API)
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - rule 9 (bell polls 30 s)
- docs/predev/01-Decisions/ADR/ADR-028-audit-and-notification-catalogue.md - rule 5 (M5 stores read state; no read audit)
- docs/predev/02-Platform/API-Conventions.md - API-01, API-06, API-13, API-15, API-17, API-18
- docs/predev/07-Development-Plan/Deferred-Decisions/M5.md - LATER-M5-008 recommended option (opening marks read, newest first)
- Requirements: FR-M5-076, FR-M5-078; M5.7.F02 (docs/requirements/02-Modules/M5-Platform-and-Access/Submodules/Notifications/README.md)
- Not approved / open: LATER-M5-008 is a recommended starting option, not a decision; see §8 open questions

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-T-M5-018-01 Match the Figma notification frames | Not met | UI part not built (blocked by #136) |
| AC-T-M5-018-02 Opening a notification marks it read | Partially met | API done: `notifications.int.spec.ts` "[AC-T-M5-018-02] opening a notification marks it read…", "…keeps the first read time"; UI call pending |
| AC-T-M5-018-03 Link opens the right resource | Not verified | API returns the stored `link` (built by producers with `links.ts`); navigation is UI work |
| M5.7.F02 "Recipient sees only their own inbox records" | Met | "[AC-M5.7.F02] lists only the caller's own rows…", "[API-06] another user's notification is 404…" |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `npx vitest run --project unit` (apps/api) | all API unit tests | PASS | 47 files, 357 tests |
| `npx vitest run --project integration src/modules/m5-platform` (apps/api) | M5 integration, real PostgreSQL | PASS | 21 files, 239 tests (incl. 10 new inbox tests) |
| `tsc --noEmit -p tsconfig.json` (apps/api) | typecheck | PASS | also run by the pre-commit hook (turbo typecheck, all packages) |
| `eslint` + `prettier --check` on changed files | lint/format | PASS | pre-commit hook |
| `pnpm openapi:generate` | OpenAPI + client | PASS | output committed in a384830 |
- Coverage: UNAVAILABLE - not run with coverage
- Not run, and why: `pnpm test:e2e` - no UI in this phase; full-repo `pnpm test:int` - only M5 touched
- Test limitations: local Node 24.22.1 (engine wants 24.23.0, warning only)

## 8. Known limitations and unfinished items
- Bell (`apps/web/src/shell/notification-bell*`) and `/notifications` page not built: blocked by T-P-024 (#136, polling hook / query client). Developer decision: backend now, UI after #136 merges, same ticket.
- `nextCursor` always `null`; cursor paging, filters, mark-all-read → T-M5-041 (#172).
- No `ETag`/304 on the polled GET (ADR-003 rule 9 expects it); the platform has no ETag support yet.
- Response types are M5-internal (`notifications.controller.ts`), as in `orgs.controller.ts`; not in `packages/contracts`.
- Open questions for owners:
  1. M5 owner: `account.self` is checked with `ACCOUNT_SCOPE_ORGANIZATION_ID` (nil UUID) and resource type `member`, because `CallContext`/`Resource` require an organization and `ResourceType` has no `user`. `can()` ignores both for account-scope actions. Acceptable, or should the contract offer an account-scope form?
  2. Lead: migration 0018 adds an index to shared table T-11 (pre-announced in `notifications.table.ts` for #146).
  3. Lead/platform: ETag support for polled endpoints, and where it lives.

## 9. Git
- Base branch: main
- Base commit SHA: 3136a93293321d060c205b961509c20352ec2b4c
- Implementation branch: 146-notification-bell-inbox-screen
- Reviewed implementation commit SHA: a384830c8116f63ed67930401f2efcf9ad0ee2be
- Pushed to origin: no at handoff; yes after the review
- Working tree at handoff: clean (only this handoff, committed separately)
- PR: https://github.com/intelli-collective/ChainOps/pull/380 (draft; opened after the review)

## 10. Instructions for Claude's review
- Review range: `3136a93...a384830`
- Focus first on: `application/notification-inbox.service.ts` (permission call with the nil org), `infra/notifications.repository.ts` (`markReadInTx` recipient scoping and `coalesce`), `http/notifications.controller.ts` (`@Requires`, 204, query schema)
- Security surfaces touched (A-K): permissions/authorization (route guard and `can()` use); no secrets, signer, sandbox or webhook changes
- Documentation consistency check needed: yes - nil-org `CallContext` for account-scope actions vs contracts.d.ts `CallContext`
- Commands to re-run: `npx vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts`, `npx vitest run --project unit src/modules/m5-platform`
- Out of scope, don't review: `apps/api/db/migrations/meta/*`, `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (generated)

## Fix round 1
- Previous reviewed SHA: a384830c8116f63ed67930401f2efcf9ad0ee2be; new reviewed SHA: 273b785840b8bc82bfe48759017d0f173055c637
- Base unchanged (3136a93); no rebase. The fix is a `fixup!` of 7624d29, to be autosquashed before the PR is marked ready (that rebase will change the SHAs).

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R146-02 | Added a notification on an archived project (user `carol`); list shows it and mark-read returns 204 and clears the unread count | apps/api/src/modules/m5-platform/http/notifications.int.spec.ts | "[TST-09] a notification on an archived project can still be listed and marked read" |

| Command | Result |
|---|---|
| `npx vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts` (apps/api) | PASS (11 tests) |
| pre-commit hook (prettier, eslint, turbo typecheck) | PASS |

- Not fixed: R146-01, R146-04 (M5 owner decision), R146-03 (lead to confirm) - open questions, no code change in this round.

---

# Review Handoff - #146, UI phase (bell, popup, inbox, demo seed)

Second phase of #146 / C-01 (demo ticket TM2). The sections above are the backend phase (merged in PR #380); do not re-review them. History note: an earlier review round 3 and 4 in `review.md` reviewed this phase before it was squashed; their SHAs (c310ad6, dc80dcf) no longer exist, see "Rebase" below.

## 1. Phase
- Ticket: #146 / C-01 (was T-M5-018 UI part) - notification bell and inbox. Module: M5 Platform & Access (TM2). Size M
- Developer: Fazreen Fathima. Tool: Claude Code (Sonnet 5.5). Date: 2026-12-13

## 2. Objective
As a member I can see my notifications and mark them read: the bell shows the unread count, the popup and the `/notifications` inbox list them, and opening one marks it read and follows its link.

## 3. Implemented
- Web feature `apps/web/src/features/m5-platform/notifications/`: parser (`notifications.ts`), API calls (`notifications-api.ts`), polled hook every 30 s plus mark-read mutation (`use-notifications.ts`), bell with popup (`notification-bell.tsx`), inbox screen (`notification-inbox-screen.tsx`)
- Shell: the disabled bell in `shell/header.tsx` is replaced by `NotificationBell`; new `shell/account-shell.tsx` and `app/notifications/layout.tsx` (header + bell, no sidebar); `app/notifications/page.tsx` is a thin page
- Demo seed: M5-owned extension `apps/api/test/support/m5/demo-seed-notifications.ts` (4 rows for the seeded developer, 3 unread), wired in `apps/api/scripts/demo-seed/main.ts`; `demoOrgSlug` exported from `demo-seed.ts`
- No API, contract, shared-table, enum or migration change. The generated api-client has no response types for these routes, so the web parses them itself (ASSUMPTION in `notifications.ts`)

## 4. Changed files
`git diff --name-status 6afc260...f7d6c13` (20 files, +1566/-27; about 560 lines are tests and 235 are CSS):
```
M apps/api/scripts/demo-seed/main.ts
M apps/api/test/demo-seed.int.spec.ts
A apps/api/test/support/m5/demo-seed-notifications.ts
M apps/api/test/support/m5/demo-seed.ts
M apps/web/package.json                      (import alias, test script)
A apps/web/src/app/notifications/layout.tsx
M apps/web/src/app/notifications/page.tsx
A apps/web/src/features/m5-platform/notifications/{index,notifications,notifications-api,use-notifications}.ts
A apps/web/src/features/m5-platform/notifications/{notification-bell,notification-inbox-screen}.tsx
A apps/web/src/features/m5-platform/notifications/notifications.module.css
A apps/web/src/features/m5-platform/notifications/{notifications.spec,notifications-dom.spec,test-api-stub}.mjs
A apps/web/src/shell/account-shell.tsx
M apps/web/src/shell/header.tsx
M apps/web/src/shell/shell.module.css
```

## 5. Approved references
- Ticket C-01 in docs/predev/07-Development-Plan/redesign-2026-12/ChainOps-Demo-Tickets.md (outcome, "How to test", Figma 6290:40484 and popup 6290:44563)
- docs/predev/01-Decisions/ADR/ADR-003-frontend-nextjs.md - rule 9 (30 s poll), rule 8 (links from `links.ts`), rule 6 (route `/notifications`)
- docs/predev/01-Decisions/ADR/ADR-028-audit-and-notification-catalogue.md - rule 7 (type catalogue), no audit for reading
- docs/predev/04-Contracts/Permission-Catalogue.md row 34 `account.self` (API side, unchanged)
- Requirements: M5.7.F01, M5.7.F02; FR-M5-076, FR-M5-078
- Not approved / open: the `AccountShell` for `/notifications` (ADR-003 r6 gives the route no shell); the Figma deviations in section 8; LATER-M5-008 is still a recommended option

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| C-01 1: seeded developer's bell shows the unread count | Met | live run: "Notifications, 3 unread"; `[AC-M5.7.F01] gives the seeded developer three unread…` (integration); `…the bell shows the unread count from the API` (jsdom) |
| C-01 2: open one, it is marked read, count drops | Met | live run 3 to 2 after opening "Review run: Approval requested"; jsdom popup and inbox click tests; integration `opening one marks it read…` |
| C-01 3: another user cannot read it (404) | Met | integration: `pm` POST on the developer's row returns 404; backend suite |
| C-01 4: API down gives an error state | Met | jsdom: bell popup message, inbox error panel with retry, malformed body, failed refresh keeps the list (`[R146-05]`) |
| #146: match the Figma notification frames | Met with deviations (section 8) | live screenshots compared by eye with 6290:40484 and 6290:44563; not measured pixel by pixel |
| #146: opening a notification marks it read | Met | tests above; an already-read row sends no request |
| #146: link opens the right resource | Met at route level | `href` equals the stored link; destination pages (approvals/128, build/runs/127, deployments/<id>) exist but are still placeholders, and the seeded run/deployment ids have no records (M1/M2 screens) |

## 7. Verification (all run on the rebased head f7d6c13)
| Command | Scope | Result | Notes |
|---|---|---|---|
| `node --test src/shell/*.spec.mjs … notifications.spec.mjs …` (apps/web, first half of `pnpm test` without `tokens:check`) | web rule specs | PASS | 54 tests |
| `node --import ./src/components/register-test-modules.mjs --test …` (apps/web, second half of `pnpm test`) | web render and jsdom specs | PASS | 112 tests, 18 in `notifications-dom.spec.mjs` |
| `pnpm typecheck`, `pnpm exec eslint .` (apps/web) | types, lint | PASS | needed `pnpm --filter @chainops/api-client build` first (stale `dist` after the rebase) |
| `pnpm typecheck`, eslint on changed API files (apps/api) | types, lint | PASS | |
| `vitest run --project integration test/demo-seed.int.spec.ts` (apps/api) | seed on real PostgreSQL + API | PASS | 24 tests, 3 new `[#146]` |
| `vitest run --project unit test/demo-seed.spec.ts` (apps/api) | seed launcher | PASS | 37 tests |
| Live run: `pnpm dev`, `pnpm db:seed:demo`, Edge via Playwright (script outside the repo) | C-01 steps 1, 2 and the popup/inbox/mobile screens | PASS | see review.md round 4 |
- Coverage: UNAVAILABLE - not run with coverage
- Not run, and why: `pnpm test:e2e` (no Playwright spec written for these screens); full `pnpm test:int` (only the seed spec touched)
- Test limitations: `pnpm --filter @chainops/web test` as one command stops at `tokens.spec.mjs` "#91 drift check", which also fails on clean `main` (Windows path bug `C:\C:\`), so the two halves were run by hand. The dev web container did not pick up edits made after start (Windows bind mount), it was restarted before the visual check. Node 24.22.1 locally (engine wants 24.23.0, warning only)

## 8. Known limitations and unfinished items
- Left out of the Figma frames, all T-M5-041 or no data: "Mark all read", All/Unread tabs, inbox filter chip, per-row "..." menu, breadcrumb, project name on rows (the list API returns only the project id). Marked ASSUMPTION in code.
- `/notifications` has no organization context; `AccountShell` gives it a header with the bell and a "Back to <first organization>" link, no sidebar.
- No `ETag`/304 yet (platform), so every poll is a full 200. No timer test for the popup's once-a-minute time refresh.
- Open questions for owners: (1) M5 owner/lead: accept the Figma deviations and the `AccountShell`; (2) carried over from the backend phase: R146-01, R146-03, R146-04 in `review.md`.

## 9. Git
- Base branch: main. Base commit SHA: 6afc260fd2e6c13d012f74588b318ad836923474
- Implementation branch: 146-notification-bell-ui
- Reviewed implementation commit SHA: f7d6c135824c55f80fd1c7c551668d2596661b05
- Pushed to origin: yes, with the handoff commit on top (code unchanged after f7d6c13)
- Working tree at handoff: only `docs/reviews/146/*` changes
- PR: see the PR for this branch (draft)
- Rebase: the 5 earlier commits (1eaec5c, c310ad6 and three `fixup!`, head dc80dcf on base 2f240ae) were autosquashed onto 6afc260 into ed3a71f and f7d6c13. One conflict, `apps/web/package.json` (the `test` script and import aliases; M1's `github` entries kept, notifications entries added). `git range-diff 2f240ae..dc80dcf 6afc260..f7d6c13` shows only that merge and the fixups folded in.

## 10. Instructions for Claude's review
- Review range: `6afc260...f7d6c13`
- Focus first on: `notification-inbox-screen.tsx` (error vs stale data), `use-notifications.ts` (cache update, `onMutate` cancel), `notifications.ts` (`safeLink`, parser), `account-shell.tsx`, `demo-seed-notifications.ts` (inspect treats `read_at` as free, any other change as conflict)
- Security surfaces touched (A-K): none beyond client-side link safety (`safeLink`); no API, permission, contract or table change
- Documentation consistency check needed: yes - `/notifications` route with no shell (ADR-003 r6) and the Figma deviations
- Commands to re-run: the two web node commands above, `vitest run --project integration test/demo-seed.int.spec.ts`, and `pnpm dev` + `pnpm db:seed:demo` for the visual check (sign in as `dev1@chainops.example`)
- Out of scope, don't review: backend files of the first phase (sections 1-10 above), `apps/web/src/features/m1-pipeline`

## Test steps for the non-author (DoD A19)
1. `pnpm dev`, then `pnpm db:seed:demo` (hidden password prompt), open http://localhost:3000/sign-in and sign in as `dev1@chainops.example`.
2. Open ChainOps Team. The bell shows 3. Open it: four rows, "3 new".
3. Click "Approval requested": you land on the approvals page for run 128 and the bell shows 2.
4. Open "View all notifications": four rows, two unread rings, newest first. Opening another unread row drops the count again.
5. Another user (for example `pm@chainops.example`) sees no notifications and cannot read these (404 on `POST /api/v1/notifications/{id}/read`).
6. Stop the API container, wait up to 30 s with the inbox open: the list stays with "Could not refresh notifications"; on a fresh load of the page you get the error panel with "Try again".
