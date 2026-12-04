# Atomicity and recovery review

This is a targeted second-pass technical review. **SPEC-CONFIRMED** guarantees are stated with sources. Concrete persistence/locking mechanisms are **PROPOSED**, not selected architecture. Nothing adds an independent queue service; PostgreSQL remains both metadata store and queue substrate. The five modules remain logical owners within the shared web/api/worker deployment.

## Responsibility reconciliation

| Handoff | Confirmed provider → consumer | Source-backed invariant | Decision still required |
| --- | --- | --- | --- |
| Slither/Policy | M1 context → M4 stages → M1 outcome | Slither inside exact run container; failed scan is Execution error, policy separate | Direct call/awaited job; policy version instant; stage retries |
| Gate | M4 decision → M2 deploy worker | Run-level PM approval required for every target; missing/Blocked/Rejected denied; network eligibility is separate | Compact formula clarification; non-main review; concurrent governance changes |
| Artifact/signing | M1 → M2 | Immutable stored bytes; fingerprint recheck; M1-only key decryption | Hash inputs, wallet generation, nonce/signed transaction journal |
| Confirmed contract | M2 Registry → M3 | Registry only after receipt and confirmations; address/network/ABI provenance | Mandatory asynchronous watcher initialization after Registry registration; version family; reset epoch |
| Alert | M3 → M5, using M1 jobs | Named/default recipients and in-app read state; no module-local inbox | Event envelope, durable publication, consumer dedup |
| Membership/audit | M5 → all checks; all → M5 audit | Backend scope/roles; one audit table/function | Inherited Org rights; actor schema; mutation/audit failure coupling |

Sources: §§5.4–5.7 pp6–8, §§6.3–6.6 p9, §§7–10 pp10–20. See [proposed concrete contracts](../06-Interfaces/Proposed-Command-and-Result-Contracts.md).

## Deployment crash boundaries — required outcomes versus proposed mechanism

| Crash/failure point | Required outcome | PROPOSED mechanism to review | Evidence needed |
| --- | --- | --- | --- |
| Accepted request before submit job becomes visible | No lost accepted work or duplicate logical deployment | Persist intent and enqueue/durable-publication record in one PostgreSQL transaction compatible with chosen queue adapter | Crash after commit/before client response; same request identity returns same intent |
| Pre-sign check races with role/policy/key change | Fresh permission/eligibility/fingerprint/target/funding recheck immediately before signing | Serialize decision-sensitive intent; bind checked governance/key revisions and revalidate on conflict | Concurrent role removal/rejection/key rotation cannot bypass checked context |
| Signed but not broadcast | No new distinct creation transaction just because worker restarts | Secure durable journal of intended signer/chain/nonce/hash or signed bytes before external effect | Restart reuses/reconciles same identity rather than reserving a new nonce |
| Broadcast returns timeout or worker dies before hash saved | Unknown reconciled before another attempt | Derive/recover transaction identity from durable signed intent, query chain and nonce; identical retransmission only under approved recovery policy | Lost response leads to one contract, not a second nonce/creation |
| Receipt absent | Pending/Unknown is not Confirmed and not assumed Failed | Persist observed chain evidence and a reviewed pending-to-unknown policy; avoid arbitrary timeout assumption | Delayed receipt later confirms original attempt |
| Replaced/dropped transaction | History and outcome reconciled safely | Track replacement identity under approved nonce policy | No hidden replacement attempt or abandoned original treated as confirmed |
| Confirmed receipt before Registry/event commit | One Registry per confirmed deployment; durable required notifications/audit | Unique Registry deployment reference plus atomic confirmation/Registry/durable-publication commit | Retried confirmation creates no second Registry/inbox event |

Sources §§5.7,6.3–6.6 pp8–9. There is no atomic database transaction spanning PostgreSQL and a chain RPC. A lease or unique job key does not itself guarantee one external chain effect (DERIVED from the two independent systems). Exactly how to satisfy the no-duplicate requirement is DEC-M2-003, not an assertion that a queue library solves it.

Signing private keys remain M1-only. Storing signed bytes, if chosen, stores replay-capable transaction material and needs restricted handling; it does not justify giving M2 a key. No real funds/mainnet are added.

## Approval concurrency and mutable policy

Confirmed project decisions (updated 27–30 Nov 2026): one decision per Pipeline Run by the PM or a listed Developer; the initiator may decide only when the project's self-approval option is on. RECOMMENDED atomic first-valid decisive transition, no repeated counting, rejection reason required and unauthorized attempts recorded; rejected runs cannot deploy. (Updated Dec 2026 — RC-01/RC-03, E-0115; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

PROPOSED: one serialized transaction for decision insert, counted-review check, aggregate projection and durable audit/notification publication. A `(run, reviewer)` uniqueness strategy is only valid if the team decides one decision per reviewer and no replacement/reversal; the PDF says the same approval is not counted twice, not that one particular SQL uniqueness rule is final. Policy/result versions and settings changes require agreed binding semantics. Do not reinterpret a later policy save as rewriting immutable old evidence or permit cached approved state to outrun a fresh pre-sign check. Decisions: DEC-M4-004/006/008 and DEC-M5-008.

## Key replacement with outstanding attempts

Confirmed: Replace key exists, keys encrypted/never displayed, M2 worker only calls M1 signer, Local uses built-in account exception (§5.6 p7); Unknown attempts reconcile before retry (§6.6 p9).

The source does not say whether replacement is allowed while transactions are unresolved, whether old encrypted keys are retained, how a pending attempt stays attributable, or how Local replacement behaves. DEC-M1-018 and DEC-M1-011 remain open.

PROPOSED safe design for review: serialize replacement against creation of new signed intents; version wallet identity and retain historical signer metadata for attempts; prohibit switching signer/nonce on an already signed or Unknown attempt; resolve outstanding attempts with original transaction evidence. Decide whether to block replacement, allow new-generation future attempts, and retain/retire old encryption material before implementing. Do not infer that a fresh wallet inherits previous wallet balance or ownership privileges. Key replacement audit does not transfer contract owner/arbiter authority.

## Monitoring/reorg transaction boundaries

Confirmed: record network/block hash/number/tx hash/log index/tx index/time; per-watcher successful cursor; dedup/replay; reconcile reorganized logs and affected statistics/alerts; current watcher status differs from incident recovery and alerts (§§7.1–7.6 pp10–15).

PROPOSED: commit each successfully processed range with its event associations and cursor in a reviewed PostgreSQL transaction; scope lease to watcher so two workers cannot advance incompatible cursors. On reorg, mark/replace affected canonical evidence and recompute dependent aggregates/occurrence groups from valid evidence, with a durable correction plan. Do not emit an irreversible 'condition absent' conclusion while transaction collection or reorg repair is incomplete. Decide depth/finality boundary, hash checkpoints, incident grouping, alert corrections/reopening/notifications and time-window basis. DEC-M3-003/004/006/007/008/010 remain open.

A global blockchain event identity and a tenant-owned observation are different. Multiple organizations may legitimately index the same public event. Choose deduplication scope and associations that prevent duplicates **per intended observation** while preserving tenant-specific subscription and alert isolation. This is a newly identified schema design hazard, not a new feature.

## Project deletion and historical evidence

Confirmed: project Danger zone has delete confirmation (§9.4 p17); runs never edited/deleted, every deployment attempt and Registry history retained (§§5.4,6.4–6.5 pp7,9). The PDF does not decide purge, archive/tombstone, access to retained evidence, jobs/watchers shutdown or organization/account removal.

DEC-M5-003 blocks full implementation. PROPOSED option for product review: make project non-operational through a tombstone while retaining IDs/history and approved access to historical records; revoke future jobs/signing, pause collection as agreed, and keep required audit. This is an alternative, **not an approved 'soft delete' requirement**. A hard cascade over runs/artifacts/deployments contradicts explicit retention. No data-destruction endpoint or DDL cascade is finalized by this package.

## Local chain reset and endpoint addressing

SPEC-CONFIRMED: internal service is `http://hardhat-node:8545`; restarts invalidate Local contracts and Registry marks affected entries Local network reset (§2 p2; §6.5 p9). `127.0.0.1:8545` may be a valid published host endpoint for a host-side client if the installation explicitly maps it; it is not interchangeable with service discovery inside api/worker containers. It is not inherently a forbidden string. The documentation must distinguish who makes the request; Figma alone cannot prove that mapping.

Reset detection, network incarnation identity and Superseded/reset precedence remain DEC-M2-006. A proposed reset epoch must not silently become a confirmed schema column. Both Registry lifecycle diagrams should leave the disputed older-entry transition unresolved.

## Review outcome

The existing logical architecture is coherent and should be retained. Exact payload/transaction/isolation/locking algorithms remain engineering decisions. This review supplies concrete proposals and acceptance boundaries; it does not claim sign-off, code inspection, migrations or executed integration/security tests.
