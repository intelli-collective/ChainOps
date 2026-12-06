# Claude Review - #144 Create-organization command and my-organizations endpoints

## 1. Phase and reviewed revision
- Handoff: docs/reviews/144/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (claude-sonnet-5-5)
- Review range: 0700f16...8d17e12 (branch 144-orgs-action-availability, PR none)
- Revision check: handoff matches the code (base SHA, 12 changed files, only `docs/reviews/144/handoff.md` after the reviewed SHA; no co-author trailers; no `.only`/`.skip`)
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-06. Same tool wrote the code and this review: a human reviewer should weigh that.
- Skills applied: code-review + security-deployment-review (authorization / tenant isolation only) + documentation-consistency

## 2. Overall decision
**FAIL** - one High finding: a change to `packages/contracts` that the ticket does not list and that has no recorded lead approval (R4).
Blocking items: R144-01

## 3. Critical findings
None

## 4. High findings
### R144-01 `ActionAvailability` added to `packages/contracts` without recorded approval
- File: packages/contracts/src/m5/permission.ts:142
- Evidence: the ticket's expected files are only `http/orgs*` and `application/orgs*`; AGENTS.md R4 and section 8.1 say a contracts change needs the ticket to say so and the owners to approve (lead path). The handoff (section 8) says "Needs lead approval"; none is recorded. The type does match `contracts.d.ts` section 17 (name, members, order).
- Impact: the lead-owned package changes before the lead agreed. Other modules and the web app can now import the type.
- Recommended fix: either get the lead's approval on the PR (then mark this Accepted by <lead, date>), or keep `ActionAvailability` M5-internal (for example in `domain/action-availability.ts`) and move it to contracts in a lead-approved ticket. Both are small; the code uses the type in three files.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R144-02 | Medium | apps/api/src/modules/m5-platform/http/orgs.controller.ts:69,86 | `POST /orgs` and `GET /orgs` have neither `@Requires` nor `@Public`. AGENTS.md R2 says every route has exactly one. The handoff names this (same as `GET /auth/me`), but no owner has accepted it, and a future route-enumeration test (module AGENTS.md) will fail on it. | Owner decides: a new action code (lead, Permission-Catalogue) or an agreed `@Public`-style marker for "session only". Record the decision. | CONFIRMED | Open - owner decision |
| R144-03 | Medium | apps/api/src/modules/m5-platform/application/orgs.service.ts:56 and :90 | Email verification is not checked on `createOrganization` and `listMine`. ADR-019 rule 9.3: with `CHAINOPS_EMAIL_VERIFICATION=required` an unverified account "can do nothing except resend verification and sign out". `can()` applies K2 to every other org action, so an unverified user cannot list projects but can create organizations. No global guard enforces it yet (`git grep EMAIL_NOT_VERIFIED` in `http/` finds none). | Confirm which ticket adds the session-level K2 check; if none, check it here. Add an int test for `required` mode. | CONFIRMED gap; whether another ticket covers it is POSSIBLE | Open - owner decision |
| R144-04 | Low | apps/api/src/modules/m5-platform/application/orgs.service.ts:146 | The permissions route loads every visible project of the organization to test one ID, and compares the ID as a case-sensitive string (an upper-case UUID gives 404). | Add `ProjectsRepository.findVisibleInTx(tx, scope, userId, orgRole)` that filters by ID. | CONFIRMED | Open |
| R144-05 | Low | apps/api/src/modules/m5-platform/http/orgs.int.spec.ts | No integration test for `EMAIL_NOT_VERIFIED` (K2) or for an Owner/Admin on the archived project's availability. Unit test covers the mapping only. | Add both; the first depends on R144-03. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Creator becomes the only Owner (FR-M5-034, BR-024) | Met | Met | `organizations.repository.ts` `insertWithOwnerInTx` (one tx, owner row); int test [AC-T-M5-013-01] incl. race; DB unique index on owner |
| Non-member gets 404 for another org (FR-M5-037) | Met | Met | [AC-T-M5-013-02]: same 404 body as unknown slug; deleted org; ID swap; Member without project role |
| ActionAvailability test per role (IMP-M5-006) | Met | Met | [AC-T-M5-013-03] Owner, Admin, PM, Developer, archived; mapping matches Error-Codes 3.1 table row by row |
| Duplicate slug refused (M5.3.F01) | Met | Met | [AC-M5.3.F01-03] case and whitespace; refusal uses `PLATFORM_VALIDATION_FAILED` (see section 9) |
| Existing users can create another org (FR-M5-035/036) | Met | Met | [AC-M5.3.F01-02] |
Not counted as requirements (proposals or open questions): slug extras, reserved list, team sizes, name max 100, read-only action list (`ORG_READ_ONLY_ACTIONS`): all labelled ASSUMPTION in code.

## 7. Security observations
Surfaces checked: authorization and tenant isolation (A-K letters not listed in the handoff; I used the handoff's own label).
- Every organization query puts the caller's `userId` and the org in the WHERE; slug is unique only among live orgs. Non-member, unknown and deleted org give the same body (status, code, detail).
- Project visibility is applied in SQL (`isNotNull(projectMembers.userId)` for Members); the permissions route cannot reach a project outside it.
- Roles are read live on each call; `can()` stays the only decision point (service uses the `PERMISSION_SERVICE` token, not the class). A missing decision defaults to a denial.
- The caller is always the session user; no user or org ID from the body. Body schema is strict. CSRF guard and idempotency interceptor apply (tested by the real pipeline).
- No secrets in tests (`<TEST_PASSWORD>1` placeholder). No raw SQL.
- Findings: R144-02, R144-03.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `vitest run --project integration .../orgs.int.spec.ts` (apps/api) | PASS 22 | PASS 22 (code unchanged since 8d17e12) |
| `vitest run --project integration src/modules/m5-platform` | PASS 190 | not re-run (ran once in the implementation session after the last code change) |
| `pnpm test` (apps/api) | PASS 331 | partly re-run: M5 domain unit tests PASS 169 |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run (ran in the commit hooks of all three code commits) |
- Coverage and the quality of the tests: coverage not run. Tests use the real Nest pipeline and PostgreSQL, negative paths are covered, and the race test checks the database state. Good.
- Missing tests: R144-05.

## 9. Unverified items
- Whether the new routes need an OpenAPI regeneration: no `openapi.json` is tracked in this repo (`git ls-files | grep -i openapi` is empty), so nothing to regenerate yet.
- `PLATFORM_VALIDATION_FAILED` for a taken slug: no `M5_ORG_SLUG_TAKEN` exists in Error-Codes.md. This is a documented, labelled workaround, not a finding; the lead decides if a 409 code is wanted. Verify with the lead.
- Hide/disable reading of "Owner/Admin read-only" as catalogue rows 13-19: verify with the M5 owner.
