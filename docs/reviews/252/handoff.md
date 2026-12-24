# Review Handoff - #252 feat(m3): alert on transactions

## 1. Phase
- Ticket: #252 / P-38 - feat(m3): alert on transactions
- Module: M3 Monitoring & Alerts
- Developer: Achintha Jayawickarama
- Development tool: Claude Code (Sonnet 5)
- Date: 2026-12-23

## 2. Objective
As a member, be warned when transactions to a watched contract fail too often: add a Transaction
alert-rule type that counts failed direct transactions against a tumbling-window threshold, and
collect the transaction evidence it needs.

## 3. Implemented
- `contract_transactions` table (M3-owned, never M2's `transactions`) storing direct transactions
  to a watched contract, with the same dedup/invalidation-column shape as `contract_events`.
- `AlertRuleType` (`event` | `transaction`) added to `alert_rules` and `alerts`; `eventSignature`
  is now nullable, paired with a check constraint enforcing non-null only for `event` rows.
- `EventIndexerService.index()` now reads every block in `[from, to]` (not just log-bearing ones)
  and collects direct transactions + receipts, gated by `AlertRulesRepository.hasEnabledTransactionRuleInTx`
  so the extra RPC cost is paid only when a watcher has an enabled Transaction rule.
- `TransactionsRepository` with the same `{projectId, registryEntryId}`-scoped `volumeInTx` /
  `windowStartsInTx` shape as `AlertsRepository`, counting `status = 'reverted'` transactions.
- `AlertEvaluationService` dispatches to the Transaction or Event evidence source by `rule.type`;
  `EvaluationRule` is now a discriminated union on `type` so `eventSignature` narrows correctly.
- `AlertRulesService`/`alert-rules.schema.ts`: `type` is a real discriminated union at the HTTP
  boundary; ABI/event-signature validation is skipped entirely for Transaction rules.
- Function-call decoding (`domain/tx-decode.ts`, best-effort, ADR-023 r6.4) for collected
  transactions, mirroring `domain/event-decode.ts`'s defensive style.
- Frontend: "Rule type" is a real Event/Transaction choice in the rule form; the Event picker,
  rules list, rule detail, and alert list/detail screens all branch on the rule's/alert's actual
  `type` instead of assuming Event. The rule detail and form disclose that internal calls aren't
  covered (ADR-023 r6.5).

## 4. Changed files
```
A  apps/api/db/migrations/0046_m3_add_contract_transactions_and_rule_type.sql
A  apps/api/db/migrations/meta/0046_snapshot.json
M  apps/api/db/migrations/meta/_journal.json
M  apps/api/openapi.json
M  apps/api/src/modules/m3-monitoring/application/alert-evaluation.int.spec.ts
M  apps/api/src/modules/m3-monitoring/application/alert-evaluation.service.ts
M  apps/api/src/modules/m3-monitoring/application/alert-rule-source.ts
M  apps/api/src/modules/m3-monitoring/application/alert-rules.int.spec.ts
M  apps/api/src/modules/m3-monitoring/application/alert-rules.service.ts
M  apps/api/src/modules/m3-monitoring/application/alerts-query.service.ts
M  apps/api/src/modules/m3-monitoring/application/event-indexer.int.spec.ts
M  apps/api/src/modules/m3-monitoring/application/event-indexer.service.ts
A  apps/api/src/modules/m3-monitoring/domain/tx-decode.spec.ts
A  apps/api/src/modules/m3-monitoring/domain/tx-decode.ts
M  apps/api/src/modules/m3-monitoring/http/alert-rules.controller.int.spec.ts
M  apps/api/src/modules/m3-monitoring/http/alert-rules.schema.ts
M  apps/api/src/modules/m3-monitoring/http/alerts.controller.int.spec.ts
M  apps/api/src/modules/m3-monitoring/http/alerts.schema.ts
M  apps/api/src/modules/m3-monitoring/infra/alert-rule-source.adapter.ts
M  apps/api/src/modules/m3-monitoring/infra/alert-rules.repository.ts
M  apps/api/src/modules/m3-monitoring/infra/alerts.repository.ts
M  apps/api/src/modules/m3-monitoring/infra/tables/alert-rules.table.ts
M  apps/api/src/modules/m3-monitoring/infra/tables/alerts.table.ts
A  apps/api/src/modules/m3-monitoring/infra/tables/contract-transactions.table.ts
A  apps/api/src/modules/m3-monitoring/infra/transactions.repository.ts
M  apps/api/src/modules/m3-monitoring/monitoring.jobs.module.ts
M  apps/web/src/features/m3-monitoring/alerts/alerts-screen.tsx
M  apps/web/src/features/m3-monitoring/alerts/alerts.ts
M  apps/web/src/features/m3-monitoring/rules/create-rule-screen.tsx
M  apps/web/src/features/m3-monitoring/rules/rule-detail-screen.tsx
M  apps/web/src/features/m3-monitoring/rules/rules-dom.spec.mjs
M  apps/web/src/features/m3-monitoring/rules/rules-screen.tsx
M  apps/web/src/features/m3-monitoring/rules/rules.ts
M  packages/api-client/src/schema.ts
```

## 5. Approved references
- `docs/predev/01-Decisions/ADR/ADR-023-monitoring-runtime.md` - rule 6 (Transaction-rule
  evidence, DECIDED [Gate1 OQ-34]): collection scope (direct transactions only, 6.2), storage
  table ownership (6.3), function decoding (6.4), internal calls not covered (6.5); also reused
  rule 2.1 ("Healthy" derivation) and rule 4 (confirmation helper) from the #276 phase.
- `docs/predev/07-Development-Plan/Deferred-Decisions/M3.md` - LATER-M3-003 (DEC-M3-007): adopted
  its "Recommended starting option" (UTC-aligned tumbling windows) for the failed-transaction
  condition; this already matched the existing `domain/alert-occurrence.ts` window math, reused
  unchanged.
- `packages/contracts/src/common/enums.ts` - `AlertRuleType`, `ReceiptStatus` (already existed,
  no contracts change needed).
- `packages/contracts/src/m1/rpc.ts` - `MonitorRpcClient.getBlock`/`getTransactionReceipt` (no M1
  interface change needed; both primitives already existed).
- Requirements: M3.6.F03, FR-M3-026 (unaffected), ADR-023 r6, LATER-M3-003, OQ-34.
- Not approved / open: none.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| [#252] Collected on hardhat-node (direct transactions evidence collected) | Met | `event-indexer.int.spec.ts`: "[#252] a confirmed failed transaction is collected once a Transaction rule is enabled", "[#252] with no enabled Transaction rule, transactions are never read or collected" |
| [#278] Rule raises an alert in a test | Met | `alert-evaluation.int.spec.ts`: "[#252] more failed transactions than the threshold raise one alert", "[#252] successful transactions never count toward the failed-transaction threshold" |
| Ticket's "How to test": create a failed-transaction rule; failing transactions raise an alert; good transactions raise nothing | Met | Same two `alert-evaluation.int.spec.ts` tests above, plus CRUD-level coverage in `alert-rules.int.spec.ts` ("[#252] a Transaction rule skips ABI event validation...", "[#252] a Transaction rule can be enabled without any ABI event check") and HTTP-level coverage in `alert-rules.controller.int.spec.ts` ("[#252] creates a Transaction rule with no event signature", "[#252] a Transaction body carrying an event signature field is rejected") |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm exec vitest run src/modules/m3-monitoring` (apps/api) | Backend unit + integration | PASS | 226 passed, 3 skipped (pre-existing Local-Hardhat-only skips) |
| `pnpm run test:m3` (apps/web) | Frontend rules/watchers/events/alerts unit+DOM | PASS | 47/47 (44 pre-existing + new `[#252]` cases) |
| `pnpm test` (apps/web, full suite) | Full web test suite | PASS except 1 pre-existing | 131/132; the 1 failure is `tokens.spec.mjs`'s Windows double-drive-letter spawn bug, unrelated to this change and already flagged in #276/#277's handoffs. `pnpm tokens:check` itself passes clean. |
| `pnpm turbo run lint typecheck` (root) | All packages | PASS | 12/12 |

- Coverage: no coverage tool configured for this runner; pass/fail counts above are exact.
- Not run: the Local-Hardhat-only `it.skipIf` tests in `event-indexer.int.spec.ts` (no
  `CHAINOPS_LOCAL_RPC_URL` in this environment) - pre-existing, not part of this change.
- Test limitations: the new Transaction-collection tests mock `MonitorRpcClient.getBlock`/
  `getTransactionReceipt`; no Local Hardhat run was done for the Transaction path specifically.

## 8. Known limitations and unfinished items
- Reorg invalidation is not wired for `contract_transactions`: the table's `isInvalidated`/
  `invalidatedAt` columns exist for parity with `contract_events` but nothing ever sets them.
  `EventIndexerService.reconcile()` is unchanged. ASSUMPTION: acceptable for this phase since the
  ticket's acceptance scenario never exercises a reorg; duplicating the reorg machinery for a
  second evidence stream is deferred. Moves to a future ticket if reorg-safety for Transaction
  evidence is needed.
- Only one Transaction condition kind is implemented: "failed transaction count in a tumbling
  window," reusing the existing `threshold`/`windowMinutes` columns. LATER-M3-003 also lists
  "failed rate" and "specific function called" as later options; both are deferred since the
  ticket's "How to test" scenario is fully satisfied by the count-based condition alone.
- Open questions for owners: none.

## 9. Git
- Base branch: main
- Base commit SHA: 6d8fa1fb7ee51e96c3fe8aa55e39e07a29958ffc
- Implementation branch: 252-alert-on-transactions
- Reviewed implementation commit SHA: 5a59b6ff86f34b57a186c8c8e888e14502dadfc0
- Pushed to origin: no
- Working tree at handoff: clean
- PR: UNAVAILABLE - not opened yet

## 10. Instructions for Claude's review
- Review range: `6d8fa1fb7ee51e96c3fe8aa55e39e07a29958ffc...5a59b6ff86f34b57a186c8c8e888e14502dadfc0`
- Focus first on: `event-indexer.service.ts` (the full-block-read + receipt-fetch hookup and its
  gating), `alert-evaluation.service.ts` (type dispatch), `tables/alert-rules.table.ts` /
  `tables/alerts.table.ts` (the paired type/eventSignature check constraints), and
  `tables/contract-transactions.table.ts`.
- Security surfaces touched (A-K): none (no auth, approval, signer, wallet, webhook or sandbox
  change).
- Documentation consistency check needed: yes, on whether the Transaction-rule scope cut
  (failed-count-only; no reorg wiring) matches ADR-023 r6 and LATER-M3-003 as described above.
- Commands to re-run: `pnpm exec vitest run src/modules/m3-monitoring` (apps/api); `pnpm run
  test:m3` (apps/web); `pnpm turbo run lint typecheck` (root).
- Out of scope, don't review: the unrelated `tokens.spec.mjs` Windows path failure (apps/web);
  pre-existing code untouched by this diff.

Fix round: main moved again (migrations 0043 to 0045 landed). The branch was rebased onto the current `origin/main` and the migration regenerated as `0046_m3_add_contract_transactions_and_rule_type.sql` (DB-31); its SQL is identical to the earlier version. No implementation logic changed.
