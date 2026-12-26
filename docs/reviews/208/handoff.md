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
- No migration. The branch does change M5 and `packages/contracts` under the recorded scope extension (§5): `packages/contracts/src/m5/{idempotency,index,tokens}.ts`, `contracts.d.ts` §7a, Contract-Catalogue (C-012, C-039), Shared-Tables T-12, ADR-007 rule 12, and the M5 idempotency service, interceptor, repository, facade and modules. `apps/api/openapi.json` and `packages/api-client/src/schema.ts` carry the new route; regenerating them gives no further diff (CI `openapi-drift` PASS).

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

Code head `7db4e54` (last code commit; the CI run below is for it). Branch head at handoff `968e60b` and review fix-up head differ from it only in `docs/reviews/208/*`. [CI run](https://github.com/intelli-collective/ChainOps/actions/runs/49499544643): all 14 checks PASS, including `test-integration` (83 files; 724 passed, 1 skipped), unit, lint, typecheck, build, migrations, OpenAPI drift, contract names and E2E. E2E is the smoke run, not the live approval scenario.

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

- Base `3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8` (merge-base with `origin/main` at review time; `main` has since moved, PR is BEHIND, no overlap). Reviewed code head `968e60bb60e642717f9b682ff012abe9bc853bf3` (code identical to `7db4e54`). Range `3bf2bc0...968e60b`.
- Changed files (43 at `968e60b`): M4 `application/{approvals-query,decide-approval,governance,run-notification-event-id,temp-stand-in.providers}`, `governance{,.http}.module`, `http/{approval-decision.controller,approvals.controller,approvals.schema}`, `infra/governance.repository`, two int specs; M5 `application/idempotency.service`, `http/idempotency.interceptor`, `infra/idempotency-keys.repository`, `public/idempotency.{facade,int.spec}`, `platform-access{,.http}.module`; `src/platform/http/idempotency-delegated.decorator.ts`; API test support (`approval-service-contract`, `m1/governance-runs`, `stand-ins/m4/approval.stand-in`); `apps/api/openapi.json`; `packages/api-client/src/schema.ts`; `packages/contracts/src/{facades.spec,m5/idempotency,m5/index,m5/tokens}`; web `approval-review/*` (4 files), approvals screen and spec, review page, `package.json`; docs: ADR-007, Shared-Tables, Contract-Catalogue, contracts.d.ts, this handoff. Full list: `git diff --name-status 3bf2bc0...968e60b`.
- Independent review: `docs/reviews/208/review.md` (FAIL, round 1). Outstanding: live acceptance (#184, #219, #224, non-author run, Figma), C-039 owner confirmation, lead disposition of D1.

## 11. Fix round 1 (R208-02)
Handoff corrected only: §4 scope, §7 head wording, §10 base, head and file list. No code changed; test evidence and open acceptance unchanged. R208-01 (owner confirmation) and R208-03 (Low) remain open.
- Focus: replay and authorization, T-26 lock order, T-27 evidence and rollback, tenant scope, refusal audit, D1 and policy binding.
- Use two eligible reviewer sessions for the non-author run and record revision and outcome.

## 12. Fix round 2 — R208-03, 2026-12-26

This continuation supersedes historical status only where explicitly stated. Earlier
rounds remain intact. It is a bounded partial delivery of reopened #208, not closure.

- Base: `cc7f43fdae3082fbe0e70cccd382a96f27abcfd1` (latest fetched main).
- Reviewed implementation: `fc64c0ca0d137964910be511900d1c0be760a469`.
- Branch: `208-complete-decision-replay`; subsequent commits are handoff/review/status docs only.
- Draft partial-delivery PR: [#557](https://github.com/intelli-collective/ChainOps/pull/557).
- Changed implementation/test files: `apps/api/src/modules/m4-governance/application/decide-approval.service.ts`
  and `apps/api/src/modules/m4-governance/public/governance-service.int.spec.ts`.
- Documentation addition: `docs/testing/m4-status-2026-12-26.md`, requested workspace
  status, issue/PR reconciliation, proposed continuation order and unsent team-test message.

### Scope and approved references

R208-03: honor the existing C-039 `completeInTx` boolean. A false completion now throws
the existing `UnavailableError("database")` inside the decision transaction. Decision,
governance state, audit, notification and claim roll back, allowing a safe retry.
Today's response is normally below the 64 KiB cap; this addresses the documented edge
case rather than a demonstrated common failure. No contract, schema, permission, audit
action, error code, UI or migration changes. HTTP listener setup moves into `beforeAll`
so the HTTP scenario no longer depends on an earlier test starting the server.

References: existing sections 2–6 above; `packages/contracts/src/m5/idempotency.ts`
(completion guarantee), C-012 in `packages/contracts/src/m4/`, Definition-of-Done A19–A22,
M4 module AGENTS and PR reviewer checklist. Review approval transaction/replay surfaces
only; preserve existing authorization and lock order. No new architectural decision.

### Acceptance and observed verification

| Criterion / check | Result |
| --- | --- |
| Completion failure cannot commit a decision or its effects | Met in new real-PostgreSQL regression: response, audit, job, claim and governance checks. |
| Same key retries after rollback and then replays one success | Met in the same regression. |
| Test fails against original implementation | Verified RED: false completion still returned success. |
| Final isolated regression | PASS, 1 passed / 33 filtered out; `/tmp/chainops-208-final-target.log`. |
| `pnpm lint` | PASS, eight tasks; `/tmp/chainops-208-lint.log`. |
| `pnpm typecheck` | PASS, seven tasks; repeated by commit hook. |
| `pnpm --filter @chainops/api test` after the fix | PASS, 120 files / 1,139 tests; `/tmp/chainops-208-api-unit.log`. |
| `pnpm test` | FAIL twice in two M3 DOM cases; isolated serial rerun of those files passes 19 tests. Aggregate result remains red. |
| Four relevant integration files, before fix | 117 passed / 2 failed: five-second test limits and HTTP connection-acquisition timeout. |
| Same four files with new regression | 118 passed / 2 failed: reviewer-race timeout and HTTP connection-acquisition failure. No timeout increase retained. |
| HTTP scenario in isolation with diagnostic `--testTimeout=30000` | PASS, 1 passed / 33 filtered out. Does not establish full-suite reliability. |
| Full integration suite, new browser/Figma and non-author runs, coverage | UNAVAILABLE — not run in this continuation. |

Re-run the new high-risk criterion from `apps/api`:
`pnpm exec vitest run --project integration src/modules/m4-governance/public/governance-service.int.spec.ts -t 'replay response cannot be stored'`.
Logs for the broader failures: `/tmp/chainops-status-integration.log`,
`/tmp/chainops-208-integration-final.log`, `/tmp/chainops-208-unit-final.log`.
The last four-file diagnostic briefly used longer per-test limits, removed after the
connection-acquisition failure persisted. No test budget or connection setting change
is delivered. Cause remains OPEN; no assertion or permission check was weakened.

### Outstanding acceptance and handover

Original live rejection/denial/race/audit/Figma/non-author evidence remains open, as do
TM6 #421 and M5 confirmation of C-039. Formal Trishan0 approval on historical PR #467
does exist; the earlier broad statement that no lead approval existed was stale.
Main now has a real browser core-flow test from #546; historical smoke-only statements
above describe the earlier revision, not today's main. This continuation has not run it.
Keep the new PR draft pending review/CI; use `Refs #208`, never `Closes #208`.

### Subsequent owner report and CI — 2026-12-26

Kaveesha reports that the requested owners' permissions are granted and authorizes
continuation with the existing C-039 contract. This is owner-reported permission,
not a formal GitHub review by M5 or a non-author test record. It does not specify
new dispositions for other open architecture questions.
All 14 checks passed on `f906d43a`: CI run `51915503848`, browser E2E run
`51915503885`. The recorded local timeout/M3 failures remain historical observations;
no root-cause fix or manual acceptance is claimed. Original #208 acceptance stays open.
