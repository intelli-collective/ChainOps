# Claude Review - #114 test(m5): add stand-ins for permission, lifecycle, audit, notification

## 1. Phase and reviewed revision
- Handoff: docs/reviews/114/handoff.md
- Module / developer / tool: M5 (+ platform/errors) / Dulmina03 / Claude Code (Opus 5.5)
- Review range: d24340e8107398aa12f2955521fb3d8ca56212d5...dd8de5fb9bad7f22931323aee116391201930cd0 (branch 114-m5-stand-ins, PR https://github.com/intelli-collective/ChainOps/pull/330)
- Revision check: handoff matches the code (merge-base = stated base; name-status = section 4; only `docs/reviews/114/handoff.md` after the reviewed SHA)
- Reviewer: Claude (Opus 5.5), 2026-12-05
- Skills applied: code-review + security-deployment-review (permissions surface only) + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all ACs met and re-verified; one Medium stand-in fidelity gap (R114-01) and one Low (R114-02) remain.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R114-01 | Medium | apps/api/test/support/stand-ins/m5/permission.stand-in.ts:153 (`decide`) | With `allow: "all"` (or a listed `system.*` action) a **user** actor is allowed a `SystemAction`. Permission-Catalogue K17 says only a system component may perform system actions (`SYSTEM_ACTION_NOT_ALLOWED`). The suite test `[C-001] denies a system action to a user actor` passes only because the seed is default-deny, so it does not pin the rule. A consumer test using `allow: "all"` could miss a handler that runs a system action as a user. | In `decide`, deny `system.*` actions for `actor.kind === "user"` with `SYSTEM_ACTION_NOT_ALLOWED` before the allow list; add a stand-in test with `allow: "all"`. | CONFIRMED (code path traced; `allow: "all"` skips any actor check) | Open |
| R114-02 | Low | apps/api/src/modules/m5-platform/application/temp-stand-in.providers.ts (`notReady`) | Stubs for Promise-returning facade methods throw synchronously instead of returning a rejected Promise. `await` callers are fine; a caller using `.then()/.catch()` without `await` gets a synchronous throw. | Return `Promise.reject(new Error(...))` for every stub except `forSystem` (the one sync method), or document it. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Contract suites pass against the stand-ins | Met | Met | Re-run: `vitest run --project integration src/modules/m5-platform/public` → 8 files / 48 tests PASS |
| Another module's test can assert 'audit X recorded' and 'notification Y published' | Met | Met | `AuditStandIn.recorded/actions`, `NotificationStandIn.publishedOf/eventIds`; tests in audit.int.spec.ts, notification.int.spec.ts |
| `TEMP-STAND-IN` markers listed in the PR | Met | Met | PR #330 body lists the three files; `git grep TEMP-STAND-IN` matches |
| Temporary DI binding so the app boots (scope) | Met | Met | temp-stand-in.providers.spec.ts boots `PlatformAccessModule`, resolves 8 tokens, fail-closed asserts |
Not counted as requirements (proposals or open questions): C-030 non-member removal no-op (PROPOSED); stand-in ASSUMPTIONs listed in handoff §8.

## 7. Security observations
- Permissions surface: the temporary production binding of `PERMISSION_SERVICE` denies every action, `assertCan` throws `ForbiddenError`, `forJob` throws `NonRetryableJobError` - fail-closed (R1). Other M5 tokens throw, so no change can commit without its audit event (C-004). No allow-all code is in `src/`.
- `ForbiddenError` matches contracts.d.ts §3 (`reason: PermissionDenyReason`, extends `PlatformError`); the problem filter maps it to 403 `M5_FORBIDDEN` without leaking the message. ADR-020 r1.7 (404/409 for some reasons) is left to the real guard - noted in the class comment.
- Test stand-ins (permissive by configuration) live only under `apps/api/test/`, outside `tsconfig.build.json`. R114-01 is a test-fidelity gap, not a production risk.
- No secrets, keys or RPC URLs in the diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS 82/82 | PASS 82/82 (clean worktree at dd8de5f) |
| `vitest run --project integration src/modules/m5-platform/public` | PASS | PASS 48/48 |
| `pnpm --filter @chainops/api test:int` | FAIL (2, pre-existing) | not re-run in full; failing spec `database.int.spec.ts` is outside the diff |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run; pre-commit hook ran both on every commit |
- Coverage and quality: suites pin only contract-stated behaviour (error codes and categories match Error-Codes.md); stand-in-only behaviour is tested separately and marked. Names checked against contracts.d.ts and Error-Codes.md: no mismatch.
- Missing tests: K17 system-action denial with a permissive seed (R114-01).

## 9. Unverified items
- Real side of every contract suite: real M5 services do not exist yet (added by each real-service ticket).
- ASSUMPTION behaviours in handoff §8 need M5 owner confirmation; they are not requirements.

---

## Review round 2 - 2026-12-05
- Previous reviewed SHA: dd8de5fb9bad7f22931323aee116391201930cd0; new reviewed SHA: 097b21b; delta reviewed: `git range-diff d24340e..dd8de5f d24340e..097b21b` (commits 2 and 5 changed; 1, 3, 4 identical; `git diff --stat dd8de5f 097b21b` = 4 files, +43/-10)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R114-01 | Open | Fixed and verified | permission.stand-in.ts `decide` checks `system.*` + actor kind first; new `[C-001] … even with allow all (K17)` test passes |
| R114-02 | Open | Fixed and verified | `notReady` returns `Promise.reject`; `forSystem` listed as sync; spec asserts both |

- New findings: none (delta scanned; no new imports, no change outside the 4 files)
- Re-run by reviewer: `pnpm --filter @chainops/api test` PASS 83/83; `vitest run --project integration src/modules/m5-platform/public` PASS 49/49
- Decision: **PASS** - all ACs met and verified; no open findings.
