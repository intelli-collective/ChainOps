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

## 5. C-012 same-key replay: resolved (authorized scope extension)

Authorization: the M4 owner reports verbal authorization from Fazreen (M5) and Trishan (lead), recorded in [the #208 comment](https://github.com/intelli-collective/ChainOps/issues/208#issuecomment-7725067372). It is owner-reported, not a GitHub approval by either; they still need to confirm the declarations in review.

- **M5 C-039 `IdempotencyStore`** over T-12: `claimInTx(tx, ctx, command)` returns `claimed | replay | reused | in_progress`; `completeInTx(tx, ctx, requestKey, response)` returns false and releases the claim when the response is over the 64 KiB cap. The fingerprint is the SHA-256 of canonical JSON (sorted keys) of operation, organization, project, resource and payload. Rows use `method = COMMAND` and `path` = the operation. The actor comes from `ctx` and must be a user. No new table, migration or error code.
- **Route delegation:** `@IdempotencyDelegated()` (`src/platform/http/`) makes M5's interceptor skip the C-012 route. Other routes are unchanged.
- **M4:** `decideRun` claims the key after the T-26 lock, replays by checking `run.approve` again and returning the stored record, and completes the claim in the same transaction as the decision, audit and notification. A refusal throws out of the transaction, so a refused request leaves no claim; only the standalone refusal audit remains. A key reused for another decision, run or payload gives `PLATFORM_IDEMPOTENCY_KEY_REUSED`; another user's key is independent. Replay on an archived project is refused by the lifecycle check, as before.
- **Docs and contracts:** `packages/contracts/src/m5/idempotency.ts`, token `IDEMPOTENCY_STORE`, `contracts.d.ts` §7a, Contract-Catalogue (C-012 amended, C-039 added), Shared-Tables T-12, ADR-007 rule 12.
- ASSUMPTION: the signature was derived from the T-12 service and `…InTx` conventions; owners confirm it in review.
- Tests changed: the C-012 contract suite now uses a fresh key per call, because a key is scoped to its run and payload. Assertions are not weakened.

## 6. Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| Concurrent decisions: one wins | Met in PostgreSQL tests | governance integration spec |
| One test per refusal code, TST-09 | Met in PostgreSQL and HTTP tests | same |
| Double click sends one decision; HTTP replay | Met in component and HTTP tests; same-key concurrency, key reuse, rollback and retry, cross-actor and replay authorization in PostgreSQL tests | approval-review spec |
| C-012 facade replay (direct, HTTP, mixed) | Met in CI | governance integration spec |
| Figma frames 6290:41579, 41659, 41693, 6801:23125 | Not verified in a running browser | frames inspected |
| Running-app approval and audit, non-author run | Not verified | needs #219, #224 and a tester |
| E2E for the approval flow | Not verified | CI E2E passed; it is not the live approval scenario |

## 7. Verification

Final head `7db4e54`. [CI run](https://github.com/intelli-collective/ChainOps/actions/runs/49499544643): all 14 checks PASS, including `test-integration` (83 files; 724 passed, 1 skipped), unit, lint, typecheck, build, migrations, OpenAPI drift, contract names and E2E. E2E is the smoke run, not the live approval scenario.

Local, before the final pushes: lint, typecheck (API and contracts), API unit 638/638 and contracts 630/630 PASS on a Linux-filesystem clone. **Integration tests were not run locally for this change**: Docker Desktop had stopped and could not be restarted. CI is the integration evidence.

History: CI on `b0fc9dd` failed 12 tests and on `086ed7e` failed 5; all were defects in my tests, not the fix (a helper that shadowed the spec's `pending` constant, a shared request key across runs, and a run initiated by the deciding PM). Corrected in `7db4e54` without weakening any assertion or the self-approval rule.

New tests: C-039 store spec (`m5-platform/public/idempotency.int.spec.ts`); in `governance-service.int.spec.ts`: direct, concurrent, different-key race, reused key, cross-actor and current-permission replay, refusal leaves no claim, rollback and retry, mixed HTTP and facade replay, delegated route stores a `COMMAND` row.

## 8. Open items

- Owners must confirm the C-039 declarations and the owner-reported authorization (§5).
- #219 and #224 are needed for live acceptance; #184 stays open. R184-02 remains open.
- D1 (C-011 closure ownership) awaits the lead's disposition.
- ASSUMPTION: the notification link goes to the inbox until an organization-slug path exists.
- Quorum counts and separate deployment-approval wording in Figma are omitted.

## 9. Git

- Merged `main` into the branch twice (`eece171`, `b0fc9dd`; one conflict in `apps/web/package.json`, both sides kept). Commits: `0e3fc7e` recovered decision work, `1d3604d` M5 store, `c58e5b2` M4 integration, `086ed7e`, `7db4e54` test fixes.
- Recovery refs and `.git/recovery-208/` are unchanged.

## 10. Instructions for review

- Range `origin/main...HEAD`. No independent review has been done on this revision.
- Focus: replay and authorization, T-26 lock order, T-27 evidence and rollback, tenant scope, refusal audit, D1 and policy binding.
- Use two eligible reviewer sessions for the non-author run and record revision and outcome.
