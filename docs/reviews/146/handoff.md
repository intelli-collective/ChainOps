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
