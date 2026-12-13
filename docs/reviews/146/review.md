# Claude Review - #146 feat(m5): add notification bell and inbox screen (backend phase)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/146/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: 3136a93...a384830 (branch 146-notification-bell-inbox-screen, PR none)
- Revision check: handoff matches the code (merge-base = 3136a93; changed files match §4; a384830..HEAD adds only docs/reviews/146/handoff.md; no AI trailers; 3 Conventional commits with `Refs #146`)
- Reviewer: Claude (Sonnet 5.5), 2026-12-07. Note: same tool session that wrote the code; a human M5 review remains required (ADR-030 r5)
- Skills applied: code-review + security-deployment-review (permissions only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - both endpoints meet the backend scope with owner-only reads, `account.self` (K1/K2) enforced and ID-swap → 404 tested; four Low items and two UI ACs remain open.
Blocking items: none for this phase. Not waived: AC-T-M5-018-01 and -03 are outside this phase (developer decision, 2026-12-07) and stay open on #146; the PR must use `Refs #146`, not `Closes #146`.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R146-01 | Low | apps/api/src/modules/m5-platform/infra/notifications.repository.ts:35 | The list returns every row for the recipient, including rows from an organization they left or that was deleted, or a deleted project; title/body stay visible. M5.7.F02 field 26 leaves "resource access on delivery versus click" unresolved, so this is not a defect against an approved rule. | M5 owner to decide (LATER-M5-008); if filtered, join current memberships in the inbox query. | POSSIBLE | Open - owner M5 |
| R146-02 | Low | apps/api/src/modules/m5-platform/http/notifications.int.spec.ts | No test with a notification on an archived project (DoD archived-project test). `account.self` does not mutate a project, so list/mark-read should still work; untested. | Add one archived-project row and assert list + mark-read succeed. | CONFIRMED | Open - developer |
| R146-03 | Low | apps/api/src/modules/m5-platform/infra/notifications.repository.ts:35-62 | Inbox reads are scoped by `recipient_user_id`, not by `projectId`/`orgId` as API-05 / ADR-020 rule 7 describe. Precedent: `OrganizationsRepository.listForUserInTx` (own-account reads). | Record in the PR as an account-scope exception; lead to confirm. | CONFIRMED | Open - lead |
| R146-04 | Low | apps/api/src/modules/m5-platform/application/notification-inbox.service.ts:27 | `ACCOUNT_SCOPE_ORGANIZATION_ID` (nil UUID) fills `CallContext.organizationId`, which contracts.d.ts defines as the actor's organization. Safe today (`permissions.policy.ts:73` returns before scope checks; int spec proves a verified user passes), but a later `can()` change that logs or audits ctx would carry a fake org. Already raised as OPEN in the handoff. | M5 owner to accept, or lead to add an account-scope form to C-001. | CONFIRMED | Open - owner M5 / lead |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-T-M5-018-01 Figma frames | Not met | Not in this phase (UI) | blocked by #136 |
| AC-T-M5-018-02 Opening marks read | Partially met | Met for API | int spec "[AC-T-M5-018-02]" ×2, re-run PASS |
| AC-T-M5-018-03 Link opens right resource | Not verified | Not in this phase (UI) | API returns stored `link` unchanged (controller `toNotification`) |
| M5.7.F02 own records only | Met | Met | "[AC-M5.7.F02] lists only…", "[API-06] another user's…", repository `where` on recipient |
| FR-M5-076 unread count | - | Met (API) | `unreadCount` + "[API-15] limit trims…" |
| FR-M5-078 per-recipient read state | - | Met | `markReadInTx` with `coalesce`, "keeps the first read time" |
| Permission-Catalogue row 34 `account.self` | - | Met | `@Requires('account.self')` on both routes; K2 tests 403 `M5_EMAIL_NOT_VERIFIED` |
Not counted as requirements: LATER-M5-008 recommended option (opening marks read; newest first) - used, still a proposal.

## 7. Security observations
- Authorization (ADR-020): both routes carry exactly one `@Requires`; the service calls `assertCan` through the C-001 facade before any query; denial stops before DB work (unit "a denied permission stops…").
- Tenant isolation (API-06): mark-read filters by `id AND recipient_user_id`; another user's id, unknown and malformed ids all return the same 404 `PLATFORM_NOT_FOUND`. List filters by recipient only. No client-supplied user ID (BE-20).
- CSRF: POST passes the global CsrfGuard (tests send `sec-fetch-site: same-origin`). No secrets, signer, sandbox, webhook or key surfaces touched. Test password is a placeholder (TST-07).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `npx vitest run --project integration src/modules/m5-platform/http/notifications.int.spec.ts` | PASS (10) | PASS (10 tests) |
| `npx vitest run --project unit src/modules/m5-platform` | PASS | PASS (19 files, 244 tests) |
| `npx vitest run --project unit` (all API) | PASS (357) | not re-run |
| M5 integration suite | PASS (239) | not re-run |
- Quality: real PostgreSQL and the full Nest pipeline; negative cases for 401, 403 (K2), 404 (swap/unknown/malformed), 400 (limit bounds, unknown param); idempotent mark-read checked.
- Missing tests: archived-project row (R146-02).

## 9. Unverified items
- OpenAPI drift check passing in CI: regenerated locally; verify with the PR's CI run.
- Migration 0018 on a populated table: `CREATE INDEX` (not `CONCURRENTLY`) locks writes briefly; fine at current size, verify if the table is large at release.

---

## Review round 2 - 2026-12-07
- Previous reviewed SHA: a384830; new reviewed SHA: 273b785; delta reviewed: a384830..273b785 (code: `notifications.int.spec.ts` only; the rest is docs/reviews/146). Base unchanged (3136a93); 273b785..HEAD adds only handoff.md.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R146-01 | Open - owner M5 | Not fixed (open question, no code change expected this round) | handoff Fix round 1 |
| R146-02 | Open - developer | Fixed and verified | "[TST-09] a notification on an archived project can still be listed and marked read"; reviewer re-run of `notifications.int.spec.ts`: PASS (11 tests) |
| R146-03 | Open - lead | Not fixed (lead to confirm) | handoff Fix round 1 |
| R146-04 | Open - owner M5 / lead | Not fixed (owner/lead decision) | handoff Fix round 1 |

- New findings: none. Test cleanup now deletes every project of the test-only organization, which also removes the archived one.
- Note: the fix is a `fixup!` commit; autosquash before "ready for review" changes the SHAs, so the next round must use `git range-diff`.
- Status of the PR: kept as draft until #136 merges; the bell and inbox UI land on this branch, then the body switches to `Closes #146` (the `pr-body` check fails until then, by developer decision 2026-12-07).
- Decision: **PASS WITH WARNINGS** - backend phase complete; R146-01, -03, -04 remain open with their owners; AC-T-M5-018-01 and -03 stay open for the UI phase.

---

## Review round 3 - UI phase (bell, popup, inbox, demo seed) - 2026-12-13
- Handoff: none for this phase (the existing `handoff.md` covers the backend phase). Reviewed as a plain diff against the ticket (`ChainOps-Demo-Tickets.md` C-01) and DoD A19-A22. Size M normally needs a handoff (ADR-031); see R146-10.
- Review range: 2f240ae...c310ad6 (branch `146-notification-bell-ui`, PR none). Merge-base of `origin/main` and HEAD = 2f240ae. Commits: 1eaec5c (web), c310ad6 (seed). Both Conventional with `Refs #146`; no AI trailers (`git log --format=%B | grep -i co-authored-by`: none); no `.skip`/`.only`; no secrets.
- Reviewer: Claude (Sonnet 5.5). Note: same tool session that wrote the code; a human M5 review and the non-author run of the test steps (DoD A19) remain required.
- Skills applied: code-review + documentation-consistency. No security surface changed (no API, permission, contract or table change); the only security-relevant client rule is open-redirect safety for `link`, checked below.

### Decision
**FAIL** - no Critical or High code defect, but the required acceptance line "Match the Figma notification frames" is **Not verified**: the screens were never opened in a browser or compared with frames 6290:40484 / 6290:44563. That is a required line and the rule is that "Not verified" fails a phase.
Blocking: R146-11 (visual verification). Not blocking, but fix before the PR is marked ready: R146-05. Others are Low.

### Findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R146-05 | Medium | apps/web/src/features/m5-platform/notifications/notification-inbox-screen.tsx:70 | `if (error \|\| !data)` shows the error panel whenever the last fetch failed, even with a good list in cache. `usePolling` sets `retry: false`, so one failed 30 s poll (503, network blip) replaces the whole inbox with "could not be loaded" until the next success. The bell handles it correctly (`isError && !data`). | Show the error panel only when `!data`; when `data` exists and `error` is set, keep the list and show a small "could not refresh" notice. Add a DOM test: seed data, make the next GET 503, assert the list stays. | CONFIRMED (trace: TanStack keeps `data` and sets `error` on a failed refetch) | Open - developer |
| R146-06 | Low | apps/web/src/shell/account-shell.tsx:24 | "Back" is `router.back()`. Opened directly (bookmark, new tab, link from e-mail), there is no history entry and the button does nothing or leaves the app. | Replace with a link to a known place (the user's first organization via `useMyOrganizations`, or `/`), or hide Back when `history.length <= 1`. | CONFIRMED | Open - developer |
| R146-07 | Low | notification-bell.tsx:46,121; notification-inbox-screen.tsx:27,95 | A row whose `link` fails `safeLink` is rendered without a link and has no other control, so an unread row of that kind can never be marked read and keeps the badge up. The API builds `link` with the contracts builders, so this is a corrupt-data case only. | Render such a row as a button that marks it read, or mark it read on render of the inbox. Record as accepted if the owner prefers. | CONFIRMED (code path); unlikely in practice | Open - owner M5 |
| R146-08 | Low | apps/web/src/features/m5-platform/notifications/use-notifications.ts:28 | A poll already in flight when a row is opened can return the pre-read count after `setQueryData`, so the badge goes back up (e.g. 2 to 3) until the next poll up to 30 s later. | `await client.cancelQueries({ queryKey })` in `onMutate`. | POSSIBLE (needs a poll in flight at click time) | Open - developer |
| R146-09 | Low | notification-bell.tsx:47 | Popup times ("8 minutes ago") are computed at render with `Date.now()`. A poll that returns identical data does not re-render the popup, so the text goes stale while it stays open. | Tick a `now` state every minute while the popup is open, or accept. | CONFIRMED | Open - developer |
| R146-10 | Low | docs/reviews/146/ | No handoff for the UI phase (ADR-031: required for size M). The old handoff/review describe only the backend phase. | Add a "Fix round"/phase section to `handoff.md` with the real results from section 8 below before marking the PR ready. | CONFIRMED | Open - developer |
| R146-11 | **Blocking** | apps/web (all UI) | "Match the Figma notification frames" never checked visually. Differences are known and intended (see 6), but spacing, type, colours and the popup layout are untested against 6290:40484 / 6290:44563. | Run the stack (`pnpm dev`, `pnpm db:seed:demo`), sign in as the seeded developer, open the bell and `/notifications`, compare with the frames at 1440 px and at a mobile width, and record the result (screenshots) in the handoff. | CONFIRMED (not done) | Open - developer |
| R146-12 | Low | apps/api/test/support/m5/demo-seed-notifications.ts:17 | The org slug `"chainops-team"` is copied from `demo-seed.ts:19` (not exported) and must be kept in step by hand. | Export the slug from `demo-seed.ts` and import it. | CONFIRMED | Open - developer |

Carried over, unchanged and still open with their owners: R146-01, R146-03, R146-04 (backend, not touched by this phase).

### Requirements compliance (UI phase)
| AC / FR / BR | Review result | Evidence |
|---|---|---|
| C-01 test 1: seeded developer sees the unread count on the bell | Met (API + component level) | `[AC-M5.7.F01] gives the seeded developer three unread notifications, newest first` (integration, real PostgreSQL + API); `[AC-M5.7.F01] the bell shows the unread count from the API` (jsdom) |
| C-01 test 2: open one, it is marked read, count drops | Met | integration `opening one marks it read…` (count 3 to 2); jsdom popup and inbox click tests (POST sent with the row id, badge 3 to 2) |
| C-01 test 3: another user cannot read it (404) | Met | integration: `pm` POST on the developer's row returns 404 and `pm` lists no rows; existing backend suite |
| C-01 test 4: API down gives an error state | Met | jsdom `API down: the bell stays usable…`, `API down: the inbox shows an error state with a retry`, malformed body test. See R146-05 for the poll-failure case |
| #146 AC: Match the Figma notification frames | **Not verified** | R146-11. Intended deviations listed below |
| #146 AC: Opening a notification marks it read | Met | tests above; already-read row sends no request (`opening an already read notification sends no request`) |
| #146 AC: Link opens the right resource | Met at route level | `href` equals the stored link (`approvals/128`, `build/runs/127`, `deployments/<id>`); the three destination routes exist in `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/`, but they are still placeholder pages and the seeded run and deployment IDs have no records, so the destination content is not "the right resource" yet (M1/M2 screens) |
| DoD: screen + API + data together | Met | web screens, existing API, seed extension |
| DoD: archived-project, delivered-twice, audit | Not applicable | no mutation of project state; mark-read is idempotent (existing "keeps the first read time" test); ADR-028 lists no audit event for reading a notification |

Intended deviations from Figma (all labelled ASSUMPTION in code; need the owner's OK, not a reviewer decision): no "Mark all read" and no All/Unread tabs (T-M5-041, ticket "Out of scope"); no filter chip, breadcrumb or "..." menu on the inbox; no project name on rows (not in the list API); an `AccountShell` without sidebar because `/notifications` has no organization context (ADR-003 r6 gives the route no shell).

### Security observations
- `safeLink` (notifications.ts) rejects absolute URLs, `//`, `javascript:`, backslashes and control characters before any `href`; tested with seven hostile inputs. Next `Link` receives only app-relative paths.
- No client-supplied user id; the API derives the recipient from the session (unchanged). Cache key carries no account id; relies on the documented full navigation at sign-out (`lib/api/README.md`), which #149 implements.
- Rule checks: R3 (`header.tsx` imports `#m5/notifications`, M5 to M5, ESLint boundaries pass), R4 (no contract, shared table, enum, audit or error-code change; `packages/api-client` untouched), R5 (type values taken from `NOTIFICATION_TYPE_VALUES`, enforced by a test), R7 (no secrets; seed uses no password of its own).
- Seed: runs only inside the existing #193 transaction after the verified baseline; local-profile guards are unchanged; `compose` seed container build compiles (`tsc -p tsconfig.seed-demo.json`: OK).

### Testing assessment
| Command | Result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/web exec node --test src/shell/*.spec.mjs .../notifications.spec.mjs .../orgs.spec.mjs .../wizard.spec.mjs` | PASS (42) | PASS (42) |
| `node --import ./src/components/register-test-modules.mjs --test <component, notifications-dom, orgs-screens, wizard, lib specs>` | PASS (92, includes 13 new DOM tests) | PASS (92) |
| `pnpm --filter @chainops/web typecheck`; `pnpm --filter @chainops/api typecheck` | PASS | PASS |
| `eslint .` (web), `eslint` on the changed API files | PASS | PASS |
| `vitest run --project unit test/demo-seed.spec.ts` (API) | PASS (37) | PASS (37 earlier in the session) |
| `vitest run --project integration test/demo-seed.int.spec.ts` | PASS (24, includes the 3 new `[#146]` tests; confirmed by `-t 146`: 3 passed) | PASS (24) |
| `pnpm --filter @chainops/web test` (as a whole) | FAIL on `tokens.spec.mjs` "#91 drift check" | Same failure on clean `main` (a Windows `C:\C:\` path bug in the test), unrelated to this change; the groups after it do not run because of `&&`, so they were run by hand as above |
- Quality: pure rules, parser refusals, link safety and cache update are unit-tested; the bell and inbox are tested at click level in jsdom against a recording API stub; the seed is tested on real PostgreSQL through the real API. Negative paths: 404 (other user), malformed body, 503, hostile link, empty list, already-read row.
- Missing tests: poll failure with data already cached (R146-05); popup closes on outside click; an in-flight poll racing a mark-read (R146-08); the `AccountShell` and `/notifications` route as rendered by Next (no Playwright test; `pnpm test:e2e` was not run).

### Unverified items
- Visual match to Figma and the mobile layout (R146-11).
- The real 30 s polling cadence and hidden-tab behaviour in a browser; covered only by the existing `polling.spec.mjs` on the shared hook.
- `pnpm test:e2e` and a full `pnpm dev` run of the stack.
- Whether the lead accepts the `AccountShell` for `/notifications`.

---

## Review round 4 - UI phase fixes and live run - 2026-12-13
- Previous reviewed SHA: c310ad6 (round 3 reviewed the range 2f240ae...c310ad6). New head: dc80dcf, which is three `fixup!` commits on top (49f3a94, a0563b0, dc80dcf). The fixups are not yet autosquashed, so SHAs will change; use `git range-diff` on the next round.
- Reviewer: Claude (Sonnet 5.5). Same tool session that wrote the fixes; a human M5 review remains required.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R146-05 | Open - developer | Fixed and verified | Inbox shows the error panel only when `!data`; a failed refresh keeps the list with a "Could not refresh" notice and a retry. Test `[R146-05] a failed refresh keeps the last list on screen with a notice` |
| R146-06 | Open - developer | Fixed and verified | `AccountShell` links to "Back to <first organization>" via `links.orgProjects`, no history use. Test `[R146-06]`; live run: back link `/orgs/chainops-team` |
| R146-07 | Open - owner M5 | Fixed and verified | An unread row without a safe link renders a "Mark as read" button in the inbox and the popup. Two tests `[R146-07]` |
| R146-08 | Open - developer | Fixed and verified | `onMutate` cancels the in-flight list query. Test `[R146-08]` fails when `onMutate` is removed and passes with it (checked both ways) |
| R146-09 | Open - developer | Fixed, not exercised by a test | `now` is refreshed every 60 s while the popup is open and when it is opened. No timer test; the behaviour is a `setInterval` in an effect |
| R146-10 | Open - developer | Not fixed | No handoff for the UI phase yet |
| R146-11 | Blocking | Partly verified (see below) | Live run on the Compose stack with Edge: sign-in as the seeded developer, bell, popup, inbox at 1440 px and 390 px, open a row. Screenshots taken; compared by eye with frames 6290:40484 and 6290:44563 |
| R146-12 | Open - developer | Fixed and verified | `demoOrgSlug` is exported from `test/support/m5/demo-seed.ts` and imported by the notifications seed; seed integration tests pass (24) |

### Live run (R146-11)
- Stack: `pnpm dev` (Compose), `pnpm db:seed:demo` printed `seeded` on the existing volume; web at `http://localhost:3000`.
- Observed: bell label "Notifications, 3 unread" with badge 3; the popup lists the seeded rows newest first with "3 new"; `/notifications` shows 4 rows (3 unread rings, 1 read); opening "Review run: Approval requested" went to `/orgs/chainops-team/projects/<chainVault id>/approvals/128` and the bell dropped to "2 unread"; mobile width (390 px) wraps without overflow.
- A visual defect found by this run and fixed in dc80dcf: the popup's unread dots sat at a different x on each row (the third grid column changed width with the action label). Now pinned to the row's right edge; recomputed positions are equal for all rows.
- Match to Figma: structure, order, copy, ring/dot states, time format ("Dec 12, 14:20 UTC") and action labels match the frames. Known intended differences stay as listed in round 3 (no breadcrumb, filter chip, "..." menu, "Mark all read", tabs, or project name; no sidebar on `/notifications`). Pixel-level spacing was compared by eye only, not measured, so the Figma AC is **Met with the listed deviations, pending the owner's OK of those deviations**.
- Not done: `pnpm test:e2e`; a Playwright test for these screens; the hidden-tab behaviour of the 30 s poll in a real browser.
- Environment note: the dev web container did not pick up edits made after it started (file watching on the Windows bind mount); `docker restart chainops-web-1` was needed to see CSS changes.

### Tests after the fixes
| Command | Result |
|---|---|
| web: `node --test` (shell, notifications, orgs, wizard rule specs) | PASS (42) |
| web: `node --import ./src/components/register-test-modules.mjs --test` (components, notifications-dom, orgs, wizard, lib) | PASS (97, includes 18 notifications DOM tests) |
| web typecheck, `eslint .`; API typecheck and eslint on changed files | PASS |
| API: `vitest run --project integration test/demo-seed.int.spec.ts` | PASS (24) |
| `pnpm --filter @chainops/web test` as a whole | still stops at the unrelated `tokens.spec.mjs` "#91" failure that also occurs on clean `main` |

- New findings: none.
- Decision: **PASS WITH WARNINGS** - no Critical or High finding; every acceptance line is Met (the Figma line with the deviations above, awaiting the owner's acceptance of them). Open warnings: R146-10 (handoff, owner: developer), R146-09 (no timer test, developer), the Figma deviations (owner M5 / lead), the `AccountShell` choice for `/notifications` (lead), and the carried-over backend items R146-01, -03, -04. A non-author must still run the C-01 "How to test" steps (DoD A19).

---

## Review round 5 - rebase onto main - 2026-12-13
- The UI branch was autosquashed and rebased onto `6afc260`. Old range 2f240ae..dc80dcf, new range 6afc260..f7d6c13 (ed3a71f, f7d6c13). `git range-diff` shows only the five old commits folded into two, plus one conflict resolved in `apps/web/package.json` (M1's new `github` test entries and import alias kept, notifications entries added). No code change beyond that.
- Re-run on f7d6c13: web 54 + 112 tests PASS, web and API typecheck/lint PASS (after rebuilding `@chainops/api-client`, whose `dist` was stale), seed integration 24 PASS, seed unit 37 PASS.
- The findings in rounds 3 and 4 are unchanged in status. Decision stays **PASS WITH WARNINGS**; R146-10 (handoff) is now fixed by the UI-phase section in `handoff.md`.
