# Claude Review - #134 feat(m5): add members directory, context factory and pusher matching

## 1. Phase and reviewed revision
- Handoff: docs/reviews/134/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (claude-sonnet-5-5)
- Review range: 9ca13bde82373e3b12c73bd4260604d7b0248c82...356c2d2dcd8e33ca64c4d4df2346d751b4a91752 (branch 134-members-directory-context-factory, PR none)
- Revision check: handoff matches the code. The merge-base equals the stated base, the 12 changed files match, and `fa12def` adds only `docs/reviews/134/handoff.md`. No `Co-authored-by` trailer in the range. All five commits are Conventional with `Refs #134`.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-06. Same model and session family as the implementer, so this is not an independent model check.
- Skills applied: code-review + security-deployment-review (session and tenant scoping only) + documentation-consistency (C-003, C-033, ADR-026 r12, ADR-018 r3.5)

## 2. Overall decision
**FAIL** - acceptance criterion 3 ("Archived project → ingress refused with the documented result") is not met in this PR, and the ticket scope item "project-active check for webhook ingress" is not delivered. The code that is present is correct and well tested.
Blocking items: R134-01

## 3. Critical findings
None.

## 4. High findings
### R134-01 Project-active check and archived-project ingress result are not delivered
- File: apps/api/src/modules/m5-platform/application/temp-stand-in.providers.ts:36 (`PROJECT_LIFECYCLE_SERVICE` is still the fail-closed TEMP-STAND-IN); ticket scope bullet 2 and acceptance bullet 3.
- Evidence: the diff has no lifecycle code. `findProjectMemberByEmail` is tested to match archived projects (`members-directory.int.spec.ts`, "an archived project still matches"), but nothing in this PR makes an archived project refuse ingress or returns `project_archived`. The handoff itself says "Partially met". Contract-Catalogue C-033 lists `getLifecycle` as M5-provided; on this branch calling it throws `TEMP-STAND-IN`.
- Impact: the ticket cannot close as written. A webhook for an archived project cannot be refused with the documented result until `getLifecycle` is real (#143, still open) and M1 ingress uses it.
- Recommended fix: the owner or lead picks one and records it on #134: (a) split AC 3 and the lifecycle scope item to #143 and the M1 ingress ticket, then re-scope #134; or (b) after #143 merges, rebase and add a C-033 test here showing an archived project gives `lifecycle: "archived"` for the ingress caller. Do not mark AC 3 Met on the strength of the directory test alone.
- Status: CONFIRMED - Open. This is a ticket-split gap, not a code defect, so only a human owner can accept it (name and date to be recorded).

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R134-02 | Medium | application/members-directory.service.ts:59 | `getUserSummaries` ignores `ctx`: any context, in any organization, resolves any user ID to name and e-mail. The Catalogue says directory reads are scoped to a project the caller is working in. The handoff discloses the assumption, but no test pins it and no owner has approved it. | Owner decision. Options: require the user to share an organization with `ctx.organizationId` (removed users then stop resolving), or keep and record the decision in `Deferred-Decisions/M5.md`. Add a test for the chosen rule. | CONFIRMED behaviour; impact POSSIBLE (needs a leaked user ID) | Open |
| R134-03 | Medium | application/members-directory.service.ts:73, application/call-context.service.ts:99 | C-003 says "`UnavailableError` on DB failure". Both `read()` wrappers implement it, but no test makes the database fail. | Add a unit test per service with a `database.db.transaction` that rejects, expecting `UnavailableError("database")` and not an empty answer or `null`. | CONFIRMED | Open |
| R134-04 | Low | application/members-directory.service.ts:33,46 | `findProjectMemberByEmail` and `filterCurrentProjectMembers` scope by `ctx.organizationId` only, not `ctx.projectId`. A context working in project A can query project B of the same organization. | Owner decision. If C-003's "project the caller is working in" is meant strictly, refuse or return empty when `ctx.projectId` differs from `projectId`. Otherwise note it as accepted. | POSSIBLE | Open |
| R134-05 | Low | public/members-directory.int.spec.ts:92,100 | Test IDs `[AC-T-M5-011-02]` do not follow TST-02, and AC 1 and AC 3 have no tagged test. The ticket has no S-REQ AC IDs, so the scheme is unclear. | Agree one tag per ticket bullet (for example `[T-M5-011.AC1]`) and tag every covering test. | CONFIRMED | Open |
| R134-06 | Low | application/call-context.service.ts:23 | The application layer imports a type from `http/request-scope.ts`, and the public facade imports `requestScopeOf` from `http/`. The usual direction is http to application. Lint passes, so it is allowed today. | Move `RequestScope` to `application/` (or a domain type) so only `http/` knows about the request. | POSSIBLE | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC 1 Contract suites pass | Met | Met | I re-ran both suites: 30 tests pass (stand-in and real). |
| AC 2 Unmatched pusher gives no user (run author null) | Met | Met | `members-directory.int.spec.ts:92-106`: stranger, blank and former member all give `null`. |
| AC 3 Archived project: ingress refused with the documented result | Partially met | Not met | See R134-01. |
| Scope: MembersDirectory and CallContextFactory per contracts | Met | Met | `public/members-directory.facade.ts`, `public/call-context-factory.facade.ts` implement `m5.MembersDirectory` and `m5.CallContextFactory`; `contracts.d.ts` unchanged. |
| Scope: C-033 project-active check | Not stated | Not met | See R134-01. |
| Scope: replace TEMP-STAND-IN bindings | Met | Met for the two C-003 tokens | `platform-access.module.ts` binds both; `temp-stand-in.providers.ts` no longer lists them. The other three tokens stay temporary, which is correct for this ticket. |

Not counted as requirements (proposals or open questions): the handoff's three `ASSUMPTION:` items (`:slug` and `:projectId` path names, unscoped summaries, org-scoped matching), and the open question about routes without an org.

## 7. Security observations
Surfaces checked: authentication and session use, and tenant scoping (the A-K letters were not looked up; none of the checks below needed them).
- ctx source: `fromRequest` reads only the guard-verified session (a private symbol key) and `request.params`. A test puts conflicting values in the body, query and headers and shows they are ignored. A route without a session gives 401.
- No roles in ctx; `forSystem` is a pure builder that takes a closed `SystemComponent`.
- API-06: a non-member, unknown slug, other-org project, deleted project and malformed ID all give the same `PLATFORM_NOT_FOUND`. Malformed IDs are rejected before the database.
- No secrets: summaries select explicit columns, so `password_hash` and the backoff columns never leave. Fixtures use placeholders.
- SQL is Drizzle-parameterized. There is no new route, so R2 does not apply. No network call inside a transaction.
- Outside this diff, for the M1 and M4 owners (POSSIBLE): the pusher e-mail comes from git data and can be set by anyone with push rights, so a run can be attributed to another member. Per ADR-026 r12.4 and ADR-028 this only affects who is notified, not approval rights. If M4 later uses `triggered_by_user_id` for self-approval, revisit.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm exec vitest run --project integration` on the two contract specs (apps/api) | PASS (30) | PASS (30 tests, 2 files) |
| `pnpm exec vitest run --project integration src/modules/m5-platform` | PASS (214) | not re-run |
| `pnpm test` (apps/api) | PASS (331) | not re-run |
| `pnpm lint` and `pnpm typecheck` | PASS | not re-run (the commit hook runs them) |
- Coverage and quality: coverage is not reported. The tests are good. They use a real database inside a rolled-back transaction, and cover tenant scope, deleted and archived projects, former members, and negative `fromRequest` cases. No `.only` or `.skip` found.
- Missing tests: database failure to `UnavailableError` (R134-03); the decision on cross-org `getUserSummaries` (R134-02); the project-A-versus-B case (R134-04); a differently-cased slug in `fromRequest`.

## 9. Unverified items
- The 214, 331 and lint/typecheck results are the developer's; I did not re-run them. `pnpm test:int` for the whole repo would verify that nothing outside M5 depends on the removed bindings.
- Whether any consumer of `MEMBERS_DIRECTORY` or `CALL_CONTEXT_FACTORY` outside M5 breaks at boot with the real bindings: no module injects them yet (searched `apps/api/src`), so nothing shows it.
- Behaviour of `request.params` inside a global guard on the real Nest HTTP pipeline. Tests use the real `SessionGuard` with a hand-built request. A route-level test will confirm this when the first controller calls `fromRequest`.
