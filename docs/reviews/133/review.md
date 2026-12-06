# Claude Review - #133 feat(m5): add notifications table, publishInTx and the delivery job

## 1. Phase and reviewed revision
- Handoff: docs/reviews/133/handoff.md
- Module / developer / tool: M5 Platform & Access / Fazreen Fathima / Claude Code
- Review range: 05119ec...7aaa24a (branch 133-notifications-publish-delivery, PR https://github.com/intelli-collective/ChainOps/pull/357, draft)
- Revision check: handoff matches the code. `git merge-base origin/main 7aaa24a` = 05119ec; the 20 changed files match the handoff list; `git diff --stat 7aaa24a 4b29859` shows only `docs/reviews/133/handoff.md`. All 5 commits are Conventional, carry `Refs #133`, and have no AI trailers.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06. Independence limit: this session also wrote the code, so the review is a second pass by the same agent, not a separate reviewer. A human owner review is still required.
- Skills applied: code-review + documentation-consistency + security-deployment-review (limited to the job permission re-check and tenant scoping).

## 2. Overall decision
**PASS WITH WARNINGS** - All three acceptance criteria are Met and no Critical or High finding is open, but CI is red on two items that must be fixed before the PR is marked ready.
Blocking items before "ready": R133-01, R133-02 (both CI failures). Human owner approval of the proposed rules is still needed (see §9).

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R133-01 | Medium (blocks merge) | apps/api/db/migrations/meta/_journal.json, apps/api/db/migrations/meta/0016_snapshot.json | CI `lint` fails: `prettier --check` rejects both files ("Code style issues found in 2 files"). They were regenerated after the rebase and committed without the pre-commit formatter. The handoff's lint PASS covered only `eslint` on changed files, so root `pnpm lint` was never run locally. | Run `prettier --write` on both files, commit as `git commit --fixup` onto the migration commit, then autosquash and `--force-with-lease` (AGENTS §6.5). Before handing over, run root `pnpm lint`. | CONFIRMED (CI log, job `lint`) | Open |
| R133-02 | Medium (blocks merge) | PR #357 title; docs/predev/07-Development-Plan/tickets.json (T-M5-010 title) | CI `pr-title` fails: "description must be lower case". The ticket's own title contains `publishInTx`, so following the issue's instruction literally cannot pass the check. | Retitle the PR in lower case, e.g. `feat(m5): add notifications table, publish-in-tx and the delivery job`. Lead to align the T-M5-010 title in a docs PR (lead path). | CONFIRMED (CI log, job `pr-title`) | Open |
| R133-03 | Low | apps/api/src/modules/m5-platform/application/notification.service.int.spec.ts | No test for an archived project. The matrix gives `system.notification.deliver` lifecycle `none`, so delivery to an archived project should work, but nothing pins that, and the Definition of Done (AGENTS §7.6) asks for an archived-project test. | Add one test: archive the fixture project, deliver, expect rows. | CONFIRMED (grep: no archived-project case; the only `archivedAt` use is the deleted-project setup) | Open |
| R133-04 | Low | apps/api/src/modules/m5-platform/platform-access.module.ts:47 | `NotificationService` (an application class) is exported from `PlatformAccessModule` next to the facade tokens, so any module that imports it could inject the class. Only the jobs module needs it. Lint on `application/` imports limits the damage. | Keep a single exit through the facade: register the handler inside `PlatformAccessJobsModule` with a provider that imports the service within M5's own folder, or document the exception in the module AGENTS. | POSSIBLE (depends on the lint boundary rule covering class tokens) | Open |

## 6. Requirements compliance
The ticket's ACs have no IDs; `[T-M5-010-AC1..3]` is the developer's ASSUMPTION.
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC1: job delivered twice -> one row per recipient (TST-08) | Met | Met (verified) | `notification.service.int.spec.ts` "delivered twice": first call 2 rows, second 0, rows `[developer, pm]`. Backed by the unique key and `ON CONFLICT DO NOTHING` in `notifications.repository.ts`. |
| AC2: removed member receives nothing | Met | Met (verified) | "removed member receives nothing", "removed deployer is skipped but PMs are notified"; `resolveRecipients` filters every result through current members (`notification-recipients.ts`). |
| AC3: each of the 8 types has a recipient test | Met | Met (verified) | `notification-recipients.spec.ts` covers all 8 types, plus self-approval on/off, PM-as-deployer de-duplication, alert fallback. DB-backed cases for `run.awaiting_approval` and `deployment.failed`. |
| Replace the TEMP-STAND-IN binding | Met | Met (verified) | `temp-stand-in.providers.ts` no longer lists `NOTIFICATION_SERVICE`; `platform-access.module.ts` binds `NotificationFacade`; wiring spec and `app-wiring.int.spec.ts` pass. |
| T-11 shape (Shared-Tables) | Met | Met (verified) | `0016_m5_add_notifications.sql` has all 13 columns, the unique key, 3 FKs, no FK on `resource_id`, no extra index (agreed with the developer). |
| Jobs-and-Events queue row | Met | Met | actor `m5.notification-delivery`, singletonKey `eventId`, recipients resolved at delivery, current members only. |
Not counted as requirements (proposals or open questions): ADR-028 N1 (starter excluded from `run.awaiting_approval`, PROPOSED); the alert fallback and the out-of-scope-project behaviour (ASSUMPTIONs in code and handoff).

## 7. Security observations
- Job re-authorization: `deliver` calls `permissions.forJob(payload, "system.notification.deliver")` as its first statement (`notification.service.ts:81`, R2/JOB-10). A user actor on a system action is denied by the policy (`permissions.policy.ts:64`, K17); a wrong system component is covered by the "forged actor" test. CONFIRMED.
- Tenant scoping: reads go through `ProjectsRepository` with `ProjectScope`, so a project in another organization yields 0 rows (tested). `publishInTx` refuses a scope that differs from `ctx` (`notification.service.ts:51`, unit-tested). The new `listMembersInTx` filters on both organization and project and excludes deleted projects.
- Transaction scope (R11): `publishInTx` only enqueues, in the caller's transaction; no network call inside the delivery transaction.
- No secrets in code, tests or fixtures (placeholder password hash only). Notification `display` text is trusted from producers (ADR-028 r5.4); there is no central redaction like audit `details` have. Observation only, not a finding.
- Migration: forward-only, one table, no change to evidence tables.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `tsc --noEmit` (api) | PASS | PASS |
| `vitest run --project unit` | PASS (310) | PASS (310); CI `test-unit` also PASS |
| Three new integration files + `app-wiring.int.spec.ts` | PASS | PASS locally on the rebased tree (Testcontainers) |
| Full `vitest run --project integration` | 219 pass, 17 skipped, `database.int.spec.ts` fails to start | Same result locally; CI integration job is not in this PR's checks (UNVERIFIED by CI) |
| Root `pnpm lint` | not run | FAIL in CI (R133-01) |
| `pnpm build`, `typecheck`, `commitlint`, `commit-hygiene`, `pr-body` | n/a | PASS in CI |
- Quality: the tests fail without the change; negative cases exist (removed member, forged actor, non-UUID resource, wrong organization, deleted project, scope mismatch). The recipient rules are pure and thoroughly covered.
- Missing tests: archived project (R133-03). A real pg-boss round trip of `m5.deliver-notification` (the contract suite uses a recording queue).

## 9. Unverified items
- Integration results are local only; verify with the CI integration job once #352's job exists, or a Linux run.
- `singletonKey = eventId` under the default `standard` queue policy: whether a duplicate publish is deduplicated or enqueues twice was not tested. Safe either way, because the unique key makes delivery idempotent. Verify with a real pg-boss test if the owner wants publish-time dedup.
- Owner decisions still needed: ADR-028 N1; alert fallback ("else PMs + Developers" when every named recipient was removed); completing silently for a deleted or out-of-organization project.
- Security surface letters A-K were not looked up (the handoff marks them UNAVAILABLE).
- The reviewer is the same agent that wrote the code; a human module-owner review is required (CODEOWNERS: `@Fazreen11 @Trishan0`; the migration needs the lead).

## Review round 2
- New reviewed SHA: 9ee7dfd (previous 7aaa24a, base 05119ec). The delta is the two fixes folded into the original commits.
| Finding | Outcome |
|---|---|
| R133-01 | Fixed and verified locally (`prettier --check .` passes); CI `lint` must confirm |
| R133-02 | Fixed: PR retitled in lower case; CI `pr-title` must confirm |
| R133-03 | Fixed and verified: archived-project delivery test, `notification.service.int.spec.ts` 12/12 |
| R133-04 | Not fixed: left for the module owner to decide |
- New findings: none in the delta.
- Overall decision: **PASS WITH WARNINGS** (unchanged). The PR can be marked ready once CI is green.
