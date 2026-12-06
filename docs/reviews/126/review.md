# Claude Review - #126 GitHub App install callback and installation linking

## 1. Phase and reviewed revision
- Handoff: docs/reviews/126/handoff.md
- Module / developer / tool: M1 / Dulmina03 (local git author) / Antigravity (Gemini 4 Hydrogen)
- Review range: 268f6321e1bea9aaf946c8396729e02d51434b7c...cd5e6017c2c66b4eb149ec10e7096c8357d9ac12 (branch 126-github-install-callback-linking, PR none)
- Revision check: handoff matches the code (merge-base = stated base; 15 changed files match §4; only `docs/reviews/126/handoff.md` after the reviewed SHA)
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + security-deployment-review (OAuth install callback, permission check, App JWT / installation token)

## 2. Overall decision
**FAIL** - the install routes can never succeed in the running app: M5 permission/audit services and the session resolver are not wired, so every call fails closed.
Blocking items: R126-01

## 3. Critical findings
None.

## 4. High findings
### R126-01 Install routes are inert in the running app (no M5 DI, no session resolver)
- File: apps/api/src/modules/m1-pipeline/application/installation.service.ts:131-132, :143-144, :188-189; apps/api/src/modules/m1-pipeline/http/github-install.controller.ts:48-53
- Evidence: `PipelineModule` does not import `PlatformAccessModule` (not `@Global()`), so `@Optional() @Inject(m5.PERMISSION_SERVICE)` and `m5.AUDIT_SERVICE` resolve to `undefined` in `AppModule` and both methods throw `ROLE_INSUFFICIENT`. `INSTALL_SESSION_RESOLVER` is provided nowhere outside tests (`git grep` at cd5e601), so the default throws `PLATFORM_NOT_AUTHENTICATED` first. The real C-001/C-004 facades already exist (`platform-access.module.ts:23,27`, #131/#132), so the stand-in phase the ticket allowed is over. The tests pass only because `InstallTestDepsModule` is a `@Global()` test module that provides all four tokens.
- Impact: the ticket goal ("link a GitHub App installation to an organization") cannot happen for any user. It fails closed, so there is no security hole, but the main path is broken and the ACs are proven only in a test-only wiring.
- Recommended fix (lead decision, platform path): pick one supported way for modules to consume M5 tokens. Either make `PlatformAccessModule` `@Global()`, or add a lint-allowed import of an M5 `public/` module. Then drop `@Optional()` on the M5 tokens. For the session, use the M5 `CALL_CONTEXT_FACTORY` / a `public/` request-session helper (T-M5-011) instead of an unprovided M1 token. Add one boot test that resolves `InstallationService` from `AppModule` with both tokens defined.
- Status: CONFIRMED - Open. (The handoff §8 reports this as an open question. The lead may accept it as a tracked risk instead, recording name and date here.)

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R126-02 | Medium | apps/api/src/platform/http/requires.decorator.ts:5-6 | New lead-path file outside the ticket's expected files. `sign-in.controller.ts:95` says T-M5-007 owns `@Requires`. No guard reads `REQUIRES_ACTION`, so it only marks routes and enforces nothing. Enforcement today is the service's `assertCan`. | Get lead approval for the file, or wait for T-M5-007. Add a comment that the guard is pending, so nobody relies on the decorator alone. | CONFIRMED | Open |
| R126-03 | Medium | apps/api/src/modules/m1-pipeline/application/installation.int.spec.ts:152-170 | "Only Owner/Admin" is tested only with a `PermissionStandIn` told to deny. No test shows a real Member/PM/Viewer refused. The real permission service and `test/support/m5/permission-real.js` exist. | Add one int test with the real `PermissionFacade` + `seedTenancy`: Owner and Admin allowed; Member and Viewer refused with `ROLE_INSUFFICIENT`. | CONFIRMED | Open |
| R126-04 | Medium | apps/api/src/modules/m1-pipeline/application/installation-token.service.ts:83-90 | The ticket calls it a helper "for later checkout", but `mintToken` asks for an unscoped token (all repos, all App permissions). ADR-018 r4.1 / ADR-015 r8 require checkout tokens scoped to one repo with `contents: read`, revoked after use, never cached. | Before any caller uses it: take `repositoryIds` + `permissions` in the request body, or name it API-use only and add the in-memory cache from ADR-018 r4.2. | POSSIBLE (depends on the first caller) | Open |
| R126-05 | Low | apps/api/src/modules/m1-pipeline/infra/github-installations.repository.ts:124-140, :156-158 | Update path: if another org links the same `github_installation_id` at the same moment, the partial unique index raises, `catch` turns it into `UnavailableError` (503), not `M1_INSTALLATION_ALREADY_LINKED`. The same path silently replaces an org's existing installation with no `m1.github.disconnected` audit for the old one. | Map unique violation (23505) to the `already_linked` branch. Ask M1 owner whether relinking to a different installation should audit a disconnect (ADR-026 r11). | POSSIBLE (race not tested) | Open |
| R126-06 | Low | apps/api/src/modules/m1-pipeline/application/installation.service.ts:80, :67, :91 | `/user/installations?per_page=100` reads one page only, so a user with more than 100 installations gets a false NOT_ACCESSIBLE. `response.json()` errors are not mapped to `UnavailableError`, so they surface as a 500. | Follow `Link` pagination, or query `GET /user/installations/{id}/repositories`. Wrap the JSON parse. | CONFIRMED | Open |
| R126-07 | Low | apps/api/db/migrations/0013_m1_add_github_installations.sql:1-11 | `github_install_states` rows are never deleted, and expiry has no index. | Add cleanup (job or delete on consume) in a follow-up ticket. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Forged / expired / reused / other-user state refused | Met | Met | `consumeStateInTx` matches hash+org+user+session, `consumed_at IS NULL`, `expires_at > now` in one UPDATE; int test `[AC-T-M1-004] refuses forged…` re-run PASS |
| Only Owner/Admin may connect (permission test) | Met | Met (stand-in only, see R126-03); not reachable in the running app (R126-01) | `installation.int.spec.ts:152` |
| Audit row written in the same tx | Met | Met | `installation.service.ts:245-275` (`recordInTx` inside `withTransaction`); rollback test re-run PASS |
| ADR-018 r1.1 user-token installation check, r1.3 refuse other-org link, r1.4 token not stored | - | Met | `installation.service.ts:228-259`; token used only in local variables |
| ADR-018 r1.5 audit details | - | Met | details `installationId`, `accountLogin`, `repositoryIds` match Jobs-and-Events row 1 |
Not counted as requirements: `GithubRepoAccess` codes `all`/`selected` (PROPOSED), 10-min state expiry (PROPOSED in ADR-018 r1.2), `M1_INSTALL_STATE_INVALID` code (open question).

## 7. Security observations
- Permission (B): `assertCan('org.github.manage', org)` runs before any state or DB work on both routes. It fails closed when M5 is unwired (R126-01). `@Requires` is a marker only (R126-02).
- OAuth callback (F, webhooks/GitHub): state is 32 random bytes, stored only as SHA-256, single-use via a guarded UPDATE, bound to session+user+org. The user access token is never stored, logged or returned. Spoofed `installation_id` is refused via the GitHub user check. Network calls run outside transactions (BE-12).
- Secrets (J): App private key is used only in memory to sign. JWT `iat-60`/`exp+9m` is within GitHub's 10-min limit. No tokens in errors or audit. Test fixtures use placeholders only.
- Signer, sandbox, deployment, wallets: not touched.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm --filter @chainops/api test` | PASS (280) | PASS - 32 files, 280 tests (worktree at cd5e601, after building `packages/*`) |
| `vitest run --project integration installation.int.spec.ts github-install.controller.int.spec.ts` | PASS (6) | PASS - 2 files, 6 tests |
| `pnpm lint`, `pnpm typecheck` | PASS | not re-run |
- Coverage and the quality of the tests: good negative coverage of state misuse, cross-org link and audit rollback. Weak spots: only stand-ins for permission, and app wiring is never tested.
- Missing tests: AppModule wiring (R126-01); real-permission role matrix (R126-03); concurrent cross-org link (R126-05); `signAppJwt` verified against the public key (check whether `installation-token.spec.ts` already does this).

## 9. Unverified items
- `pnpm lint` / `pnpm typecheck` PASS: not re-run; CI on the draft PR would verify.
- GitHub endpoint behaviour (`/login/oauth/access_token`, `/user/installations`) is an ASSUMPTION. Only a manual install against a real App can verify it.
- Commit hygiene: Conventional, `Refs #126`, no AI trailers (checked `git log 268f632..HEAD`).

---

## Review round 2 - 2026-12-06
- Previous reviewed SHA: cd5e6017c2c66b4eb149ec10e7096c8357d9ac12; new reviewed SHA: a6b50e5cbfdd5eccf2c8a76be932be6fc2e69311; delta reviewed: cd5e6017..a6b50e5 (fixups `e2e3da5`, `f7b90b9`, `a6b50e5`; no rebase, base unchanged at 268f632). After a6b50e5 only `docs/reviews/126/handoff.md` changes (4740c03).

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R126-01 | High, Open | Fixed and verified | `CrossModuleWiringModule` (`apps/api/src/cross-module-wiring.module.ts`, `@Global()`, in `AppModule` only) re-exports `PlatformAccessModule` and provides `INSTALL_SESSION_RESOLVER` via M5 `sessionOf`. `@Optional()` is removed from the M5 tokens and the resolver, so missing wiring now fails at boot. `InstallationService` moved to `PipelineHttpModule`, so the worker is unaffected (`worker.spec.ts` green). `app-wiring.int.spec.ts` asserts the service holds the real `PermissionFacade`/`AuditFacade` from `AppModule`: re-run PASS. Lint passes, because the composition root is outside the `api-module` boundary element. Lead question 1 (this wiring vs `@Global()` on `PlatformAccessModule`) stays open in the handoff. |
| R126-02 | Medium, Open | Fixed (comment added); lead approval of the lead-path file pending | `requires.decorator.ts:1` ASSUMPTION states it is a marker only and `assertCan` enforces. Handoff lead question 2. |
| R126-03 | Medium, Open | Fixed and verified | `installation.int.spec.ts` `[AC-T-M1-004] allows only Owner/Admin…` uses `realPermissions(tx)`/`realAudit(tx)`: owner and admin allowed; member and pm refused with `ROLE_INSUFFICIENT` on start and callback; zero state/installation rows. Re-run PASS. |
| R126-04 | Medium, Open | Not fixed (deferred by handoff) | Unchanged. |
| R126-05…07 | Low, Open | Not fixed (deferred by handoff) | Unchanged. |

- New findings:
  - R126-08 | Low | apps/api/src/cross-module-wiring.module.ts:12-19 | The real `INSTALL_SESSION_RESOLVER` is only checked to be a function. No test sends a request through the real `SessionGuard`, so "no session → 401" and "session → its userId/sessionId bind the state" are untested on the real path. | Add an HTTP case on `AppModule` with a signed-in session, or a unit test of the resolver with a request the guard has marked. | CONFIRMED | Open
- Commands re-run at a6b50e5 (worktree, after building `packages/*`): `pnpm lint` PASS; `pnpm typecheck` PASS; `pnpm --filter @chainops/api test` PASS (32 files, 280 tests); integration `installation.int.spec.ts` + `github-install.controller.int.spec.ts` + `app-wiring.int.spec.ts` PASS (3 files, 8 tests).
- Hygiene: fixup commits are autosquash-ready; no AI trailers. They must be squashed (`rebase -i --autosquash origin/main`) before the PR leaves draft.
- Open warnings and owners: R126-04 (M1 owner Trishan, before any checkout caller uses `mintToken`); R126-05…08 (M1 owner Trishan, follow-up ticket or accept); lead questions 1-2 (lead Trishan).
- Decision: **PASS WITH WARNINGS** - the High finding is fixed and verified, and every acceptance criterion is Met with real M5 services. One Medium (R126-04), Lows R126-05…08 and two lead approvals remain tracked.
