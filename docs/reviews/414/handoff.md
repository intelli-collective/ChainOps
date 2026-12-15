# Review Handoff - #414 feat(m5): turn on self-approval for a project

## 1. Phase
- Ticket: #414 / G-01 - feat(m5): turn on self-approval for a project
- Module: M5 Platform & Access (screen sits on the Governance settings tab)
- Developer: Dulmina (picked up from Fazreen's unstarted ticket)
- Development tool: Claude Code (Sonnet 5.5)
- Date: 2026-12-15

## 2. Objective
The project PM can switch "Allow self-approval" on the Governance tab; the setting persists across a refresh, only the PM can change it, and each change is audited.

## 3. Implemented
- `SelfApprovalService` (get + `setSelfApproval`): `project.selfApproval.edit` check, `SELECT … FOR UPDATE` on the project row, update of T-07 `allow_self_approval`, `m5.project.self_approval_changed` (`from`/`to`) in the same transaction. Same value again: success, no second audit event.
- `MembershipCommandsFacade`: C-030 token now binds `setSelfApproval` to the real service; the other five methods still fail closed (TEMP-STAND-IN, `notReady`).
- `GovernanceController`: `GET /projects/{projectId}/governance` (`project.view`) and `POST /projects/{projectId}/governance/set-self-approval` (`project.selfApproval.edit`).
- OpenAPI + generated api-client regenerated.
- Web: `features/m5-platform/governance/` (self-approval card, Cancel / Save changes, saved toast, read-only state), the `settings/governance` page now renders it, `#m5/governance` alias, specs added to the web test script.

## 4. Changed files
22 files, +1279 / -18. Run `git diff --name-status fb5d8113...57565182`.
- API: `apps/api/src/modules/m5-platform/{application,http,infra,public}` and the two module files, `apps/api/openapi.json`
- Client: `packages/api-client/src/schema.ts` (generated)
- Web: `apps/web/src/features/m5-platform/governance/*`, `apps/web/src/app/orgs/[orgSlug]/projects/[projectId]/settings/governance/page.tsx`, `apps/web/package.json`

## 5. Approved references
- `docs/predev/04-Contracts/Permission-Catalogue.md` - row 17 `project.selfApproval.edit` (PM only, K5, K6), K9
- `docs/predev/04-Contracts/Contract-Catalogue.md` - C-030 `setSelfApproval`
- `docs/predev/04-Contracts/Jobs-and-Events.md` / `contracts.d.ts` - audit action `m5.project.self_approval_changed`
- `docs/predev/02-Platform/API-Conventions.md` - API-06, API-07
- `docs/predev/02-Platform/Backend-Conventions.md` - BE-12, BE-20 (ctx from session)
- ADR-020 rule 3.1, ADR-027 rule 5 (hide / disable), FR-M5-089, BR-021
- Figma page 6290:39578, frames 6800:22578, 6800:22935, 6800:23199
- Not approved / open: see section 8

## 6. Acceptance criteria
| AC (ticket "How to test") | Status | Evidence |
|---|---|---|
| PM turns it on; stays on after refresh | Met | `governance.int.spec.ts` [AC-M5.4.G01-02]; `governance-dom.spec.mjs` [AC-M5.4.G01-02] |
| The PM can then approve their own run, marked self-approval | Not verified | `can()` K9 already reads `allowSelfApproval` (`permissions.policy.ts:103`); the approve screen is #208 (M4, not merged) |
| Org admin / Owner who is not PM cannot change it | Met | int [AC-M5.4.G01-05] (403 `M5_FORBIDDEN`, row unchanged); dom [AC-M5.4.G01-05] (read-only, no Save) |
| The change is audited | Met | int [AC-M5.4.G01-02], -03 (no duplicate), -04 (`from`/`to`) |
| Developer refused; outsider 404; archived 409; strict body; cross-site POST | Met | int [AC-M5.4.G01-06] … [-10] |
| Screen matches Figma | Partially met | Card only; other cards in the frame belong to other tickets (section 8) |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api typecheck` | api | PASS | also run by the commit hook |
| `pnpm exec eslint apps/api/src/modules/m5-platform apps/web/src/features/m5-platform/governance` | lint | PASS | |
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/governance.int.spec.ts` (in `apps/api`) | new int spec | PASS | 10 / 10, real PostgreSQL |
| `pnpm test` (in `apps/api`) | api unit | PASS | 85 files, 681 tests |
| `pnpm exec vitest run --project integration src/modules/m5-platform` | all M5 int | FAIL then PASS | First run: 6 failures in 4 files (cleanup, notifications table, tenancy), deadlock 40P01 and row-count errors. The same 4 files alone: 35 / 35 PASS. Looks like parallel-run interference on a shared database; none touches this change. Not proven pre-existing on `main`. |
| `pnpm --filter @chainops/web test` | web | PASS | 208 tests incl. 10 new |
| `pnpm openapi:generate` | drift | PASS | output committed |
- Coverage: UNAVAILABLE - runner coverage not enabled
- Not run, and why: `pnpm test:e2e` (stack not running); full `pnpm test:int` (only the M5 folder run); no manual browser check of the real page
- Test limitations: web tests stub `#api/client`; no browser run against the real API

## 8. Known limitations and unfinished items
- ASSUMPTION: route shape `POST …/governance/set-self-approval` follows API-07 (verb sub-resource). If the lead wants `PUT`, only `governance.controller.ts` and `governance-api.ts` change.
- ASSUMPTION: request / response schemas live in M5 (`http/governance.schema.ts`), not `packages/contracts` (API-21 would put them there). Same as `orgs.schema.ts`.
- ASSUMPTION: the card lives under `features/m5-platform/governance/` although #151 says the tab is M4; the page file imports it. If M4 wants the tab, the card moves.
- Figma frame shows more cards (approver list, two approvals, deployment approval). Not drawn: they belong to #151, P-27 and deployment tickets. Page copy says "Only the Project Manager" (matrix row 17, PM only); the Figma text says "Project Managers and Developers with approval access".
- C-030's other five methods stay fail-closed until the membership tickets.
- The "PM can approve own run" step needs #208 on `main`.
- Open questions for owners: Fazreen (M5) - OK to take #414 and the card location? Trishan (lead) - route shape and schema location above; Figma copy vs matrix row 17.

## 9. Git
- Base branch: main
- Base commit SHA: fb5d81130e0d97f3a7b24187d469a9f78e18ac91
- Implementation branch: 414-project-self-approval-switch
- Reviewed implementation commit SHA: 57565182682be5fcdf11fd9654ca06881730049d
- Pushed to origin: no
- Working tree at handoff: untracked `docs/reviews/209/`, `docs/reviews/98/figma/` (not part of this ticket) and this file
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `fb5d81130e0d97f3a7b24187d469a9f78e18ac91...57565182682be5fcdf11fd9654ca06881730049d`
- Focus first on: `self-approval.service.ts` (permission before write, row lock, archive check, audit in same transaction), `projects.repository.ts` (`setSelfApprovalInTx`), `governance.controller.ts` (`@Requires` on both routes), `membership-commands.facade.ts` (still fails closed for the rest)
- Security surfaces touched (A-K from the security invariants): authorization / permissions and governance settings. No signer, sandbox, webhook or secrets.
- Documentation consistency check needed: yes - Permission-Catalogue row 17 and K9 vs Figma copy; C-030 wording vs the partial real binding
- Commands to re-run: the governance int spec; `pnpm --filter @chainops/web test`; `pnpm openapi:generate` (expect no diff)
- Out of scope, don't review: `docs/reviews/209`, `docs/reviews/98`, generated `schema.ts` beyond the two new paths

## Fix round 1
- Previous reviewed SHA: 57565182682be5fcdf11fd9654ca06881730049d (base fb5d81130e0d97f3a7b24187d469a9f78e18ac91)
- New reviewed SHA: 5d758640a56ccc04dab348cdd17baf51cefcb436 (base 3650f4dfd6486a2fa633427097fd303a24487282). Branch rebased onto `origin/main`; compare with `git range-diff fb5d8113..57565182 3650f4df..5d758640`. The fix is folded into `0364c2fc` (fixup, autosquashed).

| Finding | What changed | Files | Test evidence |
|---|---|---|---|
| R414-01 | `get()` now calls `assertCan(ctx, "project.view", project)` before reading | `apps/api/src/modules/m5-platform/application/self-approval.service.ts` | new int test [AC-M5.4.G01-11] (org Member with no project role): FAILS without the fix, PASSES with it; spec now 11 / 11 |
| R414-02 | Rebased onto 3650f4df. Conflicts: `platform-access.http.module.ts` (both `AuditController` and `GovernanceController` kept), `apps/web/package.json` test script (audit and governance specs both kept), `openapi.json` and `schema.ts` taken from main and regenerated | those four files | `pnpm openapi:generate` gives no diff after the rebase |

Commands re-run on the rebased tree:
- `pnpm typecheck`: PASS
- governance + audit int specs (api): 21 / 21 PASS
- `pnpm test` (api): 686 PASS
- `pnpm --filter @chainops/web test`: PASS (77 + 218 tests)
- `pnpm lint`: FAIL on the root Prettier check of `.github/modernize/.runtime/agent-hooks/guardModernizeDelegation.mjs`, a git-ignored local file that is not in the repo or this diff. All package lints passed.

Not fixed: R414-03 (permission check before the transaction, Low, same pattern as `create-project.service.ts`) and R414-04 (info). Owner decision pending: Fazreen / Trishan.
