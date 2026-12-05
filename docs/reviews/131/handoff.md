# Review Handoff - #131 feat(m5): implement the permission service with a default-deny matrix

## 1. Phase
- Ticket: #131 / T-M5-007 - feat(m5): implement the permission service with a default-deny matrix
- Module: M5 Platform & Access (security path: authorization)
- Developer: Dulmina03
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Answer every "may this actor do this action on this resource" question from one default-deny service (C-001, ADR-020): 35 user actions, Yes* option C for Owner/Admin, governance settings PM-only, and the real binding in place of the TEMP-STAND-IN.

## 3. Implemented
- `domain/permissions.matrix.ts`: catalogue §2–§5 as data. `Record<PermissionAction | SystemAction, …>` makes the compiler reject a missing action.
- `domain/permissions.policy.ts`: pure `decideForUser` (K1 → K2 → K7 → K3 → K4 → K5 → K8 → K9 → K11/K12/K10 → K6) and `decideForSystem` (K17 + §5 lifecycle). Unknown action → denied. `DENY_REASON_ERROR_CODES` per Error-Codes §3.1.
- `application/permission.service.ts`: loads live facts in one read transaction per call (rule 1.5). `can`, `assertCan` (ForbiddenError with the §3.1 top-level code), `evaluateMany` (one fact load), and a basic `forJob` (envelope → ctx → `can`). A DB failure → `UnavailableError`.
- `infra/permission-facts.repository.ts`: user and e-mail-verified (K1/K2), projects where a user is the sole PM (K10). Reuses the tenancy repositories for org/project/membership/approver list/Owner.
- `public/permission.facade.ts`: thin facade bound to `m5.PERMISSION_SERVICE`. TEMP-STAND-IN `DenyAllPermissionService` removed.
- Contract suite C-001 now runs on **real and stand-in**. The denied-action probe changed from `run.cancel` to `finding.acknowledge`, because the catalogue allows Developers to cancel.
- `test/support/m5/permission-real.ts`: fixture seeding plus a rollback transaction held across a contract suite.

## 4. Changed files
- A apps/api/src/modules/m5-platform/domain/{permissions.matrix.ts, permissions.policy.ts, permissions.policy.spec.ts}
- A apps/api/src/modules/m5-platform/application/{permission.service.ts, permission.service.int.spec.ts}
- M apps/api/src/modules/m5-platform/application/{temp-stand-in.providers.ts, temp-stand-in.providers.spec.ts}
- A apps/api/src/modules/m5-platform/infra/permission-facts.repository.ts
- M apps/api/src/modules/m5-platform/platform-access.module.ts
- A apps/api/src/modules/m5-platform/public/permission.facade.ts
- M apps/api/src/modules/m5-platform/public/permission.int.spec.ts
- A apps/api/test/support/m5/permission-real.ts

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-020-authorization.md - r1 (service, default-deny, live roles, denial as value), r2 (Yes* C), r3 (governance PM-only, approval, self-approval), r4 (org rules), r5.1 (archived), r6.0/6.3 (jobs), r7.2 (scope), Verification
- docs/predev/04-Contracts/Permission-Catalogue.md - §1 K1–K17 and order, §2–§5 all rows
- docs/predev/04-Contracts/Error-Codes.md - §3.1 reason → HTTP code
- docs/predev/04-Contracts/contracts.d.ts / packages/contracts/src/m5/permission.ts - C-001 shape (unchanged)
- docs/predev/02-Platform/Configuration-List.md - `CHAINOPS_EMAIL_VERIFICATION` (api only)
- docs/predev/06-AI-Dev-Kit/modules/M5/AGENTS.md
- Not approved / open: the catalogue order of checks is PROPOSED, and so is the system action list (catalogue §5, `SystemAction`); both are used as written.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| AC-T-M5-007-01 table-driven test covering every catalogue row | Met | `domain/permissions.policy.spec.ts`: rows 1–35 × O/A/M/PM/Dev/LDev (+ outsider, deleted, archived), K1–K12 cases, all 20 system actions × all 19 components (+ archived). The completeness test checks 35/20 keys. |
| AC-T-M5-007-02 contract suite passes against real and stand-in | Met | `public/permission.int.spec.ts` "PermissionService contract (real)" and "(stand-in)", 8 tests each |
| AC-T-M5-007-03 unknown action → denied | Met | unit "[AC-T-M5-007-03] an action outside the catalogue is denied" (incl. `toString`); int "[AC-T-M5-007-03] an unknown action is denied, also for the Owner" |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm lint` | repo | PASS | |
| `pnpm typecheck` | repo | PASS | also run by the pre-commit hook on both commits |
| `pnpm test` | all unit | PASS | api 22 files / 223 tests; contracts 611 |
| `pnpm test:int` | all int | FAIL | 148 passed, 2 failed in `src/platform/db/database.int.spec.ts` (#87, the same pre-existing failures as on `main`, recorded in #116/#117). Before the config fix, the worker-boot tests (#99, DB-37) failed on the missing config key; they now pass. |
| `pnpm exec vitest run --project integration src/modules/m5-platform/application/permission.service.int.spec.ts src/modules/m5-platform/public/permission.int.spec.ts` (in apps/api) | new int tests | PASS | 14 + 19 tests |
- Coverage: UNAVAILABLE - coverage not run
- Not run, and why: `pnpm test:e2e` (no UI); route-enumeration test (no `@Requires` guard yet, see §8)
- Test limitations: the real contract side holds one rollback transaction over fixture IDs, so parallel files that insert the same IDs wait for it (seconds).

## 8. Known limitations and unfinished items
- ASSUMPTION: `CHAINOPS_EMAIL_VERIFICATION` is api-only, so the worker reads it as undefined and job re-checks skip K2. The API applied K2 when the request was accepted. Fix if wanted: the lead adds the key to the worker schema.
- ASSUMPTION: `forJob` checks the envelope version, the actor and the action, plus the lifecycle through `can()`. Payload-ID ownership and the archive/restore queue exemptions → #143 (T-M5-024).
- ASSUMPTION: an organization that is missing or deleted gives `NOT_ORG_MEMBER` on org actions. Both reasons map to 404.
- ASSUMPTION: `system.watcher.lifecycle` is allowed while archived, because pause must work and can() can't tell pause from start; M3 checks `getLifecycle` before a start or resume.
- ASSUMPTION: `invitation.accept` skips K2 (row 35 lists K1 only).
- ASSUMPTION: K11 refuses any `org.manage`/`org.member.remove` whose `targetUserId` is the Owner. Owner changes go through transfer.
- The `@Requires` guard and route-enumeration test are not in this ticket's scope; they need a follow-up ticket (lead/M5).
- The test stand-in still throws `ForbiddenError` with `M5_FORBIDDEN` for every reason, while the real service maps reasons per §3.1. The contract suite checks only `ROLE_INSUFFICIENT`. Aligning the stand-in is a small follow-up.
- Diff is ~1,640 lines (aim < 600). About 1,000 are tests and the catalogue table.
- Open questions for owners: add `CHAINOPS_EMAIL_VERIFICATION` to the worker config (lead)? Confirm the PROPOSED K-order and system action list (Gate 2)?

## 9. Git
- Base branch: main
- Base commit SHA: fc0f1b084f07ddb6232f881e059f3909d11aa260
- Implementation branch: 131-permission-service-default-deny
- Reviewed implementation commit SHA: d714c69e6e256f6846f4b7ffdaf870e67ce4d63d
- Pushed to origin: no
- Working tree at handoff: clean (apart from this handoff)
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `fc0f1b084f07ddb6232f881e059f3909d11aa260...d714c69e6e256f6846f4b7ffdaf870e67ce4d63d`
- Focus first on: `domain/permissions.policy.ts` (K-order, Yes* C, default-deny), `domain/permissions.matrix.ts` vs catalogue §2–§5, `application/permission.service.ts` (fact loading skipped on scope mismatch, sole-PM queries, error wrapping)
- Security surfaces touched (A-K): permissions/authorization (C-001), project scoping (ADR-020 r7.2)
- Documentation consistency check needed: yes. Config key runtime (api vs worker); catalogue PROPOSED parts; the stand-in vs real error codes.
- Commands to re-run: unit `pnpm --filter @chainops/api test`; int command from §7 row 5
- Out of scope, don't review: `src/platform/db/database.int.spec.ts` #87 failures (pre-existing)
