# Data dictionary

[The field-level CSV](Data-Dictionary.csv) inventories every field label in the 35 §11 table/entity entries, including the conditional custom `jobs` table. It records owner, logical meaning, evidence, source page and unresolved type/nullability. Grouped labels remain grouped; no fabricated SQL columns expand “tool versions”, “times”, “compiler metadata” or “install / build / test commands”.

The PDF explicitly says the list is a starting point for database design (§11 p20). A field appearing here therefore means **SPEC-CONFIRMED logical data responsibility**, not finalized SQL, required/optional status, API JSON shape or existing implementation. Meaning inferred from an identifier label is DERIVED. Feature-level rules such as unique account email and password-reset one-time use remain binding even while physical types are open.

## Expanded M3 behavior versus preliminary table fields

The updated behavioral requirements are authoritative even where §11 remains abbreviated. The following data must be represented or resolvable; placement and column names are not settled.

| Required information | Behavioral evidence | §11 representation | Classification / decision |
| --- | --- | --- | --- |
| Contract and network for each event | §7.1 p10; §7.3 p12 | `watcher_id` → Registry → deployment environment; raw log | SPEC-CONFIRMED information; normalized joins vs stored snapshot UNRESOLVED |
| Block hash | §7.1 p10; §7.3 p12 | No explicit column; may appear in raw_log | SPEC-CONFIRMED field requirement; column/encoding UNRESOLVED |
| Transaction index | §7.1 p10; §7.3 p12 | No explicit column | SPEC-CONFIRMED information; storage UNRESOLVED |
| Canonical/valid event identity and reorg reconciliation | §7.1 p10; §7.2 p11 | network/tx_hash/log_index required by behavior, no finalized constraint or validity flag | DERIVED need for canonical/invalidated record handling; policy/schema UNRESOLVED |
| Expected confirmed height and lag freshness | §7.2 p11 | watcher cursor exists; live/last-known RPC head not listed | SPEC-CONFIRMED metrics; derived formula expected confirmed height minus cursor; storage/cache strategy UNRESOLVED |
| Watcher health | §§7.1–7.2 pp10–11 | Current status and cursor available; no independent health column | SPEC-CONFIRMED operational metric; deriving it is valid but accepted delay threshold UNRESOLVED |
| Watcher ABI source/advanced settings/alternative RPC | §7.1 pp10–11 | Not explicit in watchers table | SPEC-CONFIRMED settings capability; exact options and storage UNRESOLVED |
| Start a watcher environment option | §7.1 p10 | Not explicit in environments table | SPEC-CONFIRMED conditional option; default unresolved §12 p22; storage placement UNRESOLVED |
| Transaction activity, receipts, decoded function calls | §7.5 pp13–14 | M2 transactions is deployment-linked; no M3 activity table listed | SPEC-CONFIRMED runtime inputs; separate record model/provider query strategy UNRESOLVED |
| Internal-call traces where required | §7.5 pp13–14 | No table listed | Conditional need; provider support and exact internal-call scope UNRESOLVED |
| Rule description, operator, threshold, ABI event/function | §7.5 p13 | Some may fit `params`; description not explicit | SPEC-CONFIRMED logical fields; exact bundle/schema UNRESOLVED |
| Rule notification recipients | §10.4 p20 | No explicit recipients column/relation | SPEC-CONFIRMED recipients/defaults; storage and membership resolution UNRESOLVED |
| Alert contract/target and source | §7.6 p14 | rule_id → target Registry; severity/reason present | SPEC-CONFIRMED display/context; snapshot vs current-rule reference UNRESOLVED |
| Alert status history and associated event/transaction records | §7.6 p15 | alert_notes exists, but not status-history/evidence relations | SPEC-CONFIRMED behavior; append-only history/evidence-link schema PROPOSED, names UNRESOLVED |
| Occurrence grouping identity | §7.6 p14 | occurrences/window exist, no explicit group key | SPEC-CONFIRMED duplicate prevention; group-key algorithm/schema UNRESOLVED |

## Security and representation decisions

Do not send stored password hashes, reset-token hashes, encrypted keys, secret values or decrypted RPC credentials to ordinary clients. This is DERIVED from credential secrecy, masked views and signing boundaries; field-level API projections must be designed explicitly. API serialization, address/number precision, timestamp timezone/display, money units, ABI/receipt JSON schema, string lengths and normalization rules remain undecided. Failure-history UI explicitly requires UTC `last seen` (§7.4 p13); this does not settle every database timestamp type.

The preliminary event fields cannot justify silently deleting block hashes or transaction indexes. Conversely, a useful proposed field must remain labeled PROPOSED rather than retroactively attributed to §11.
