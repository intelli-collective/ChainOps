# Claude Review - #275 acknowledge, resolve and reopen an alert

## 1. Phase and reviewed revision
- Handoff: docs/reviews/275/handoff.md
- Module / developer / tool: M3 / Achintha / Claude Code
- Review range: d65498c...fdea836 (branch 275-handle-alerts, PR none)
- Revision check: handoff matches the code.
  - `git rev-parse fdea836` exists.
  - The merge-base with origin/main is b441768, as stated.
  - The name-status list matches §4.
  - Only `docs/reviews/275/*` comes after the reviewed SHA.
- Reviewer: Claude (claude-opus-5-5), 2026-12-21
- Skills applied: code-review + security-deployment-review (permission-guarded write route) +
  documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - all ticket steps work and are tested. Two Medium findings (R275-01:
append-only history is not enforced; R275-02: reopen lock order) and one Low finding should be fixed
before merge. The Figma visual check is left for the non-author run.
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R275-01 | Medium | apps/api/db/migrations/0039_m3_alert_status_history_integrity.sql:7 | The comment says "History is append-only: no UPDATE or DELETE grant", but `0001_platform_app_grants.sql:3-4` already gives `chainops_app` SELECT, INSERT, UPDATE, DELETE on every new `monitor` table by default privileges. The extra `GRANT SELECT, INSERT` removes nothing, so the app role can still change or delete history rows (compare `0009_m5_audit_append_only.sql:3`, `0024_…:11`). | Replace the GRANT with `REVOKE UPDATE, DELETE, TRUNCATE ON monitor.alert_status_history FROM chainops_app;` and add an integration test that an UPDATE as the app role is refused. | CONFIRMED | Open |
| R275-02 | Medium | apps/api/src/modules/m3-monitoring/application/alert-handling.service.ts:79-108 | Reopen locks the alert, checks for other unresolved alerts without a lock, sets the alert to `open`, and only then locks the rule. The evaluator (`alert-evaluation.service.ts:81`, `alerts.repository.ts:104-122`) locks the rule first, then inserts a new alert. If both run at once for the same rule and contract, the evaluator's insert waits on the unique index `alerts_one_unresolved_rule_target` held by the reopen, and the reopen waits for the rule lock, so PostgreSQL aborts one of them (deadlock, a 500 for the member). Two members reopening two resolved alerts of the same rule at once give a unique-violation 500 instead of `M3_ALERT_TRANSITION_NOT_ALLOWED`. | For reopen, lock the rule first, in the same order as the evaluator: read the alert's `ruleId`, then `findLockedInTx(rule)`, then `lockInTx(alert)` and `otherUnresolvedInTx`. Add a test where two reopens of the same rule run at once: one wins, the other gets NOT_ALLOWED. | POSSIBLE - traced from code; not reproduced by a test | Open |
| R275-03 | Low | apps/api/src/modules/m3-monitoring/application/alerts-query.service.ts (`allowedCommands`) | `allowedCommands` comes from the state only. A resolved alert shows Reopen even while a newer alert of the same rule and contract is unresolved; clicking it gives "This alert can't be changed that way." Ticket step 2 says a step that is not allowed has no button. | When the state is `resolved`, leave out `reopen` if `otherUnresolvedInTx` finds one; add an HTTP test. | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Acknowledge, resolve with a note, reopen: each step in the history | Met | Met | int + HTTP + DOM tests named in the handoff; re-run PASS |
| A step that is not allowed has no button and the API refuses | Met | Met (edge case R275-03) | `alert-transition.spec.ts`, HTTP 409, DOM `a resolved alert offers reopen…` |
| Two people act at once: one wins | Met | Met | int `two people act at once…`; CAS `transitionInTx` plus row lock |
| [#275] Guard tests per transition | Met | Met | 14 tests, all 12 state/command pairs |
| AC-M3.7.F03-04 audit through the shared service | Met | Met | `audit.recordInTx` in the same transaction; actions from Jobs-and-Events |
| ADR-023 r7.5 notify on reopen only | Met | Met | the only publish is inside `command === "reopen"`; `data` fields match the `alert.triggered` row, including `reopened` |
| ADR-023 r7.2 PM and Developer only | Met | Met | `@Requires("alert.handle")` on all three routes plus `assertCan` in the service; catalogue row 30 |
| [#285] Match Figma 6290:43323 / 43357 / 43391 | Not verified | Not verified (visual) | Copy, button labels, button order and icons match the frames' design context; the visual check is the non-author step (DoD A19) |

Not counted as requirements:
- The PROPOSED notification `eventId` rule (UUID v5 of `alert.triggered:<alertId>:reopen:<n>`).
  The code uses the history row ID, as #249 uses the alert ID. A retried command fails as STALE, so
  no duplicate event results.

## 7. Security observations
- Surface: a new authenticated write route (permissions).
  - All three routes have `@Requires("alert.handle")`.
  - The service repeats `assertCan` and the archived-project check inside the transaction.
  - A system actor is refused.
  - An alert of another project is 404 (`lockInTx` filters by `projectId`).
- Input:
  - Zod strict body; the note is trimmed, 1–1000 characters, and also checked by the database.
  - The UI renders the note and the actor's name as text. A DOM test proves an `<img onerror>` note is not run.
- Privacy: the history returns the display name only, never the email (HTTP test).
- No signer, wallet, sandbox, webhook or key surface is touched.
- No shared contract, table or enum is changed.
- The audit actions and error codes come from the catalogue.
- R275-01 weakens the append-only intent of an evidence table (integrity only, no data exposure).

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| vitest integration `alert-handling.int.spec.ts` + `alerts.controller.int.spec.ts` | PASS | PASS (18) |
| vitest unit `alert-transition.spec.ts` | PASS | PASS (14) |
| `pnpm --filter @chainops/web test:m3` | PASS (33) | PASS (33) |
| M3 integration (all) 100 + 2 skipped | PASS | not re-run (the files covering this ticket were re-run) |
| lint / typecheck / drift | PASS | not re-run (pre-commit hook ran on every commit) |
- Quality:
  - The tests cover every ticket step with negative paths: 403/404/409, stale, disallowed, archived, too-long note.
  - The tests run against real PostgreSQL and the real audit service.
- Missing tests:
  - a database refusal of UPDATE/DELETE on history (R275-01);
  - concurrent reopen against the evaluator or a second reopen (R275-02);
  - Reopen hidden when another alert is unresolved (R275-03).

## 9. Unverified items
- Visual match to the Figma frames: Kaveesha or the non-author run of `integration-and-acceptance.md` step 10.
- R275-02 has not been reproduced. A two-transaction test would confirm it.
- The full repository integration suite and e2e were not run (handoff §7).

## Review round 2 - 2026-12-21
- Previous reviewed SHA: fdea836. New reviewed SHA: d502faf5.
- Delta reviewed with `git range-diff d65498c..fdea836 d65498c..d502faf5`: commits 1, 3 and 5
  changed. `git diff fdea836 d502faf5` touches 5 API files only. After d502faf5 there are only
  `docs/reviews/275/*` changes.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R275-01 | Open | Fixed and verified | 0039 now has `REVOKE UPDATE, DELETE, TRUNCATE … FROM chainops_app`. The test `the status history is append-only for the app role` gets 42501 for each statement and fails on the old migration. |
| R275-02 | Open (POSSIBLE) | Fixed and verified | `alert-handling.service.ts` locks the rule (`findLockedInTx`) before `lockInTx` on reopen, the same order as the evaluator. The real-HTTP test `two reopens of the same rule at once…` returns 200 + 409 `M3_ALERT_TRANSITION_NOT_ALLOWED` and failed on the old code, so the race was real. |
| R275-03 | Open | Fixed and verified | `alerts-query.service.ts` drops `reopen` when `otherUnresolvedInTx` finds an alert. The same HTTP test sees `allowedCommands: []` on the refused alert. |

- New findings: none. The extra unlocked `getInTx` before the rule lock only supplies the rule ID;
  the alert is still locked and its state compared afterwards, so a change in between still gives
  STALE.
- Re-run on d502faf5:
  - handling + HTTP integration 20 PASS;
  - M3 integration 102 passed, 2 Hardhat skipped;
  - M3 unit 84 PASS;
  - lint 8/8, typecheck 7/7.
- Unverified (unchanged): the Figma visual check, which is the non-author step.
- Decision: **PASS WITH WARNINGS**. No open findings. The only warning is the visual Figma check,
  owned by the non-author tester / Kaveesha.
