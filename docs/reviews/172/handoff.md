# Review handoff — #172 (P-56: clear and filter my inbox)

## Metadata

- **Issue:** #172
- **Branch:** `172-clear-and-filter-inbox`
- **Base SHA:** `301bf398afef1fc50f9ebff6f0a61495a022b917`
- **Reviewed SHA:** `6d74d547b7a4828945cb8295166a551348d1a4d1`
- **Commits:**
  - `4af88e5` `feat(m5): add inbox mark-all-read, unread filter and paging`
  - `09aaaba` `feat(m5): expose inbox filter, cursor and read-all routes`
  - `6d74d54` `feat(m5): add inbox mark all read, unread filter and paging`

## Changed files

- `apps/api/openapi.json`
- `apps/api/src/modules/m5-platform/application/notification-inbox.service.ts`
- `apps/api/src/modules/m5-platform/application/notification-inbox.service.spec.ts`
- `apps/api/src/modules/m5-platform/http/notifications.controller.ts`
- `apps/api/src/modules/m5-platform/http/notifications.int.spec.ts`
- `apps/api/src/modules/m5-platform/http/notifications.schema.ts`
- `apps/api/src/modules/m5-platform/infra/notifications.repository.ts`
- `apps/web/src/features/m5-platform/notifications/notification-inbox-screen.tsx`
- `apps/web/src/features/m5-platform/notifications/notifications-api.ts`
- `apps/web/src/features/m5-platform/notifications/notifications-dom.spec.mjs`
- `apps/web/src/features/m5-platform/notifications/notifications.module.css`
- `apps/web/src/features/m5-platform/notifications/notifications.spec.mjs`
- `apps/web/src/features/m5-platform/notifications/notifications.ts`
- `apps/web/src/features/m5-platform/notifications/use-notifications.ts`
- `packages/api-client/src/schema.ts`

## Summary of changes

- **Backend:**
  - Added keyset cursor pagination (`cursor`, `nextCursor`) and `unreadOnly` filtering to `NotificationsRepository.listForRecipientInTx`, plus `markAllReadInTx(tx, recipientUserId)` scoped to the caller's unread rows.
  - Added cursor encode/decode (`InvalidInboxCursorError` -> 400) and `markAllRead` (`assertAccountSelf`) in `NotificationInboxService`.
  - Updated `GET /api/v1/notifications` (`unreadOnly`, `cursor` query params) and added `POST /api/v1/notifications/read-all` (`@Requires("account.self")`, `@HttpCode(204)`), and regenerated OpenAPI + `@chainops/api-client`.
- **Web:**
  - Added `nextCursor` parsing to `parseNotificationList` and preserved it in `withRead`.
  - Added `fetchInboxNotifications` and `markAllNotificationsRead` in `notifications-api.ts` and `useInboxNotifications` / `useMarkAllNotificationsRead` in `use-notifications.ts`, invalidating `notificationKeys.all` so both the inbox and the bell update on mark-all-read.
  - Added `All notifications` / `Unread` filter controls, `Mark all read` button, and `Pagination` (`Previous page` / `Next page`) to `NotificationInboxScreen`.

## Acceptance criteria & tests

- **Mark all read (scoped to caller, empties bell):**
  - API unit: `[AC-172]` in `notification-inbox.service.spec.ts`
  - API integration: `[AC-172] POST notifications/read-all clears only the caller's unread rows` in `notifications.int.spec.ts`
  - Web DOM: `[AC-172] mark all read calls POST /api/v1/notifications/read-all and empties the bell` in `notifications-dom.spec.mjs`
- **Unread filter:**
  - API integration: `[AC-172] unreadOnly=true returns only unread rows and cursor pages without overlap` in `notifications.int.spec.ts`
  - Web DOM: `[AC-172] unread filter switches query to unreadOnly=true and resets cursor` in `notifications-dom.spec.mjs`
- **Cursor pagination:**
  - API integration: `[AC-172] unreadOnly=true returns only unread rows and cursor pages without overlap` in `notifications.int.spec.ts`
  - Web unit: `[AC-172] parses nextCursor and preserves it on withRead` in `notifications.spec.mjs`
  - Web DOM: `[AC-172] pagination navigates forward and backward using nextCursor` in `notifications-dom.spec.mjs`

## Verification

- `pnpm --filter @chainops/web lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm test`: PASS (`7 successful, 7 total`; `@chainops/api`: 80 test files, 654 tests passed; `@chainops/web`: 184 tests passed, 0 failed)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts`: PASS (1 test file, 13 tests passed)

## Assumptions & open questions

- **ASSUMPTION:** Reused `account.self` from `Permission-Catalogue.md` for `POST /api/v1/notifications/read-all`, matching the existing `GET /api/v1/notifications` and `POST /api/v1/notifications/{id}/read` routes.
- **ASSUMPTION:** `NotificationInboxScreen` omits the Figma breadcrumb because it renders at the account level without a project shell.
- **Not run:** Full `pnpm test:int` across unrelated modules, `pnpm test:e2e`, and `pnpm --filter @chainops/web build`.

## Fix round 1

- **Previous reviewed SHA:** `6d74d547b7a4828945cb8295166a551348d1a4d1`
- **New reviewed SHA:** `dcb90e39fefcd9858811a296f22f5229e1ca88b3`
- **Fixup commits:**
  - `c1d9020` `fixup! feat(m5): add inbox mark-all-read, unread filter and paging` (R172-01)
  - `187475e` `fixup! feat(m5): expose inbox filter, cursor and read-all routes` (R172-02, R172-03, missing int tests)
  - `dcb90e3` `fixup! feat(m5): add inbox mark all read, unread filter and paging` (R172-05)

### Findings addressed

| Finding | Change | Test |
|---|---|---|
| R172-01 | Selected `created_at` at microsecond precision (`to_char(... 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`), carried `createdAt` as string in `InboxCursor`, and compared `(created_at, id) < (c.createdAt::timestamptz, c.id::uuid)` in `notifications.repository.ts` and `notification-inbox.service.ts`. Confirmed `[AC-172] cursor paging does not skip rows with identical microsecond created_at` failed before fix (`expected [] to have a length of 1 but got +0`) and passed after. | `[AC-172] cursor paging does not skip rows with identical microsecond created_at` (`notifications.int.spec.ts`) |
| R172-02 | Seeded dedicated rows inside `[AC-172] unreadOnly=true returns only unread rows and cursor pages without overlap` and cleaned them up in `finally`. Verified passing both in the full file and when run alone with `-t "unreadOnly=true"`. | `[AC-172] unreadOnly=true returns only unread rows and cursor pages without overlap` (`notifications.int.spec.ts`) |
| R172-03 | Updated stale header comments in `notifications.controller.ts` and `notification-inbox.service.ts` to remove `T-M5-041`. | — |
| R172-05 | Reset `cursorStack` in `markAllRead.mutate(undefined, { onSuccess: () => setCursorStack([]) })` in `notification-inbox-screen.tsx`. | `[AC-172] mark all read resets cursorStack back to page 1` (`notifications-dom.spec.mjs`) |
| Missing tests | Added standalone integration tests for `read-all` with zero unread rows and malformed cursor `400`. | `[AC-172] POST notifications/read-all with zero unread rows returns 204 and changes nothing`, `[AC-172] GET notifications with a bad cursor returns 400` (`notifications.int.spec.ts`) |
| Screenshots | Captured `/notifications` in Playwright/Chrome against mocked `/api/v1/notifications*` responses for All, Unread, Page 2, and after Mark all read in `docs/reviews/172/figma/` (`inbox-all.png`, `inbox-unread.png`, `inbox-page-2.png`, `inbox-after-mark-all-read.png`). | — |

### Web test count note

`apps/web/package.json`'s `"test"` script runs two separate `node --test` invocations back-to-back:
1. Pure unit specs (7 files): **73 passed, 0 failed**
2. DOM/component specs with `register-test-modules.mjs` (19 files): **185 passed, 0 failed** (184 before Fix round 1)

Total `@chainops/web` tests: **258 passed, 0 failed**.

### Verification

- `pnpm --filter @chainops/api lint && pnpm --filter @chainops/web lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm test`: PASS (`7 successful, 7 total`):
  - `@chainops/api`: 80 test files, 654 passed
  - `@chainops/web`: 258 passed (73 pure unit + 185 DOM/component)
  - `@chainops/contracts`: 622 passed
  - `@chainops/config`: 24 passed
  - `@chainops/api-client`: 2 passed
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts`: PASS (16 tests passed)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts -t "unreadOnly=true"`: PASS (1 passed, 15 skipped)

### Not done

- R172-04 (`git commit --fixup=reword:` / autosquash): not run per instruction ("Do not squash yourself").
- Full `pnpm test:int` across unrelated modules, `pnpm test:e2e`, and `pnpm --filter @chainops/web build` were not run.
- Screenshots were captured against mocked API responses in Playwright/Chrome rather than a live Compose stack.

## Fix round 2

- **Previous reviewed SHA:** `dcb90e39fefcd9858811a296f22f5229e1ca88b3`
- **New reviewed SHA:** `c8ebb3828390e2316399807b96366428f4ef4c59`
- **Fixup commit:** `c8ebb38` `fixup! feat(m5): add inbox mark-all-read, unread filter and paging` (`Refs #172`)

### Finding addressed

| Finding | Change | Tests |
|---|---|---|
| R172-06 | Replaced the loose `Date.parse`-only check in `decodeInboxCursor` (`apps/api/src/modules/m5-platform/application/notification-inbox.service.ts`) with `CURSOR_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/` plus `!Number.isNaN(Date.parse(parsed.t))`, matching `to_char(... 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')` without changing what the server encodes. Confirmed `[AC-172] GET notifications rejects non-canonical cursor timestamps with 400` failed before the fix (`AssertionError: cursor t=1: expected 500 to be 400`) and passed after. | `[AC-172] decodeInboxCursor accepts canonical microsecond UTC timestamps and rejects malformed ones` (`notification-inbox.service.spec.ts`), `[AC-172] GET notifications rejects non-canonical cursor timestamps with 400` (`notifications.int.spec.ts`) |

### Verification

- `pnpm --filter @chainops/api lint`: PASS
- `pnpm typecheck`: PASS (`7 successful, 7 total`)
- `pnpm --filter @chainops/api exec vitest run --project unit src/modules/m5-platform/application/notification-inbox.service.spec.ts`: PASS (1 test file, 6 tests passed)
- `pnpm --filter @chainops/api exec vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts`: PASS (1 test file, 17 tests passed)


