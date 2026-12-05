# Claude Review - #131 feat(m5): implement the permission service with a default-deny matrix

## 1. Phase and reviewed revision
- Handoff: docs/reviews/131/handoff.md
- Module / developer / tool: M5 / Dulmina03 / Claude Code (Opus 5.5)
- Review range: fc0f1b084f07ddb6232f881e059f3909d11aa260...d714c69e6e256f6846f4b7ffdaf870e67ce4d63d (branch 131-permission-service-default-deny, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 12 changed files match §4; only `docs/reviews/131/handoff.md` after the reviewed SHA; no AI co-author trailers)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (authorization surface) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all three acceptance criteria are met and verified, and default-deny holds on every path. The warnings are lead decisions and small follow-ups.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R131-01 | Medium | apps/api/src/modules/m5-platform/application/permission.service.ts:56 | In the worker, `CHAINOPS_EMAIL_VERIFICATION` is undefined (api-only per Configuration-List), so job re-checks such as `deployment.request` before signing skip K2. The API already applied K2 when the request was accepted, so the risk is low, but the documented install setting doesn't reach the worker. | Lead adds the key to the worker schema (Configuration-List + `config.schema.ts`); the service already reads it. | CONFIRMED (worker-boot tests failed on `getOrThrow` before the fix) | Open (owner: lead) |
| R131-02 | Medium | apps/api/test/support/stand-ins/m5/permission.stand-in.ts:95 | The stand-in's `assertCan` always throws `M5_FORBIDDEN`. The real service maps reasons per Error-Codes §3.1 (e.g. `PROJECT_ARCHIVED` → `M5_PROJECT_ARCHIVED` 409, `NOT_ORG_MEMBER` → `PLATFORM_NOT_FOUND` 404). A consumer test asserting a 409 against the stand-in would differ from production. The contract suite only checks `ROLE_INSUFFICIENT`, so it doesn't catch this (TST-11 truthfulness). | Export the mapping from M5 and use it in the stand-in; add one contract test with `PROJECT_ARCHIVED`. | CONFIRMED by reading | Open (owner: M5, follow-up) |
| R131-03 | Low | apps/api/src/modules/m5-platform/application/permission.service.ts:152 | Every error inside the fact load, including a programming error, becomes `UnavailableError` (503, retried by jobs). It still fails closed, but a bug would look like an outage. | Wrap only database errors (e.g. by `describe-error` / pg error shape); rethrow others. | CONFIRMED | Open (accept or follow-up) |
| R131-04 | Low | apps/api/src/modules/m5-platform/domain/permissions.policy.ts:137 | A `refuseArchived` system action with no project in the resource skips the lifecycle check. Today every such job carries `projectId` (envelope), so nothing is affected. | Consider failing closed when a `refuseArchived` action has no project; decide with #143. | POSSIBLE - needs a job without `projectId` for these queues | Open (owner: M5, #143) |
| R131-05 | Low | apps/api/src/modules/m5-platform/application/permission.service.ts:136 | Each `can()` opens a short read transaction (BEGIN/COMMIT) and runs up to 6 queries. That's fine at MVP scale; noted for the guard's hot path. | Revisit if request latency matters; reads could run without a transaction. | CONFIRMED | Open (accept) |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| AC-T-M5-007-01 table-driven test of every catalogue row | Met | Met | `permissions.policy.spec.ts`. I compared the expected columns with catalogue §2–§5 row by row. Rows 1–35 match the O/A/M/PM/Dev/LDev columns, the `mutatesProject` column matches K6, and all 20 §5 component lists match. The completeness test counts 35/20. |
| AC-T-M5-007-02 contract suite real + stand-in | Met | Met | `public/permission.int.spec.ts` runs `permissionContract("real", …)` and `("stand-in", …)`; re-run PASS |
| AC-T-M5-007-03 unknown action → denied | Met | Met | unit and int tests; `Object.hasOwn` lookup means prototype names (`toString`) are denied too |
| ADR-020 r2 Yes* C / r2.4 / r3.1 | (extra) | Met | unit "[ADR-020 r2] … add up", "[ADR-020 r2.4] …", governance rows 16–18 PM-only for O/A |
| ADR-020 r1.5 live roles, r7.2 ID swap | (extra) | Met | int "[ADR-020 r1.5] …", "[ADR-020 r7.2] ID swap …" |
Not counted as requirements: the PROPOSED K-order and §5 system list (used as written).

## 7. Security observations
- **Default-deny.** An unknown action, a missing user, a missing org membership, a project action without a project, or a scope mismatch each produces a denial. A DB failure throws instead of allowing (R131-03 notes the breadth).
- **Yes* option C.** Owner/Admin pass K4 on every project of their org but hold only the explicit rows (10, 11, 31–33). Writes need the PM role. Org roles never satisfy `run.approve`, `finding.acknowledge`, `run.start` or `deployment.request` (tested).
- **Governance PM-only.** Rows 16–18 list no org roles, and listed Developers are refused.
- **Tenant isolation.** The service compares the ctx org and project with the resource before loading tenant facts, and every repository query filters by org and project and ignores deleted rows. The ID-swap test passes.
- **System actor (K17).** User actions are refused to system actors and vice versa, and only the listed components pass.
- **Error mapping.** `assertCan` codes follow Error-Codes §3.1. The reason is not exposed in `detail`, which the filter builds from the code.
- No signer, sandbox, webhook or route changes.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint` / `pnpm typecheck` | PASS | PASS, run at the reviewed SHA in this session |
| `pnpm test` | PASS (223) | PASS (22 files / 223) |
| `pnpm test:int` | FAIL (2 pre-existing) | same 2 #87 failures only; worker-boot tests pass after the config fix |
| permission int files | PASS (14 + 19) | PASS |
- Quality: the expected tables are written independently of the matrix, so a matrix typo fails the test. Real-DB tests cover live role reads, approver list, self-approval, archive and delete, ID swap, sole PM, Owner rules, K2, `evaluateMany`, `forJob` and DB failure.
- Missing tests: a contract test with a non-`ROLE_INSUFFICIENT` reason (R131-02).

## 9. Unverified items
- The route-enumeration test and `@Requires` guard are not part of this ticket; they need a follow-up ticket.
- Gate 2 confirmation of the PROPOSED K-order and system action list.
