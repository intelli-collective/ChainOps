# Claude Review - #168 feat(m5): project team page

## 1. Phase and reviewed revision
- Handoff: docs/reviews/168/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: 201d242a840036b573ea719d859319433a63d6ed...67d4c3046728faa187691f39fe443ca8f3e0f260 (branch 168-project-team-page, PR https://github.com/intelli-collective/ChainOps/pull/521)
- Revision check: handoff matches the code. Reviewed SHA exists, merge-base equals the stated base, 19 changed files, only `docs/reviews/168/handoff.md` after the reviewed SHA, no AI trailers.
- Reviewer: Claude (Sonnet 5.5), 2026-12-22. Note: the same model and session wrote the code, so this is not an independent view; the non-author test run (DoD A19) is still required.
- Skills applied: code-review, documentation-consistency (security-deployment-review not needed: no auth, signer, sandbox, webhook or key surface)

## 2. Overall decision
**PASS WITH WARNINGS** - no Critical or High finding; the code, API and tests behave as claimed. Condition: the Figma criterion is only Partially met (pending invitations left out), so this outcome holds only while the lead approves partial delivery (`Refs #168`). Without that approval, treat it as FAIL.
Blocking items: none in the code. R168-03 (lead approval of partial delivery) must be settled before merge.

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R168-01 | Medium | apps/api/src/modules/m5-platform/http/project-members.int.spec.ts:133,143,157,167,179; apps/web/src/features/m5-platform/team/team-dom.spec.mjs:116-172; team.spec.mjs:44,56 | AC IDs `[AC-M5.5.F03-20]` to `[AC-M5.5.F03-25]` are already used by other tests with other meanings (members.int.spec.ts:248,259; membership-commands.int.spec.ts:367,378,393; create-project.service.spec.ts:179). TST-02 traceability points at the wrong tests. `F01-01` is also shared. | Use IDs that are not taken (continue from F03-27) or the ticket's real ACs; record them where the other IDs are listed. | CONFIRMED (grep) | Open |
| R168-02 | Medium | apps/api/src/modules/m5-platform/http/project-members.int.spec.ts | No test that a project of another organization is a 404 on the three routes (TST-09 cross-tenant). The call-context factory documents it (call-context.service.ts) but this PR does not prove it for the new routes. | Add a test: sign in as a user of another org, `GET` and `POST set-role` on the ChainVault ID, expect 404. | POSSIBLE (behaviour likely correct, unproven here) | Open |
| R168-03 | Medium | docs/reviews/168/handoff.md section 8; PR #521 | Partial delivery (no pending invitations) needs lead approval; PR template field says "pending". | Lead comments on the PR, or the invitations block is added once project invites exist. | CONFIRMED | Open - owner: lead |
| R168-04 | Low | apps/web/src/features/m5-platform/team/team-screen.tsx:117-126 | A disabled (archived) viewer gets the reason text but the Manage controls are simply absent; a hidden viewer gets a note. Fine by ADR-027 r5, but nothing tests the archived (`disabled`) rendering. | Add a DOM test for `visibility: "disabled"` showing the reason and no Manage button. | CONFIRMED (no test) | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Open Team: members and roles match the seed | Met | Met (API/jsdom); not seen in a browser | project-members.int.spec.ts:111; team-dom.spec.mjs:105 |
| Change a project role and see it in the list | Met | Met | int :143; dom :124 (list refetched) |
| As a developer the page is read-only | Met | Met | int :133 (403 `M5_FORBIDDEN`); dom :116 |
| [#168] Match Figma People and Team Info frames | Partially met | Partially met | Members, side card built; invitations block absent; no visual check |
| Sole PM can't be demoted or removed (SOLE_PM) | Met | Met | int :157; dom :143 |
| Archived project readable, not changeable | Met | Met | int :179 |
| Removed member loses access | Met | Met | int :167 |
Not counted as requirements: pending project invitations (no ticket decision); Figma 6290:40122 (create-project invite step, not this page; the ticket lists it by mistake).

## 7. Security observations
No auth, signer, sandbox, webhook or key surface. Checked: every new route has `@Requires` and the services run the check (`project.view` in `ProjectMembersService.listTeam`; `project.member.manage` inside `MembershipService`, called twice around the lock); IDs are validated by UUID pipes; no password or backoff column is selected; audit events come from the #150 commands in one transaction; no network call in a transaction. Cross-org isolation is relied on from the call-context factory (see R168-02).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| vitest integration project-members.int.spec.ts | PASS (7) | PASS (7) |
| node --test team.spec.mjs | PASS (4) | PASS (4) |
| node --test team-dom.spec.mjs + members-dom.spec.mjs | PASS (13) | PASS (13) |
| pnpm typecheck | PASS | not re-run |
| pnpm lint | FAIL (next-env.d.ts only) | not re-run |
- CI: `gh pr checks 521` showed commit-hygiene, e2e, install and pr-body still pending at review time.
- Quality: negative paths covered (403, sole PM, archived, bad IDs, double remove, API refusal in the dialog). Web tests stub `#api/client`, so the real wiring is covered only by the API test.
- Missing tests: cross-org 404 (R168-02); archived rendering in the UI (R168-04); no Playwright test.

## 9. Unverified items
- Visual match to Figma 6290:43464: needs a browser run on the seeded stack.
- Non-author run of the three "How to test" steps (DoD A19).
- CI results for PR #521 (pending); `pnpm lint` after the unrelated `next-env.d.ts` warning is fixed or confirmed pre-existing on `main`.
