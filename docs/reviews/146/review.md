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
