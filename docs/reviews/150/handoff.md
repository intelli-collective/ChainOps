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
