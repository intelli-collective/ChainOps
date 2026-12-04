# Events, background jobs and delivery contracts

## Background responsibilities

**SPEC-CONFIRMED — §5.7 p8:** PostgreSQL holds the shared queue. The worker executes pipeline runs, orphan-container cleanup, deployment submit/confirm (M2), watcher polling/alert checks (M3), and notifications (M5). Temporary failures retry, leases recover crashed-worker work, unique job keys prevent duplicate runs/deployments. These are responsibilities, not finalized queue type strings or a library schema.

| Job responsibility | Domain owner / queue provider | Input identity (DERIVED) | Confirmed outcome / recovery | Open details |
| --- | --- | --- | --- | --- |
| Pipeline execution | M1 / M1 | run/project/exact commit/config version | One project at a time; immutable outcome; cleanup always | Lease/timeout/CPU/memory/retry values; terminal job policy |
| Orphan cleanup | M1 / M1 | Run/container reference | Cleanup after failed/cancelled/timed-out/interrupted work | Orphan discovery and safe ownership marker |
| Deployment submit | M2 / M1 | deployment/run/artifact/environment | Rechecks then M1 signing/RPC; no duplicate deployment | Crash journal/nonce lock/broadcast reconciliation |
| Deployment confirm | M2 / M1 | attempt/hash/network | Receipt plus Local1/Sepolia2; Registry only confirmed | Poll interval; Unknown threshold; dropped/replaced handling |
| Watcher polling | M3 / M1 | watcher/Registry/ABI/cursor | Every 2s; confirmations, dedup, missed-block recovery/reorg | Batch/lease/backoff/reorg lookback and RPC limits |
| Alert evaluation | M3 / M1 | enabled rule/window/data progress | Match event/transaction conditions, group occurrences | Evaluation interval/grouping/reopen/data completeness policy |
| Notification delivery | M5 / M1 | domain event/recipient context | Persist unread item; recipient routing; link | Envelope/dedup/transaction coupling/retry terminal behavior |

## Confirmed notification events and recipients

**SPEC-CONFIRMED — §10.4 p20.** Event labels are documentation labels from the PDF, not a finalized enum or message schema.

| Event | Producer | Recipients |
| --- | --- | --- |
| Run failed | M1 | Person who pushed or started it |
| Deployer balance low | M1 | Project PMs |
| Run waiting for approval | M4 | Project PMs |
| Run approved / rejected | M4 | Run's author |
| Deployment confirmed / failed | M2 | Person who deployed plus PMs |
| Alert triggered | M3 | Members named in rule; default PMs and Developers |

M5 decides recipients and stores read/unread state (§9.7 p18). In-app delivery is current scope. General notification email is later; password-reset email is separately required now (§9.2 p17). The exact identity mapping between GitHub pusher/run author and ChainOps account, recipient changes after a queued event, failure notification for each outcome, and dedup between an actor who is also PM remain unresolved.

## Confirmed audit actions

**SPEC-CONFIRMED — §10.3 p19.** All use M5's single `recordAudit` function/table.

| Producer | Actions |
| --- | --- |
| M1 | GitHub connected/disconnected; pipeline config changed; run started manually/cancelled; environment created/changed; key replaced |
| M2 | Deployment requested/submitted/confirmed/failed |
| M3 | Watcher added/removed; alert rule changed; alert acknowledged/resolved |
| M4 | Policy changed; policy reevaluation of pending runs; run approved/rejected (human or automatic); self-approval used; self-approval setting / run-approver list changed; finding acknowledged; self-approval denied while option off (Updated Dec 2026 — RC-01, E-0112; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| M5 | Member invited; role changed; project created/deleted |

Unauthorized approval attempts are also refused and recorded (§8.5 p16). Alert reopening, investigation-note edits, individual watcher transitions, automatic first-run distinction and auth events are not all specified in this event list. Record exact ambiguities; adding events may be PROPOSED but not claimed as final requirements.

## Proposed reliability contract

**PROPOSED:** domain jobs/events carry stable source IDs and scope, consumers deduplicate by agreed operation keys, publication is durable with domain commits, and each recovery test injects failure at enqueue/claim/sign/broadcast/persist/cursor/publication boundaries. Backoff/retry ceilings, dead-job inspection and compensating actions require explicit decisions. None of these proposals changes the confirmed PostgreSQL queue architecture.

## Second-pass retry-safety clarification

A unique job key or lease does not atomically cover a blockchain broadcast or a later consumer write. No-duplicate business effects require the owner-specific request/attempt identity, chain reconciliation and persistence/publication contract. See [atomicity and recovery review](../04-Architecture/Atomicity-and-Recovery-Review.md) and [proposed command/result contracts](Proposed-Command-and-Result-Contracts.md). Deliberate later deployment of the same run is a new attempt; retry of one uncertain attempt preserves its identity. Outbox/journal mechanisms are PROPOSED and do not add another broker/service.
