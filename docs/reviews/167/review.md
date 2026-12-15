# Claude Review - #167 Invite people to an organization (P-04, absorbs #188 in part)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/167/handoff.md
- Module / developer / tool: M5 / Fazreen / Claude Code (the same tool wrote the code, so this is not an independent author/reviewer split; the non-author run of DoD A19 is still required)
- Review range: `b513deeae2697b704fc26284f2819f4830eb5cb6...f508810980ea716857deb23c00b99d322dc84d10` (branch `167-invite-people-organization`, PR https://github.com/intelli-collective/ChainOps/pull/488, marked ready for review on 2026-12-15)
- Revision check: the base SHA matches `git merge-base`, and the local head equals `origin/167-invite-people-organization`. The handoff does not pin a reviewed SHA (see R167-03), so I took the branch head `f508810`. The only commits after `ecf512a` are `22d59b5` (handoff) and `f508810` (revoke-panel fix, in range and reviewed). No code was added after `f508810`.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15
- Skills applied: code-review + security-deployment-review (tokens, permissions, tenant scope) + documentation-consistency

## 2. Overall decision
**FAIL** - the code is sound, but one original acceptance line, "[#188] Match Figma people/team frames", is only partly met, and a human owner has not accepted that cut. The PR also conflicts with `main` and no CI has run.
Blocking items: R167-01, R167-02

## 3. Critical findings
None.

## 4. High findings
### R167-01 [#188] "Match Figma people/team frames" is only partly met
- File: `apps/web/src/features/m5-platform/people/people-screen.tsx` (whole screen); handoff "Assumptions and open questions"
- Evidence: Figma `6290:39997` also has role summary cards with member counts, an "Organization members (n)" table (Name, Email, Org role, Projects, Joined, Status) with search and filters, and an "Invite to" project option. The screen builds only the invite card and the pending table. The handoff states this itself ("#188 is only partly met"). The people routes expose no members-list endpoint (`GET /orgs/{slug}/invitations` is the only people route).
- Impact: an original acceptance line of the ticket is not met, so the rules force FAIL; a review cannot waive it. The visible result in the ticket body ("The People page lists pending invitations with Resend and Revoke") is met.
- Recommended fix: a human owner (Fazreen, with the lead where the plan needs it) either (a) accepts the cut in the PR with a name and date and opens a follow-up ticket for the members list, role cards and the project "Invite to" option, and changes the PR from `Closes #188`-style wording to `Refs #188`, or (b) builds them here. Option (a) matches the approved scope (organization invitations only, ADR-030 r4.1 partial delivery).
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R167-02 | Medium (blocks merge) | `apps/web/package.json` (the `test` script, `imports`) | The PR is `DIRTY` against `main`. `git merge-tree` gives a content conflict in this file: `main` added the `#m2/wizard` alias and two `m2-deployment/wizard` specs to the `test` script, and this branch added the `#m5/people` alias and two `people` specs. `openapi.json` and `packages/api-client/src/schema.ts` merge textually but were generated against the old base. No CI check has run on the PR (`statusCheckRollup` is empty), so there is no CI evidence yet. | Update the branch (rebase on `main`, keep both sets of aliases and specs), run `pnpm openapi:generate` and confirm no diff, then let CI run. Migration numbers do not collide: `main` is at `0029`, this PR adds `0030`. | CONFIRMED | Open |
| R167-03 | Medium | `docs/reviews/167/handoff.md` | The handoff has no pinned "Reviewed SHA" ("see the last commit of the PR"). Its commit list stops at `ecf512a`; `22d59b5` and `f508810` are missing. It says "Draft PR" and "9 pure tests" (now 10). The skill treats a missing reviewed SHA as a reason to stop; I pinned the head myself instead. | After the rebase, set the reviewed SHA to the new head, refresh the commit list, the PR status and the test count. | CONFIRMED | Open |
| R167-04 | Low | `application/invitations.service.ts` (`actorUserId`, last function) | It throws a plain `Error` for a non-user actor. BE conventions allow only `PlatformError` to be thrown, so a system actor would give a 500. Unreachable today: every route runs as a signed-in user (BE-20). | Throw a `PlatformError` (or return `fail("denied", ...)`), or leave it and note why. | CONFIRMED | Open |
| R167-05 | Low | `application/invitations.service.ts` (`createOnce`, existing-member branch) | Inviting an existing member is refused with `PLATFORM_VALIDATION_FAILED` on `email`. The handoff labels it an ASSUMPTION; Error-Codes has no dedicated code. The answer reveals only whether an address is a member of the caller's own organization, to an Owner or Admin of it, so no cross-tenant leak. | Owner decision: keep, or ask the lead for a dedicated code (R4). | CONFIRMED (behaviour), decision open | Open - owner |
| R167-06 | Low | `http/invitations.controller.ts` (create, resend) | No throttle on create or resend. A trusted Owner or Admin can queue many e-mails; Security-Decisions notes free provider caps (100 to 300 per day) on hosted. The ADRs do not require a limit, and every e-mail goes through the job queue. | Consider a per-organization limit with the hosted e-mail ticket; no change needed to pass this ticket. | POSSIBLE | Open - owner |
| R167-07 | Low (forward) | `application/orgs.service.ts` (no org delete yet) | ADR-027 rule 2.8 says deleting an organization revokes all pending invitations (audit cause `org_deleted`). Organization delete does not exist yet, so nothing is wrong now. `findForEmailInTx` already ignores a deleted organization, but the accept ticket must too. | Put "revoke pending invitations, cause `org_deleted`" in the org-delete ticket and "refuse a deleted organization" in P-05. | POSSIBLE | Tracked |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Visible result: People page lists pending invitations with Resend and Revoke | Met | Met | `people-screen.tsx`; `people-screens.spec.mjs` (8, re-run PASS); live run in the handoff |
| How to test 1: invite shows as pending, link in the worker log | Met | Met (by tests and by the handoff's live run) | `invitations.int.spec.ts` first test (PASS); the live worker log is in the handoff, not re-run by me |
| How to test 2: the same e-mail again replaces the pending one | Met | Met | `invitations.int.spec.ts` re-invite block, including the concurrent race; `createOnce` retry path; partial unique index in `0030` |
| How to test 3: revoke, the link stops working | Met | Met | `revokeInTx` voids the tokens; the int spec asserts all tokens voided; accept page is P-05 (placeholder), so the stop is shown through the token table only |
| How to test 4: developer form hidden and API refuses | Met | Met | `@Requires("org.manage")` on all 4 routes plus `assertCanManage`; int spec asserts 403 `M5_FORBIDDEN` for Member and Developer with nothing written; the render spec hides the form |
| [#167] Re-invite replaces the pending one | Met | Met | as in test 2 |
| [#167] Permission tests per role | Met | Met | the per-role matrix in `invitations.int.spec.ts` (Owner, Admin allowed; Member, Developer 403; other-org 404; unauthenticated 401) |
| [#188] Match Figma people/team frames | Partly met | **Not met in full** | see R167-01 |
| R11: change + audit + job in one transaction | Met | Met | `createOnce`, `resend`, `revoke` use one `withTransaction`; the queue-failure rollback test passes |
| DoD: archived-project test, delivered-twice test | n/a / Met | Met | no project involved; `m5.send-email` is reused and its token store retry is tested |
Not counted as requirements (proposals or open questions): "owner, admin or PM" in the ticket text (the Permission-Catalogue gives `org.manage` to Owner and Admin only; PM invites are project scope); Figma `6290:40122` (the project wizard's invite step); the existing-member error code.

## 7. Security observations
Surfaces checked: permissions and tenant isolation, tokens and secrets, audit, input validation, migration.
- **Permissions (A):** every route has exactly one `@Requires("org.manage")`, and the service re-checks it with `permissions.assertCan` against the organization from the call context. The organization comes from the session and the `:slug` route, not from the body (BE-20). Every repository query puts the organization and `project_id IS NULL` in the WHERE. The one unscoped read, `findForEmailInTx`, is used only by the e-mail job after `forJob` and addresses by ID, and it skips deleted organizations.
- **Tokens (secrets):** 32 random bytes (`base64url`), SHA-256 hash stored, unique index on the hash, raw token returned once by create and resend. I found it nowhere in the table, job payload, audit details or list response, and the int spec asserts this. `link` and `email` kinds are voided on revoke and resend, and a job retry voids only the earlier `email` token.
- **Races:** `FOR UPDATE` on the existing row plus the partial unique index and one retry; the concurrent re-invite test ends with two 201s and exactly one pending row.
- **Validation:** strict Zod schema; the Owner role cannot be invited; a malformed ID gives the same 404 as an unknown one.
- **Audit:** `m5.invitation.sent`, `resent`, `revoked` with the details listed in Jobs-and-Events (the e-mail address is in `sent` as the catalogue specifies).
- **Migration (lead path):** constraints, FKs (`ON DELETE restrict`) and index names follow DB conventions; the role/scope CHECK and the e-mail normalization CHECK match T-06. `packages/contracts`, shared enums, error codes, audit actions and queue payloads are unchanged (R4 respected; every code used already existed).
- No hard-coded secrets; no AI trailers in the 8 commits (`git log … | grep -ic co-authored-by` gives 0); commit messages follow ADR-030.
- Findings: R167-04, R167-05, R167-06, R167-07 (all Low).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `vitest --project unit` on `invitations.service.spec.ts`, `invitation.rules.spec.ts`, `invitations.table.spec.ts` | 6 + 17 + 7 PASS | PASS (30 of 30) |
| `vitest --project integration` on `invitations.int.spec.ts`, `invitations.table.int.spec.ts` | 37 + 8 PASS | PASS (45 of 45, ~95 s, private test database) |
| `node --test people.spec.mjs` | 10 PASS | PASS (10 of 10) |
| `node --test people-screens.spec.mjs` | 8 PASS | PASS (8 of 8) |
| `pnpm typecheck`, `pnpm lint` | PASS (root prettier flags the git-ignored `next-env.d.ts`) | not re-run (the commit hook ran `typecheck` on the last commit) |
| Full API unit / M5 integration suites, full web suite | 1 unrelated failure each, as reported | not re-run; the failures named are Windows or timing issues outside this change |
| `gh pr checks 488` | not mentioned | no checks exist yet (R167-02) |
- Coverage and quality: the tests cover the acceptance criteria and the negative cases (per role, tenant isolation, unauthenticated, rollback, race, double revoke, voided tokens, raw token absent). No `.skip` or `.only` in the new specs; no secrets in fixtures. The pure-function and render specs cover the screen states.
- Missing tests: none that block. Nice to have: a render test for the Member role against the live app (not done live, see below) and a test that an expired pending invitation can be resent through the HTTP route (the service allows it; I did not find the HTTP case).

## 9. Unverified items
- The live-stack run (browser, worker log, database counts) is the developer's own and is recorded in the handoff; I did not repeat it. A non-author must run the ticket's four steps (DoD A19).
- Member and Developer views in a real browser (no known demo password).
- The accept flow and "the link stops working" end to end: P-05.
- CI on this PR: none has run because of the merge conflict; confirm green after the rebase (R167-02).
- Pixel match with Figma `6290:39997` for the parts that are built.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: `f508810`; new reviewed SHA: `b1382df` (last code commit). The branch head is `77eade4`, which only changes `docs/reviews/167/handoff.md`.
- Delta reviewed: `git range-diff b513dee..f508810 756a84b..b1382df`. Seven of the eight commits are identical (`=`). The only difference is commit 6 (`feat(m5): add people page...`), and only in `apps/web/package.json`: main's `#m2/wizard` alias and the m2 wizard specs now sit beside this branch's `#m5/people` alias and two people specs, in both `node --test` groups. No other file changed.
- Actual base: `git merge-base origin/main HEAD` is `756a84b` (current `origin/main`, up to date).
- Evidence: `gh pr view 488` shows 14 of 14 checks `SUCCESS` on the PR head (`install`, `lint`, `typecheck`, `test-unit`, `test-integration`, `migrations-check`, `openapi-drift`, `contract-names`, `build`, `e2e`, `commit-hygiene`, `commitlint`, `pr-title`, `pr-body`). The merge state is `BLOCKED` only because a review is required (`REVIEW_REQUIRED`); there is no conflict. The PR is no longer a draft. I did not re-run the test suites myself this round: CI covers them, and the delta touches one script line (I saw the people specs pass after the rebase in the developer's session, 232 of 232 in the second half of the web script).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R167-01 | Open (High) | **Not fixed** - still awaiting an owner decision | The PR body says "#188 is only partly met" but records no acceptance by a named person and date. Follow-up place for the missing parts: P-06 (#150), whose Figma frame is the same `6290:39997` and whose visible result is "The People page changes a role", so the members table and role cards belong there; the project "Invite to" option belongs to the project-invite ticket. To close this finding, the owner writes in the PR "cut accepted, follow-up in #150, <name>, <date>". |
| R167-02 | Open (Medium) | **Fixed and verified** | No conflict; 14 of 14 checks green, including `test-integration`, `openapi-drift` and `migrations-check`; no migration number clash (`0030` follows `0029`). |
| R167-03 | Open (Medium) | **Partly fixed** | The reviewed SHA is pinned (`b1382df`), the commit list, PR status and test count are current. One mistake remains, see R167-08. |
| R167-04 | Open (Low) | Not fixed (unchanged, optional) | `actorUserId` still throws a plain `Error`. |
| R167-05 | Open (Low) | Not fixed (owner decision) | Existing-member error code. |
| R167-06 | Open (Low) | Not fixed (owner decision) | No throttle on create and resend. |
| R167-07 | Open (Low) | Tracked | Org delete and P-05 must handle pending invitations and deleted organizations. |

- New findings:
  - **R167-08 (Low, CONFIRMED, open):** `docs/reviews/167/handoff.md` metadata says Base SHA `80c3456`, but the branch is based on `756a84b` (`80c3456` is only an ancestor; `main` had moved by the time of the rebase). Fix: set the Base SHA to `756a84b` and the "rebased onto" note to match. Documentation only; it does not affect the code range reviewed above.
- Decision: **FAIL** - the code is clean and CI is green, but R167-01 stays open until a human owner accepts the cut of the #188 Figma parts (or builds them). Once that is recorded in the PR (and R167-08 is fixed in the handoff), this becomes **PASS WITH WARNINGS** with R167-04 to R167-07 as tracked Low items. A non-author must still run the ticket's four test steps (DoD A19).

---

## Review round 3 - 2026-12-15
- Previous reviewed SHA: `b1382df`; new reviewed SHA: `0bcb200` (branch head). Delta reviewed: `git diff b1382df 0bcb200` touches only `docs/reviews/167/handoff.md` and `docs/reviews/167/review.md`. No code changed since round 2.
- Evidence of the owner decision: the PR body line on #188 now reads "DECIDED (cut accepted by @Fazreen11, M5 owner, 15 Dec 2026)", and PR comment https://github.com/intelli-collective/ChainOps/pull/488#issuecomment-7744893161 records the same, with the follow-ups (members table and role cards in #150 / P-06, the "Invite to" project option in the project-invite ticket) and `Refs #188`, so #188 is not closed by this PR.
- CI on the PR: every check name has a `SUCCESS` run on the current head (14 names). Five names (`build`, `lint`, `migrations-check`, `test-integration`, `test-unit`) also show a `CANCELLED` run, which I read as the run for the earlier docs-only push (`77eade4`) that a newer push replaced. I did not open the runs to confirm this.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R167-01 | Open (High) | **Accepted by @Fazreen11 (M5 owner), 2026-12-15** | The PR body and comment above. The ticket's visible result is met; the Figma parts of [#188] are moved to #150 and the project-invite ticket. The lead was not asked, and no contract, shared table or security path is involved. |
| R167-02 | Fixed and verified (round 2) | unchanged | |
| R167-03 | Partly fixed (round 2) | **Fixed and verified** | The handoff has the pinned reviewed SHA, the current commit list and the correct base. |
| R167-04 | Open (Low) | Not fixed (unchanged, optional) | `actorUserId` still throws a plain `Error`; unreachable from routes. |
| R167-05 | Open (Low) | Not fixed (owner decision) | Existing-member error code. |
| R167-06 | Open (Low) | Not fixed (owner decision) | No throttle on create and resend. |
| R167-07 | Tracked (Low) | Tracked | Org delete and P-05 must handle pending invitations and deleted organizations. |
| R167-08 | Open (Low) | **Fixed and verified** | `docs/reviews/167/handoff.md` now gives Base SHA `756a84b`, which equals `git merge-base origin/main HEAD` at round 2. |

- New findings: none.
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding, every required acceptance line is Met or has an owner-accepted cut, and only Low items remain (R167-04 to R167-07, each with an owner). A non-author must still run the ticket's four test steps and record the result in the PR (DoD A19); this review does not replace that run.
