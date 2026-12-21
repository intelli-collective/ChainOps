# Review Handoff - #150 change roles, remove and leave

## 1. Phase
- Ticket: #150 / P-06 - feat(m5): change roles, remove and leave (absorbs #218)
- Module: M5 Platform & Access (with the M3 member-removal hook)
- Developer: Fazreen Fathima
- Development tool: Claude Code (Claude Sonnet 5.5)
- Date: 2026-12-21

## 2. Objective
An Owner or Admin can change a member's organization role or remove them, and a member can leave. A removed person loses access at once and disappears from the run-approver list and alert recipients. The last Owner can't leave.

## 3. Implemented
- M3 `removeRecipientInTx` (C-030), in its own `MonitoringMemberHooksModule`; a rule left with no named recipient switches to default recipients
- M5 commands: organization role change, organization removal, leave, project member removal, project role change; `setRunApprovers` is still the fail-closed stand-in (#151)
- Sole-PM check inside the transaction, with the affected project rows locked
- Members list (search, role filter, role counts, cursor paging) and four routes under `/api/v1/orgs/{slug}`
- `PlatformMembershipHttpModule`; the `MEMBERSHIP_COMMANDS` binding moved there from `PlatformAccessModule`
- People page: members table, role cards, Manage dialog, remove and leave dialogs; Members now see the list
- Regenerated `openapi.json` and `api-client`

## 4. Changed files
`apps/api/src/modules/m3-monitoring/`
- A application/member-hooks.service.ts, infra/alert-recipients.repository.ts, monitoring-member-hooks.module.ts, public/member-hooks.facade.ts
- M public/member-hooks.int.spec.ts

`apps/api/src/modules/m5-platform/`
- A application/membership.service.ts, application/org-members.service.ts, http/members.{controller,schema,int.spec}.ts, infra/membership.repository.ts, infra/org-member-list.repository.ts, platform-membership.http.module.ts
- M application/temp-stand-in.providers{,.spec}.ts, platform-access.module.ts, public/membership-commands.facade.ts, public/membership-commands.int.spec.ts

Other API
- M apps/api/src/app.module.ts, apps/api/openapi.json, apps/api/test/support/m3/alert-rules.ts
- A apps/api/test/support/m5/members-http.ts

`apps/web/`
- M package.json; features/m5-platform/people/{people-screen.tsx,people-screens.spec.mjs,people.module.css}
- A features/m5-platform/people/{action-error.tsx,member-dialogs.tsx,members-api.ts,members-section.tsx,members.ts,use-members.ts,members.spec.mjs,members-dom.spec.mjs,test-api-stub.mjs}

Generated: M packages/api-client/src/schema.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md - rule 4 (removal, role change), rule 5 (hide or disable)
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - rules 1.5, 4, 7
- docs/predev/04-Contracts/Contract-Catalogue.md - C-030
- docs/predev/04-Contracts/Permission-Catalogue.md - rows 1, 2, 4, 5, 11
- docs/predev/04-Contracts/Jobs-and-Events.md - events 32, 43, 44, 45
- docs/predev/04-Contracts/Error-Codes.md - `M5_SOLE_PM`, `M5_FORBIDDEN`, `M5_PROJECT_ARCHIVED`
- docs/predev/03-Shared-Data/Shared-Tables.md - T-05, T-08, T-09
- Figma page 6290:39578: 6290:39997, 6801:23040, 6801:23078
- Requirements: BR-024, FR-M5-093, FR-M4-033
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Change a role: the menu shows it and that person's rights change | Met | `[AC-M5.5.F03-15]` (members.int.spec.ts); local screen check |
| Remove a signed-in member: their next click is refused | Met | `[AC-M5.5.F03-17]`; local screen check (404) |
| Removed member is gone from the approver list and alert recipients | Met (tests only) | `[AC-M5.5.F03-17]`, `[AC-M5.5.F03-01]`; not checked in the browser |
| The last Owner cannot leave | Met | `[AC-M5.5.F03-04]`, `[AC-M5.5.F03-18]`; Leave disabled on screen |
| [#150] Removed member loses access immediately | Met | `[AC-M5.5.F03-17]` |
| [#218] Contract suite passes | Met | member-hooks.int.spec.ts, stand-in and real |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | all workspaces | PASS | 7/7 tasks |
| `pnpm lint` | all workspaces + root | FAIL | root Prettier flags only `apps/web/next-env.d.ts`, not in this diff |
| `pnpm --filter @chainops/api exec vitest run m5-platform m3-monitoring` | API, unit + integration | PASS | 77 files; 890 passed, 2 skipped |
| `pnpm --filter @chainops/api exec vitest run` | whole API | NOT RUN | started locally, not finished at handoff; CI on PR 514 pending |
| `pnpm --filter @chainops/web test` | web, first group | FAIL | 120 pass, 1 fail: `[#91]` token drift, a known Windows failure |
| web test script, second (`register-test-modules`) group run alone | web, DOM and screen tests | PASS | 269 passed; the `test:m3` part was not run |
| Playwright script against the local Compose stack | People page | PASS | role change, removal (next request 404), leave, no page errors |
- Coverage: UNAVAILABLE - not collected
- Not run, and why: full API suite (unfinished), `test:m3` web script (not reached), `pnpm test:e2e` (no spec for this page)
- Test limitations: M3 hook is its stand-in in the M5 contract suite; the browser check had no project, so no approvers or alert rules

## 8. Known limitations and unfinished items
- Project role change and removal have no HTTP route or screen; they come with #168
- Figma: no sorting, status filter or results-per-page; the Manage menu has no design and is a small dialog
- ASSUMPTION (M3 owner): a rule with no named recipient left switches to default recipients; no `m3.alert_rule.changed` event is written for it and the rule version is not bumped
- The organization role change is not part of C-030 (no contract change)
- A removal blocked by the sole PM of an archived project needs that project restored first
- A project created by the person while they are being removed is not covered by the row locks
- PR is well over the 600-line aim
- `main` moved by 6 commits (#290) after the branch point; `git merge-tree` shows no conflict
- Open questions for owners: M3 - the default-recipients fallback

## 9. Git
- Base branch: main
- Base commit SHA: d03b97155cec5e5f6fe9a91cc87e772c7f29d65a
- Implementation branch: 150-change-roles-and-remove-members
- Reviewed implementation commit SHA: 1b14cf89875e70913c9c6d86f5705f3dd25a57e4
- Pushed to origin: yes
- Working tree at handoff: clean apart from this file
- PR: https://github.com/intelli-collective/ChainOps/pull/514 (draft)

## 10. Instructions for Claude's review
- Review range: `d03b97155cec5e5f6fe9a91cc87e772c7f29d65a...1b14cf89875e70913c9c6d86f5705f3dd25a57e4`
- Focus first on: `membership.service.ts` (authorization, the `SOLE_PM` pass-through, locks), `membership.repository.ts`, `org-members.service.ts` (who sees what), `alert-recipients.repository.ts`
- Security surfaces touched (A-K from the security invariants): permissions and tenant scoping; roles are read live
- Documentation consistency check needed: yes - audit actions, error codes and permission rows against the Rule-0 files
- Commands to re-run: `vitest run membership-commands members.int member-hooks`
- Out of scope, don't review: `apps/api/openapi.json`, `packages/api-client/src/schema.ts` (generated)

## Fix round 1

- New reviewed commit SHA: 36705c47d632e2027b616656e12ab29ad0863a24
- Previous reviewed SHA: 1b14cf89875e70913c9c6d86f5705f3dd25a57e4
- Rebased: yes. New base 2488d3cb054e1faceb3f7e617da18dd5a03d6845; old pair d03b97155cec5e5f6fe9a91cc87e772c7f29d65a / 1b14cf89875e70913c9c6d86f5705f3dd25a57e4
- `git range-diff d03b97155cec5e5f6fe9a91cc87e772c7f29d65a..1b14cf89875e70913c9c6d86f5705f3dd25a57e4 2488d3cb054e1faceb3f7e617da18dd5a03d6845..36705c47d632e2027b616656e12ab29ad0863a24`
- One rebase conflict: `apps/web/package.json` test script (kept #165's specs and this ticket's two)

| ID | What changed | Files | Test evidence |
|---|---|---|---|
| R150-01 | Merged the two type imports; formatted | public/membership-commands.int.spec.ts | `prettier --check` on every changed file (generated excluded): PASS |
| R150-02 | The create transaction holds the creator's organization membership `FOR SHARE` and checks `project.create` again | application/create-project.service.ts, platform-access.http.module.ts | `[AC-M5.5.F03-24]` (unit; no two-connection test) |
| R150-03 | Role change and both removals hold the actor's membership and call `can()` again inside the transaction; actor and target rows locked in user-ID order | application/membership.service.ts, infra/membership.repository.ts | `[AC-M5.5.F03-21]`, `-22`, `-25` (two Admins remove each other: one 204, one 404) |
| R150-05 | The list returns `solePm` per project; Remove and Leave are disabled with the reason | application/org-members.service.ts, http/members.controller.ts, web people/{members.ts,member-dialogs.tsx,members-section.tsx} | `[AC-M5.5.F03-12]`; people specs |
| R150-07 | A Member sees the column as "Shared projects" (differs from Figma's "Projects") | web people/members-section.tsx | members-dom.spec.mjs |
| R150-08 | A refused list request is shown by its code (`ErrorDisplay`), not as a load failure. A known code shows no correlation ID, as elsewhere in the app | web people/members-section.tsx | members-dom.spec.mjs |
| Missing tests | Non-member role change (404); another organization's user ID (no effect) | members.int.spec.ts, membership-commands.int.spec.ts | `[AC-M5.5.F03-26]`, `-23` |

Not fixed:
- R150-04, partly: no seed change. The #290 screens (now on `main`) let a tester name the demo developer on "Released event volume" and read the recipients back, so the alert-recipient half of test step 3 can be run by hand (not run by the developer). The approver-list half has no screen until #151: the lead decides whether to move it there.
- R150-06: unchanged; the M3 owner decides.
- `leaveOrganization` makes no second `can()`: the actor is the target, whose locked row is already re-checked.

| Command | Result | Notes |
|---|---|---|
| `pnpm typecheck` | PASS | 7/7 |
| `vitest run m5-platform m3-monitoring create-project demo-seed-alert-rules` | PASS | 80 files; 921 passed, 2 skipped |
| web test script, first `node --test` part | FAIL | 126 pass, 1 fail: `[#91]` token drift, known Windows failure |
| web test script, DOM part and `test:m3` part | PASS | 277 and 38 passed |
| `pnpm lint` | FAIL locally | only `apps/web/next-env.d.ts`, which is not in this diff. Section 7's lint row was incomplete: CI also failed on R150-01 |
| whole API suite, browser check | NOT RUN | after the fixes; CI covers the suite |
