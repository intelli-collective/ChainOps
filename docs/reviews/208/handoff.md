# Review Handoff - #208 / F-07 approve or reject a run

## 1. Phase

- Ticket #208 / F-07, TM6 Approval, size M. Module M4. Developer Kaveesha Nethmal. Date 2026-12-15.
- Draft PR [#467](https://github.com/intelli-collective/ChainOps/pull/467), partial delivery (`Refs #208`).
- One contract requirement fails: C-012 facade replay.

## 2. Objective

Record one authorized Human decision for a run with immutable evidence, an audited outcome and author notification. Let permitted reviewers act from the Approvals review page and see attribution.

## 3. Implemented

- C-012 contract suite and stand-in; real provider and production binding.
- Decision transaction: project lifecycle check, T-26 lock, evidence check, T-27 append, row version, audit and notification. Refusals are audited standalone.
- `POST /api/v1/projects/{projectId}/runs/{runId}/approvals`, review screen, typed client.

## 4. Integration

- `main` was brought into the published branch with GitHub **Update branch** (`eece171`), without rewriting history.
- The recovered commit `87bb9c0` was cherry-picked without conflicts as `0e3fc7e`. It was built on `2b73e20` (#184 before merge); #184 is on `main` at `7ff64c7`.
- No migration, `packages/contracts` or M5 change. OpenAPI regeneration gives no diff.

## 5. Blocker: C-012 same-key replay

A direct `decideRun` retry with the same `requestKey` returns `M4_ALREADY_DECIDED`, not the original success. HTTP replay passes only because of M5's interceptor, outside the business transaction. The failing case is kept.

- **Missing:** a public M5 capability to claim, complete and replay a key inside the caller's transaction. T-12 names an `IdempotencyStore` public interface; it is not in code or `contracts.d.ts`. T-27 stores no request key.
- **Existing code:** `IdempotencyService` and `IdempotencyKeysRepository` in M5 (private; the service works only on the pool connection).
- **Proposal (not approved as a signature):** `claimInTx(tx, ctx, {requestKey, operation, fingerprint})` returning `claimed | replay(stored response) | reused | in_progress`, and `completeInTx(tx, ctx, requestKey, response)`. Actor comes from `ctx`; the fingerprint covers organization, project, run and decision payload. A route opt-out so the interceptor does not claim the same key first.
- **Affected:** `packages/contracts/src/m5/`, `contracts.d.ts`, Contract-Catalogue, Shared-Tables T-12, M5 `public/`, service, repository, interceptor, module bindings, a decorator in `src/platform/http/`, M4 service, controller, module, tests.
- **Ticket:** a separate M5 ticket is recommended (AGENTS §8.6), approved by M4, M5 and the lead. Not created.
- **Authorization:** the M4 owner reports verbal approval of the direction from Fazreen (M5) and Trishan (lead). No GitHub record exists, and no formal approval is claimed.

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| Concurrent decisions: one wins | Met in PostgreSQL tests | governance integration spec |
| One test per refusal code, TST-09 | Met in PostgreSQL and HTTP tests | same |
| Double click sends one decision; HTTP replay | Met in component and HTTP tests | approval-review spec |
| C-012 facade replay | **Not met** | §5 |
| Figma frames 6290:41579, 41659, 41693, 6801:23125 | Not verified in a running browser | frames inspected |
| Running-app approval and audit, non-author run | Not verified | needs #219, #224 and a tester |
| E2E for the approval flow | Not verified | CI E2E passed; it is not the live approval scenario |

## 7. Verification (code at `0e3fc7e`)

Tests ran on a clone on the Linux filesystem. Where the 5-second defaults timed out on a loaded 5-CPU machine, reruns used longer timeouts and fewer workers (temporary config, not committed).

| Check | Result |
| --- | --- |
| Lint, typecheck, build, `drizzle-kit check`, OpenAPI regeneration | PASS |
| API unit | PASS, 638/638 |
| Web tests | PASS in a standalone run; one M1 GitHub DOM test failed once under load |
| M4 governance integration | FAIL, 26/27; only the replay case |
| Full API integration, default timeouts | FAIL, 640 passed, 20 failed, 43 skipped |
| Rerun of the 10 other failed files | FAIL, 101/103 |
| E2E, running-browser check | NOT RUN locally |

CI on `f1162ff` (code identical to `0e3fc7e`): [CI run](https://github.com/intelli-collective/ChainOps/actions/runs/49457938582) `test-integration` FAIL with 701 passed, 1 failed (the replay case), 1 skipped. All other checks and [E2E](https://github.com/intelli-collective/ChainOps/actions/runs/49457926216) PASS.

The other local integration failures (including `[#99 AC3]` SIGTERM and `[AC-T-M1-014]` labels) passed in CI, so they are local to this machine.

## 8. Open items

- #219 and #224 are needed for live acceptance; #184 stays open. R184-02 remains open.
- D1 (C-011 closure ownership) awaits the lead's disposition.
- ASSUMPTION: the notification link goes to the inbox until an organization-slug path exists.
- Quorum counts and separate deployment-approval wording in Figma are omitted.

## 9. Git

- Base `main` at `8255946`. Code commit `0e3fc7e`; this handoff is a docs-only follow-up.
- Recovery refs and `.git/recovery-208/` are unchanged.

## 10. Instructions for review

- Range `origin/main...HEAD`. No independent review has been done on this revision.
- Focus: replay and authorization, T-26 lock order, T-27 evidence and rollback, tenant scope, refusal audit, D1 and policy binding.
- Use two eligible reviewer sessions for the non-author run and record revision and outcome.
