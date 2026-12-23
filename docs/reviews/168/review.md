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

---

## Review round 2 - 2026-12-22
- Previous reviewed SHA: 67d4c3046728faa187691f39fe443ca8f3e0f260; new reviewed SHA: e456aafb7a31bee11adf1b66768dfec14ce57075; delta reviewed: 67d4c304..e456aafb (code part: three test files only; base unchanged, no rebase). Only `docs/reviews/168/handoff.md` follows the reviewed SHA.
- Revision check: SHA exists, merge-base is 201d242a, no AI trailers, no `.skip`/`.only` added.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R168-01 | Open | Fixed and verified | Team tests now use `AC-M5.5.F03-27` to `-36`; grep shows these IDs only in the three team test files |
| R168-02 | Open | Fixed and verified | project-members.int.spec.ts `[AC-M5.5.F03-35]`: a user of another organization gets 404 on GET, set-role and remove; run: 8 tests PASS |
| R168-03 | Open | Not fixed (owner: lead) | PR #521 still lists lead approval of partial delivery as pending |
| R168-04 | Open | Fixed and verified | team-dom.spec.mjs `[AC-M5.5.F03-36]`: archived view shows the reason, no Manage button; run: 7 tests PASS |
- Re-run by reviewer: integration `project-members.int.spec.ts` PASS (8); `team.spec.mjs` PASS (4); `team-dom.spec.mjs` PASS (7). CI on PR #521: commit-hygiene, commitlint, contract-names, install, openapi-drift PASS; build, lint, test-integration and others still pending at review time (UNVERIFIED until they finish; the earlier `next-env.d.ts` lint warning may show up there).
- New findings: none
- Decision: **PASS WITH WARNINGS** - no open Critical or High; R168-03 (lead approval of partial delivery) is still open, and the non-author run of the test steps plus the Figma visual check are not done. The condition from round 1 still applies: without the lead's approval of partial delivery, treat as FAIL.

---

## Review round 3 - 2026-12-23
- Previous reviewed SHA: e456aafb7a31bee11adf1b66768dfec14ce57075; new reviewed SHA: 9194c784 (fix commit "match the team page cards to the design frame"); branch head at review: eb80fcec48bd29edbfb7e34a08f431c6f43cb2a4.
- Delta reviewed: the team page files changed by 9194c784 (team-screen.tsx, team.module.css, team-dom.spec.mjs). The branch now also carries two merges of `main` (799734fb, 584ebf46, eb80fcec). Those bring other tickets' code and are out of scope. The team API files (`project-members.*`, `project-member-list.repository.ts`) have no change since round 2 (`git diff e456aafb 9194c784` on them is empty).
- Revision check: SHAs exist; `git diff origin/main...HEAD` (without docs/reviews/168) lists exactly the team files, `members.schema.ts`, the membership module, `apps/web/package.json`, `page.tsx`, `openapi.json` and `schema.ts`, so the merges added no unrelated change to this PR. The merge-base is now 9825ffd2 (main), not 201d242a as in handoff section 9. No AI trailers; no `.skip`/`.only`.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R168-01 | Fixed | Still fixed | IDs `F03-27` to `-37` are used only in the team tests |
| R168-02 | Fixed | Still fixed | API files unchanged; CI test-integration pending (see below) |
| R168-03 | Open | Not fixed (owner: lead) | The request is posted on PR #521; no answer recorded |
| R168-04 | Fixed | Still fixed | `[AC-M5.5.F03-36]` passes |
- Figma check (code against frame 6290:43464, not a browser run): card fill now `--co-bg-card` = #202020 (tokens.css) = Figma; Project roles card copy, 16px primary text and the "Pending ≠ Active" note match the frame; the PM/Developer rule list (unsupported business claims) is gone. Not drawn: the "Role permissions →" link (no target in any doc), the pending invitations table, the invitation intro line (partial delivery).
- Re-run by reviewer: `team.spec.mjs` PASS (4); `team-dom.spec.mjs` PASS (8, incl. new `[AC-M5.5.F03-37]`); eslint on the team folder clean; prettier clean. Integration `project-members.int.spec.ts` not re-run (no API change); CI at review time: all checks pass except `test-integration` (pending). `pr-body` had failed because an edit dropped `Refs #168`; it was restored and passes.
- New findings:
  - R168-05 (Low, CONFIRMED): the side card says "Every invited member…" and "Pending ≠ Active… invitations", but the page draws no invitations. Copy is verbatim from Figma, so this is accepted by design until the invitations ticket lands. Owner: lead / designer.
  - R168-06 (Low, CONFIRMED): handoff section 9 still gives base 201d242a and does not mention the three merges of `main`. Owner: Fazreen (note in the handoff, no code change).
- Missing visual proof: no browser or screenshot comparison exists; the #202020 and copy fixes rest on the token value and the DOM test only.
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding. Open: R168-03 (lead), R168-05, R168-06, `test-integration` pending on the head, the non-author re-run on the new head (DoD A19) and a browser check against Figma. Note: the same model wrote the code and this review, so it is not independent.

---

## Review round 4 - 2026-12-23
- Previous reviewed SHA: 9194c784 (round 3). New reviewed code SHA: 9194c784 (no code change since round 3). Branch head after the latest merge of `main`: see the PR; only merges of `main` and docs came after 9194c784.
- Revision check: `git diff origin/main...HEAD` (without docs/reviews/168) still lists the same 19 files as in round 3; the last merge of `main` had no conflict.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R168-03 | Open | Fixed and verified | @Trishan0 submitted a PR review APPROVED on 2026-12-23. A later push dismissed it, so he must approve again after the last push (branch protection drops approvals on new commits). |
| R168-05 | Open (Low) | Accepted pending the invitations ticket | The copy is verbatim from Figma; the lead approved the partial delivery |
| R168-06 | Open (Low) | Fixed and verified | handoff.md section 9 now says the base moved and lists the merges of `main` |
- Non-author run (DoD A19): done. Achintha Jayawickarama (@achinim2004) re-tested on `eb80fcec` in Edge at 1440 px; the report is in a comment on PR #521. The three ticket steps and the five extra checks (sole PM, remove, own row, non-member, archived) all PASS. The visual check also PASS (both cards `rgb(32, 32, 32)`; Project roles card copy and note). Not tested: other browsers and widths below 1440 px. The reviewer did not repeat this run; the result is the tester's.
- Tester notes:
  - The Members card is shorter than the Project roles card (about 276 px against 343 px with two members); Figma draws both at the same height. Most likely caused by the missing invitations table. Accepted.
  - R168-07 (Low, POSSIBLE): the tester saw no "Team Info" entry in the project sidebar. `apps/web/src/shell/navigation.ts:28` does define it (`["team", "Team Info", "Manage", links.team]`), so this is unexplained. To confirm: the tester reloads on a clean build and checks the Manage group; if it is still missing, open a shell ticket (not this one, because the shell is not in #168's file list). Owner: Fazreen with the tester.
- Re-run by reviewer this round: none (no code change). CI on `eb80fcec`: all 14 checks pass (checked 2026-12-23). The merge of `main` after it still needs a green CI run.
- Decision: **PASS WITH WARNINGS** - no open Critical or High finding; all acceptance criteria Met. Open: R168-07 (Low, possible), the Figma visual check is done only by the tester's computed styles and eye (no screenshot), and @Trishan0 must approve again after the last push. Note: the same model wrote the code and this review, so it is not independent; the tester's run and the lead's approval are the independent evidence.
