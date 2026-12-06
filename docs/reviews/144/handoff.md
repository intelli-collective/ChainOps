# Review Handoff - #144 Create-organization command and my-organizations endpoints

## 1. Phase
- Ticket: #144 / T-M5-013 - feat(m5): add create-organization command and my-organizations endpoints
- Module: M5 Platform & Access
- Developer: Fazreen Fathima (local git author)
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-06

## 2. Objective
Let a signed-in user create an organization (as its only Owner) and list their organizations, the projects they may see, and the actions they may take in a project (shown / disabled / hidden for the shell, IMP-M5-006).

## 3. Implemented
- `POST /orgs`: one transaction inserts the organization and its single Owner row; taken slug is refused (partial unique index, `ON CONFLICT DO NOTHING`, so racing creates give one winner).
- `GET /orgs`: the caller's own organizations with their role.
- `GET /orgs/{slug}/projects`: non-member, unknown slug and deleted org all give the same 404; then `org.view` is asserted. Owner/Admin see all live projects, a Member only projects where they hold a role.
- `GET /orgs/{slug}/projects/{id}/permissions`: one `evaluateMany` over every project-scope action, mapped to `ActionAvailability` by Error-Codes section 3.1.
- Slug rules (LATER-M5-005 decided here): 3-40 chars, `[a-z0-9]` with single hyphens, reserved list. Team-size list.
- `ActionAvailability` type added to `packages/contracts/src/m5/permission.ts` (copy of contracts.d.ts section 17).

## 4. Changed files
A apps/api/src/modules/m5-platform/application/orgs.service.ts
A apps/api/src/modules/m5-platform/domain/action-availability.ts (+ .spec.ts)
A apps/api/src/modules/m5-platform/domain/org-slug.rules.ts (+ .spec.ts)
A apps/api/src/modules/m5-platform/http/orgs.controller.ts
A apps/api/src/modules/m5-platform/http/orgs.schema.ts
A apps/api/src/modules/m5-platform/http/orgs.int.spec.ts
M apps/api/src/modules/m5-platform/infra/organizations.repository.ts
M apps/api/src/modules/m5-platform/infra/projects.repository.ts
M apps/api/src/modules/m5-platform/platform-access.http.module.ts
M packages/contracts/src/m5/permission.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-027-product-rules-findings-invitations-releases.md - rule 5 hide or disable
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - rules 1.5, 1.7, 7 (live roles, 404, scope in every query)
- docs/predev/04-Contracts/Error-Codes.md - section 3.1 (hide/disable per reason, UI messages)
- docs/predev/04-Contracts/Permission-Catalogue.md - `org.view`, `project.view`, project rows 10-33
- docs/predev/04-Contracts/contracts.d.ts - `ActionAvailability`
- Requirements: FR-M5-033, 034, 035, 036, 037; BR-024; IMP-M5-006
- Not approved / open: see section 8 (all `ASSUMPTION:` comments in code)

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Creator becomes the only Owner | Met | `orgs.int.spec.ts` [AC-T-M5-013-01] (one owner row, `addedByUserId` null; race test: one owner) |
| Non-member gets 404 for another org (no existence leak) | Met | [AC-T-M5-013-02]: same 404 body as unknown slug; ID-swap, deleted org, Member without project role, non-UUID |
| ActionAvailability test per role | Met | [AC-T-M5-013-03] Owner, Admin, PM, Developer, archived project (int) + `action-availability.spec.ts` (unit) |
| Duplicate slug refused (M5.3.F01) | Met | [AC-M5.3.F01-03] incl. case and whitespace |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run --project integration src/modules/m5-platform/http/orgs.int.spec.ts` (apps/api) | new int spec | PASS | 22 tests, real PostgreSQL |
| `pnpm exec vitest run --project integration src/modules/m5-platform` | all M5 int tests | PASS | 190 tests |
| `pnpm test` (apps/api) | unit | PASS | 331 tests |
| `pnpm lint` | all packages | PASS | after one fix in the int spec; re-run on the api folder only, then lint-staged ran on commit |
| `pnpm typecheck` | all packages | PASS | also ran in the commit hook |
- Coverage: UNAVAILABLE - not run.
- Not run, and why: `pnpm test:e2e` (no web screen in this ticket); `pnpm openapi:generate` (UNAVAILABLE - not checked whether the new routes need a regenerated `openapi.json`; reviewer to confirm).
- Test limitations: users are signed in through the real sign-in route; email verification is not required in the test config, so K2 (`EMAIL_NOT_VERIFIED`) is only covered by the unit mapping test.

## 8. Known limitations and unfinished items
- Contract (R4): `ActionAvailability` added to `packages/contracts`. Needs lead approval (lead path).
- No catalogue code exists for a taken or bad slug. It reuses `PLATFORM_VALIDATION_FAILED` (400, field `slug`). An `M5_ORG_SLUG_TAKEN` (409) would need the lead.
- `POST /orgs` and `GET /orgs` have no `@Requires` (no `org.create` action exists; same as `GET /auth/me`). `@Requires` is still only a marker (T-M5-007), so enforcement is in the service.
- No audit event for org creation (none in Jobs-and-Events; M5.3.F01 "None specified").
- Owner/Admin read-only list (`ORG_READ_ONLY_ACTIONS`, catalogue rows 13-19) is my reading of Error-Codes 3.1; `run.approve` is answered without a run, so it never shows SELF_APPROVAL_DISABLED here.
- Slug extras (no leading/trailing/double hyphen), reserved list, team-size list, name max 100 are assumptions, labelled in code.
- Response shapes are M5-internal types (no contract exists).
- Open questions for owners: all of the above.

## 9. Git
- Base branch: main
- Base commit SHA: 0700f16be718170beb13417b362517e4495f7e0d
- Implementation branch: 144-orgs-action-availability
- Reviewed implementation commit SHA: 8d17e124e81ceebfc8d70b71d74504dc9dfcf428
- Pushed to origin: yes
- Working tree at handoff: clean except this handoff file
- PR: https://github.com/intelli-collective/ChainOps/pull/358 (draft)

## 10. Instructions for Claude's review
- Review range: `0700f16...8d17e12`
- Focus first on: `organizations.repository.ts` and `projects.repository.ts` (visibility and scope in every query), `orgs.service.ts` (404 uniformity, `org.view` check), `action-availability.ts` (mapping vs Error-Codes 3.1)
- Security surfaces touched (A-K from the security invariants): authorization / tenant isolation (permissions and org visibility)
- Documentation consistency check needed: yes - hide/disable mapping vs Error-Codes 3.1 and Permission-Catalogue rows 13-19
- Commands to re-run: the int spec and `pnpm test` above
- Out of scope, don't review: `docs/reviews/133`, other modules

## Fix round 1
- New reviewed commit SHA: 2f069f3 (the `fixup!` was autosquashed into the implementation commit; base unchanged, 0700f16). Previous reviewed SHA: 8d17e12 (round 1) and 76b2941 (the fixup before squashing). The code tree is identical to 76b2941. Use `git range-diff 0700f16..8d17e12 0700f16..2f069f3`.
- Lead approval of the contracts change (R144-01): the developer reports the lead approves on the PR. UNAVAILABLE - the PR is not open yet, so no name or date is recorded.
| Finding | What changed | Files | Evidence |
|---|---|---|---|
| R144-04 | `findVisibleInTx` filters by project ID in SQL; the ID is lower-cased and a non-UUID is a 404 before any query | `infra/projects.repository.ts`, `application/orgs.service.ts` | int tests: upper-case ID 200, non-UUID 404 |
| R144-05 (part) | Owner/Admin on an archived project tested; K2 test waits for R144-03 | `http/orgs.int.spec.ts` | 24 int tests PASS |
- Commands re-run: `vitest run --project integration .../orgs.int.spec.ts` PASS 24; eslint on `m5-platform` clean; `pnpm typecheck` PASS.
- Not fixed, owner decision needed: R144-01 (lead approval of the contracts change, or keep the type inside M5), R144-02 (`@Requires` for session-only routes), R144-03 (email verification on create and list).
