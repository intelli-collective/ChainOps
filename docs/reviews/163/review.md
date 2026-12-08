# Claude Review - #163 feat(m5): add the createProject wizard command

## 1. Phase and reviewed revision
- Handoff: docs/reviews/163/handoff.md
- Module / developer / tool: M5 / Fazreen Fathima / Claude Code (Sonnet 5.5)
- Review range: bf4a0b313b9c3020d1805b4fd8dd4e31cc41bcef...ca17b96c19698b1036a5762bd66359e95dcebada (branch 163-create-project-wizard-command, PR none)
- Revision check: handoff matches the code. The SHAs exist, the merge-base equals the stated base, the name-status list equals handoff §4, and `ca17b96..HEAD` adds only `docs/reviews/163/handoff.md`.
- Reviewer: Claude (Sonnet 5.5), 2026-12-08. Note: the same agent session wrote the code; the review is not independent of the author.
- Skills applied: code-review + security-deployment-review (B, C, K) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three ACs are met and re-verified. One Medium planning gap (no ticket owns the C-031 invitations step) and four Low items stay open.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R163-01 | Medium | apps/api/src/modules/m5-platform/application/create-project.service.ts:117 | C-031 (ADR-024 r6.2) puts "invitations" inside the creation transaction. The ticket scoped it out ("members only, invitations later"), and the code refuses non-empty `invitations`. No ticket picks this up: T-M5-025 (invitation create) and T-M5-017 (wizard screens) don't mention adding the step to `createProject`. | Open a follow-up M5 ticket (depends on T-M5-025) that adds the invitations step to `createProject` and covers LATER-M5-013's "partial invitation failure". Link it in the PR. | CONFIRMED (tickets.json search) | Open - owner: M5 owner |
| R163-02 | Low | docs/predev/07-Development-Plan/Deferred-Decisions/M5.md:37 | The ticket says LATER-M5-013 is "decided here: no drafts". The code has no drafts, but the decision isn't recorded anywhere a later reader will find it. | State it in the PR body (no drafts; invitation failure deferred to R163-01's ticket). The lead updates the Deferred-Decisions file. | CONFIRMED | Open - owner: lead |
| R163-03 | Low | apps/api/src/modules/m5-platform/http/projects.controller.ts:36 | The route requires the `Idempotency-Key` header (400 without it), but `openapi.json` doesn't declare it (`header?: never` in `packages/api-client/src/schema.ts`). The web wizard (T-M5-017) can't learn from the client that it's required. | Declare the header in the route's OpenAPI metadata if the generator supports it, or record the requirement in T-M5-017. | CONFIRMED | Open - owner: M5 owner |
| R163-04 | Low | apps/api/src/modules/m5-platform/application/create-project.service.ts:44 | `passThrough` casts `Failure<string>` to `Failure<ReasonCode>`. C-031 types `createProject` reasons as `ReasonCode`, but M1's `validatePipelineConfig` returns `Result<…, string>` field reasons. This is a contract typing mismatch; the code labels the cast ASSUMPTION. | Ask the lead / M1 to align the C-031 types (contracts change, R4). Keep the cast until then. | CONFIRMED | Open - owner: lead + M1 |
| R163-05 | Low | apps/api/src/modules/m5-platform/http/projects.int.spec.ts:53 | The test double returns `M1_REPOSITORY_NOT_GRANTED` with category `conflict`; Error-Codes.md lists it as `notFound`. Test-only, and the assertion is just "≥ 400". | Use `notFound`, or a code whose catalogue category is `conflict`. | CONFIRMED | Open - owner: developer |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Any step failing rolls back everything (integration test) | Met | Met | projects.int.spec.ts AC1 × 4 steps: row counts of projects, project_members and audit_events are unchanged, and the name is reusable afterwards. The service throws `StepFailed` inside `withTransaction` (create-project.service.ts:148). Without that throw, the firstRun case would leave a project row and the test would fail. Re-run: PASS. |
| Creator is PM | Met | Met | `insertWithCreatorPmInTx` inserts role `pm` for `creatorUserId` taken from `ctx.actor` (session). Int test checks `project_members = [{admin, pm}]`. Re-run: PASS. |
| Uses Idempotency-Key | Met | Met | The controller requires the header and passes it as `requestKey`. The global interceptor replays it: same key + same body → same 201 and one project; different body → `PLATFORM_IDEMPOTENCY_KEY_REUSED`. Re-run: PASS. |
| C-031 order (ADR-024 r6.2) | n/a | Met, except invitations (R163-01) | project → PM → link → config v1 → policy v1 → first run → audit (service.spec "in order" test). |
| Audit `m5.project.created` details (Jobs-and-Events #33) | n/a | Met | details = name, repositoryId, repositoryFullName, firstRunId; resource `project`; in the same tx. |
| Errors (C-031) | n/a | Met | `M5_PROJECT_NAME_TAKEN` 409, M1 codes passed through, `PLATFORM_NOT_FOUND` across tenants. |
Not counted as requirements (proposals or open questions): `M5_PROJECT_NAME_TAKEN` uniqueness rule (PROPOSED in Error-Codes.md); ADR-024 6.3 (commit resolved at checkout, PROPOSED, M1); length limits (ASSUMPTION).

## 7. Security observations
- **B (authorization):** `project.create` is checked through `PermissionService.assertCan` on an organization resource (service:124). `ctx` is built from the session only (BE-20). The organization is resolved through the caller's own membership, so another tenant's slug and an unknown slug both return 404 (int test). Member → 403 (int test). B1 note: `@Requires` is still metadata only until T-M5-007 adds the guard (pre-existing, `requires.decorator.ts`); enforcement here is the service call, the same as `OrgsService`.
- **C (governance):** M5 calls M4 `createDefaultInTx` with no values of its own, so policy v1 (requireHumanApproval on) is M4's (C4). If M4 throws, everything rolls back (int test "policy").
- **K (duplicates/retries):** The key is claimed before the business transaction and released on error (interceptor, pre-existing). A retry after a failure is safe because a failed creation leaves nothing (AC1). Concurrent same-name creates: `ON CONFLICT (organization_id, name) WHERE deleted_at IS NULL DO NOTHING` matches the T-07 partial unique index (repository:114-117).
- No network call inside the transaction: the M1 reads run before `withTransaction`. The `…InTx` steps are in-tx by contract.
- No secrets in tests: the password is the `<TEST_PASSWORD>1` placeholder. No `.env` access.
- Boundaries: M5 reaches M1/M4 only through `@chainops/contracts` tokens. `src/app.module.ts` (composition root, lead path) imports `PipelineModule`/`GovernanceModule`, the same as `worker.module.ts`. The lead must approve it.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `npx vitest run src/modules/m5-platform/application/create-project.service.spec.ts` | PASS (13) | PASS (13/13) |
| `npx vitest run --project integration src/modules/m5-platform/http/projects.int.spec.ts src/app-wiring.int.spec.ts` | PASS | PASS (14/14) |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run (pre-commit hook ran on each commit) |
| full `--project integration` | FAIL (2 unrelated) | not re-run |
- Coverage and the quality of the tests: good AC coverage, with negative paths (403, 404, 409, M1 refusals, missing key, key reuse, invitations). No `.skip`/`.only`.
- Missing tests: the rollback proves M5 rows only. The stand-ins ignore `tx`, so M1/M4 rows rolling back is unproven until the real services land (T-M1-012 / T-M4-005 should add a cross-module int test).

## 9. Unverified items
- The two full-suite integration failures (`webhook.controller.int.spec.ts` timeout, `database.int.spec.ts` `spawn pnpm ENOENT`) were not re-run by the reviewer. CI on the PR verifies them.
- That the real M1 `…InTx` steps make no network calls: depends on T-M1-012.

---

## Review round 2 - 2026-12-08
- Previous reviewed SHA: ca17b96; new reviewed SHA: f81da67. Delta reviewed: `git diff ca17b96 f81da67` (4 files, +22/-2) and `git range-diff bf4a0b3..ca17b96 bf4a0b3..f81da67` (same base; only commits 2 and 3 changed).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R163-01 | Open (Medium) | Not fixed - owner action | Needs a follow-up ticket from the M5 owner; listed in the PR body |
| R163-02 | Open (Low) | Not fixed - owner action | Lead to update Deferred-Decisions/M5.md; listed in the PR body |
| R163-03 | Open (Low) | Fixed and verified | `@ApiHeader` on projects.controller.ts; `packages/api-client/src/schema.ts` now has the required `"Idempotency-Key": string`; openapi unit tests PASS |
| R163-04 | Open (Low) | Not fixed - owner action | Contract change (R4), lead + M1 |
| R163-05 | Open (Low) | Fixed and verified | projects.int.spec.ts uses `notFound`; int re-run PASS 14/14 |

- New findings: none. The delta adds only an OpenAPI decorator, generated files and one test-fixture category.
- Decision: **PASS WITH WARNINGS** - no blocking items; R163-01, R163-02 and R163-04 stay open with the owners named above.
