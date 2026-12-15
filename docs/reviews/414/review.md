# Claude Review - #414 feat(m5): turn on self-approval for a project

## 1. Phase and reviewed revision
- Handoff: docs/reviews/414/handoff.md
- Module / developer / tool: M5 / Dulmina / Claude Code (Sonnet 5.5)
- Review range: fb5d81130e0d97f3a7b24187d469a9f78e18ac91...57565182682be5fcdf11fd9654ca06881730049d (branch 414-project-self-approval-switch, PR none)
- Revision check: handoff matches the code. Base equals `git merge-base origin/main`; 22 changed files match; after the reviewed SHA only `docs/reviews/414/handoff.md` changed; no AI trailers; all 3 commits carry `Refs #414`. `origin/main` has since moved to 3650f4df (see R414-02).
- Reviewer: Claude (Sonnet 5.5), 2026-12-15. Written in the same session as the implementation, so it is not an independent second pair of eyes; a human or fresh-session review is still needed.
- Skills applied: code-review, security-deployment-review (authorization surface only), documentation-consistency (Permission-Catalogue row 17 / K9, C-030)

## 2. Overall decision
**PASS WITH WARNINGS** - the write path is correct, audited and tested; the read route does not enforce the `project.view` it declares, and `main` has moved under the branch.
Blocking items: none. Fix R414-01 and R414-02 before the PR is marked ready.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R414-01 | Medium | `apps/api/src/modules/m5-platform/application/self-approval.service.ts:24`, `http/governance.controller.ts:36` | `GET /projects/{id}/governance` is tagged `@Requires("project.view")`, but `Requires` is only a metadata marker (`platform/http/requires.decorator.ts:1`; nothing reads `REQUIRES_ACTION`), and `get()` never calls `assertCan`. Scope resolution (`projects.repository.ts` `findForUserInTx`) only needs organization membership. So an org Member with no role in the project can read the setting; `project.view` (matrix row 10) allows only Owner/Admin and project PM/Developer. | In `get()`: `await this.permissions.assertCan(ctx, "project.view", { type: "project", id: projectId, organizationId: ctx.organizationId, projectId })` before the read, and add a test: org Member without a project role gets 403/404, not 200. | CONFIRMED (code trace; the int spec has no such case) | Open |
| R414-02 | Medium | `apps/api/openapi.json`, `packages/api-client/src/schema.ts`, `platform-access.http.module.ts` | `origin/main` is at 3650f4df and has changed these three files (a new audit controller). The generated files will conflict, and a stale spec fails the `openapi-drift` check. | Before opening the PR: `git fetch && git rebase origin/main`, re-run `pnpm openapi:generate`, commit the output; re-run the governance int spec. | CONFIRMED (`git diff --name-only fb5d8113 origin/main`) | Open |
| R414-03 | Low | `self-approval.service.ts:41-49` | The permission check runs before the transaction, so a PM demoted in between could still write. The window is milliseconds and the same pattern is used in `create-project.service.ts`. | None needed now; note for the membership ticket (#151) if it adds the sole-PM lock. | POSSIBLE | Open, accepted risk pending owner |
| R414-04 | Low | `governance.controller.ts:48-50` | The POST has both `@Requires` and the service's `assertCan`: correct, but if a real `@Requires` guard ships later (T-M5-007) the check runs twice. | None. | CONFIRMED | Info |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| PM turns it on, stays on after refresh | Met | Met | `governance.int.spec.ts` [AC-M5.4.G01-02] (POST then GET by a Developer); `governance-dom.spec.mjs` [AC-M5.4.G01-02] |
| PM can then approve own run, marked self-approval | Not verified | Partially met, M5 half only | K9 in `permissions.policy.spec.ts:239-245` and `permission.service.int.spec.ts:108` read the stored flag; the approve screen is #208 (ticket: Accept after F-07 #208). Needs a non-author run once #208 is on `main`. |
| Org admin who is not PM cannot change it | Met | Met | int [AC-M5.4.G01-05] (Owner: 403, row unchanged, no audit); [-06] Developer; dom read-only test |
| The change is audited | Met | Met | int [-02], [-03] (no duplicate), [-04] (`from`/`to`, actor = PM) |
| Match Figma 6800:22578 / 22935 / 23199 | Partially met | Partially met | Card, toast text and Cancel / Save match the frames; other cards are other tickets. Copy says "Project Manager" where Figma says "Project Managers and Developers": handoff flags it; Permission-Catalogue row 17 (PM only) wins. |
| FR-M5-089, BR-021, ADR-020 r3.1 | - | Met | `project.selfApproval.edit` PM-only in `permissions.matrix.ts:83` |
Not counted as requirements (proposals or open questions): route shape `POST …/set-self-approval`, schema location in M5, card location in M5 (all labelled ASSUMPTION in the handoff).

Rule checks: R2 (POST enforced; GET see R414-01), R3 (no other module's tables; M4 reads the flag only through `can()`), R4 (no contract, shared table, enum, audit action or error code changed; audit action and `from`/`to` details already existed), R5 (names from `contracts`), R11 (change and audit in one transaction, no network call inside it).

## 7. Security observations
Surface touched: authorization and governance settings. Checked: PM-only write enforced in the service; `ctx` from the session only (BE-20); cross-organization ID gives 404; archived project refused (409); body is a strict object; CSRF guard refuses a cross-site POST; row locked `FOR UPDATE` without a prior `FOR SHARE`, so there is no lock-upgrade deadlock; audit `details` carry only two booleans. No signer, sandbox, webhook or secrets involved. One gap: R414-01.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project integration …/governance.int.spec.ts` | PASS 10/10 | PASS 10/10 |
| `pnpm openapi:generate` | PASS | PASS, no diff on this branch |
| `pnpm test` (api) | PASS 681 | not re-run (run by the implementer in this session; commit hook runs typecheck) |
| `pnpm --filter @chainops/web test` | PASS 208 | not re-run; implementer's run in this session |
| M5 integration folder | FAIL then PASS | not re-run; the handoff reports 6 failures in 4 untouched files on a parallel run, 35/35 alone |
- Quality: the int spec uses real PostgreSQL and the real guard pipeline, covers allowed, refused (three roles), outsider, archived, bad body, cross-site and the no-duplicate-audit case. Web tests cover on, cancel, read-only, refusal and load failure. No `.skip` or `.only`; no secrets.
- Missing tests: org Member with no project role on GET (R414-01); delivered-twice is covered by the idempotent no-op test; no browser run against the real API.

## 9. Unverified items
- The parallel-run failures in cleanup / tenancy / notifications specs: shown as green when run alone, not proven to fail the same way on `main`. Verify by running the M5 integration folder on `main`.
- The visual match to Figma: no screenshot comparison was made; check on the running stack (`pnpm dev`, Governance tab) with PM, Owner and Developer accounts.
- "PM approves own run, marked self-approval": needs #208.

---

## Review round 2 - 2026-12-15
- Previous reviewed SHA: 57565182; new reviewed SHA: 5d758640 (base 3650f4df); delta reviewed: the fixup in `0364c2fc` plus the conflict resolutions (the branch was rebased, so no `git range-diff` pair was needed beyond the files below). Same session as the implementer, so not independent.
| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R414-01 | Open | Fixed and verified | `self-approval.service.ts` `get()` calls `assertCan("project.view")`; [AC-M5.4.G01-11] fails when the fix is removed and passes with it; spec 11 / 11 |
| R414-02 | Open | Fixed and verified | branch is on top of 3650f4df; `pnpm openapi:generate` makes no diff; audit and governance controllers both registered; web test script lists both specs |
| R414-03 | Open | Not fixed (accepted pending owner) | Low, same pattern as `create-project.service.ts` |
| R414-04 | Info | No action | |
- New findings: none. The `pnpm lint` root failure is a git-ignored local file, not part of the diff.
- Decision: **PASS WITH WARNINGS** - no open High or Medium finding; the "PM approves own run" step still needs #208 on `main` and a non-author run (ticket: Accept after #208).
