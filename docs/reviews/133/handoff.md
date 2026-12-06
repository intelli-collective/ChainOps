# Review Handoff - #133 Notifications table, publishInTx and the delivery job

## 1. Phase
- Ticket: #133 / T-M5-010 - feat(m5): add notifications table, publishInTx and the delivery job
- Module: M5 Platform & Access
- Developer: Fazreen Fathima (local git author)
- Development tool: Claude Code (claude-opus-5-5 / claude-sonnet-5-5)
- Date: 2026-12-06

## 2. Objective
Let any module publish a notification inside its transaction; M5 resolves recipients at delivery time and writes inbox rows in the `m5.deliver-notification` job (C-005, T-11, ADR-028 rules 5-7). Replace the TEMP-STAND-IN binding.

## 3. Implemented
- `platform.notifications` (T-11) and migration `0016_m5_add_notifications` (regenerated on `main` at 05119ec after the rebase, DB-31): unique `(source_event_id, recipient_user_id)`, CHECKs on `type` and `resource_type`, FKs to users, organizations, projects, `read_at` as the only mutable column.
- `resolveRecipients`: pure rules for the 8 types, current project members only.
- `NotificationService.publishInTx` (enqueue in the caller's tx, `singletonKey = eventId`, scope must match `ctx`) and `deliver` (`forJob` first, current members + approver list, `ON CONFLICT DO NOTHING`).
- `NotificationFacade` bound to `NOTIFICATION_SERVICE`; stand-in entry removed; handler registered in the worker only via `PlatformAccessJobsModule`.
- `ProjectsRepository.listMembersInTx` (M5-private); C-005 contract suite now also runs on the real service.

## 4. Changed files
From `git diff --name-status 05119ec...7aaa24a`, 20 files (this handoff excluded):
- A/M `apps/api/db/migrations/`: `0016_m5_add_notifications.sql`, `meta/0016_snapshot.json`, `meta/_journal.json`
- `apps/api/src/modules/m5-platform/`:
  - A `domain/notification-recipients.ts` + `.spec.ts`
  - A `infra/tables/notifications.table.ts` + `.spec.ts` + `.int.spec.ts`, A `infra/notifications.repository.ts`, M `infra/projects.repository.ts`
  - A `application/notification.service.ts` + `.spec.ts` + `.int.spec.ts`, M `application/temp-stand-in.providers.ts` + `.spec.ts`
  - A `jobs/deliver-notification.handler.ts`, A `public/notification.facade.ts`, M `public/notification.int.spec.ts`
  - M `platform-access.module.ts`, M `platform-access.jobs.module.ts`

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-028-audit-and-notification-catalogue.md` - rules 5, 6, 7
- `docs/predev/04-Contracts/Jobs-and-Events.md` - queue row and §4 catalogue
- `docs/predev/03-Shared-Data/Shared-Tables.md` - T-11
- `docs/predev/04-Contracts/Permission-Catalogue.md` - `system.notification.deliver`
- Not approved / open: ADR-028 N1 (starter excluded from `run.awaiting_approval` unless self-approval is on) is PROPOSED; see §8.

## 6. Acceptance criteria
The ticket's ACs have no IDs; `[T-M5-010-AC1..3]` is an ASSUMPTION.
| AC | Status | Evidence |
|---|---|---|
| AC1: job delivered twice -> one row per recipient (TST-08) | Met | `notification.service.int.spec.ts` "delivered twice"; `notifications.table.int.spec.ts` "ON CONFLICT DO NOTHING" |
| AC2: removed member receives nothing | Met | `notification.service.int.spec.ts` "removed member", "removed deployer"; `notification-recipients.spec.ts` "never returns a user who is not a current member" |
| AC3: each of the 8 types has a recipient test | Met | `notification-recipients.spec.ts` (all 8); `notification.service.int.spec.ts` (awaiting_approval, deployment.failed) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `tsc -p tsconfig.json --noEmit` (api) | typecheck | PASS | also run by the pre-commit hook (turbo, 5 packages) |
| eslint on changed files | lint | PASS | pre-commit hook on every commit |
| `vitest run --project unit` | API unit suite | PASS | 35 files, 310 tests |
| `vitest run --project integration` on `notifications.table.int.spec.ts`, `notification.service.int.spec.ts`, `public/notification.int.spec.ts`, `src/app-wiring.int.spec.ts` | new and wiring suites (Testcontainers) | PASS | 6 + 11 + contract suite + wiring |
| `vitest run --project integration` (all) | full API integration suite, rebased on main 05119ec | PASS except 1 file | 219 passed / 17 skipped; `database.int.spec.ts` fails to start, see §8 |
- Not run, and why: `pnpm test:e2e` (no UI). Full `pnpm lint` and `pnpm test` at the repo root were not run; the api checks above were.
- Test limitations:
  - The C-005 real-side contract suite uses a recording queue; pg-boss itself is not started. The queue is tested in `platform/queue`.
  - The handler registration in the worker is exercised only by `worker.spec.ts` (unit); no test runs a real pg-boss delivery end to end.

## 8. Known limitations and unfinished items
- Full integration run on this machine (rebased): one file fails to start, `src/platform/db/database.int.spec.ts` (`spawn pnpm ENOENT`: pnpm is not on this machine's PATH). It does not touch this change. Before the rebase, a run showed `users_pkey` collisions and a worker crash in an M1 spec; they did not recur after `main` took "isolate github http integration suites" (05119ec). ASSUMPTION: CI is the reference; please check the CI integration job.
- ASSUMPTION: alert fallback. If every rule-named recipient of `alert.triggered` was removed, it goes to PMs + developers (ADR-028 r7 says "else"). Change `notification-recipients.ts` and one test if the owner wants "nobody".
- ASSUMPTION: a job for a deleted project, or a project not in the job's organization, writes nothing and completes (returns 0), rather than failing.
- ASSUMPTION: every producer's `resource.id` is a UUID (column type); a non-UUID is a non-retryable failure.
- ASSUMPTION: `publishInTx` with an organization-scoped `ctx` (no `projectId`) may publish into any project of that organization.
- No inbox index beyond the unique key (agreed with the developer); #146 adds `(recipient_user_id, created_at desc)` with its query.
- Out of scope: inbox API, read state, unread counts (#146, #172), e-mail.
- Open questions for owners: AC ID scheme; whether N1 (ADR-028) is accepted.

## 9. Git
- Base branch: main
- Base commit SHA: 05119ec (`git merge-base origin/main HEAD` after rebasing; old base was d3633c7)
- Implementation branch: 133-notifications-publish-delivery
- Reviewed implementation commit SHA: 9ee7dfd (after fix round 1; was 7aaa24a, and eab506f before the rebase)
- Pushed to origin: yes, by force-with-lease after the rebase (AGENTS §6.6)
- Working tree at handoff: clean
- PR: https://github.com/intelli-collective/ChainOps/pull/357 (draft)

## 10. Instructions for Claude's review
- Review range: `05119ec...9ee7dfd`
- Focus first on: `application/notification.service.ts` (`deliver`: forJob first, member filtering, tenant scope), `domain/notification-recipients.ts`, migration `0016`.
- Security surfaces touched: job permission re-check (`system.notification.deliver`), tenant scoping of reads, a new shared table (migration). Letters A-K: UNAVAILABLE - not looked up in this session.
- Documentation consistency check needed: yes, ADR-028 r7 "else" wording versus the alert fallback.
- Commands to re-run: the three new integration files and `src/app-wiring.int.spec.ts`; unit suite.
- Out of scope, don't review: `temp-stand-in.providers.*` beyond the removed notification entry; unrelated integration failures above.

## Fix round 1
- Previous reviewed SHA: 7aaa24a. New reviewed SHA: 9ee7dfd. Base unchanged: 05119ec. Fixes were folded into the original commits (fixup + autosquash), so use `git range-diff 05119ec..7aaa24a 05119ec..9ee7dfd`.
| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R133-01 | Formatted the regenerated migration metadata | `apps/api/db/migrations/meta/_journal.json`, `meta/0016_snapshot.json` | `prettier --check .` passes locally |
| R133-02 | PR retitled in lower case | PR #357 title | CI `pr-title` (see PR) |
| R133-03 | Added the archived-project delivery test | `application/notification.service.int.spec.ts` | 12/12 pass |
| R133-04 | Not changed | - | Left open: the class export is needed by the jobs module; owner to decide |
- Commands re-run: `prettier --check .` PASS; `eslint .` (api) PASS; unit 310 PASS; `notification.service.int.spec.ts` 12/12 PASS.
