# D-SEQ-003 — Confirmed event indexing and recovery

**Scope:** Checkpoint integrity and reorg reconciliation

**Modules:** M1; M2; M3. **Evidence:** §7.1 pp9–11; §7.4 pp12–13.

Initial cursor, confirmation boundary, transaction atomicity and reorg detection algorithm are unresolved. Incident recovery is separate from activity alert resolution.

[Editable source](D-SEQ-003.mmd)

```mermaid
sequenceDiagram
 participant Q as M1 job queue
 participant W as M3 watcher
 participant R as Environment RPC
 participant D as M3 records
 Q->>W: Poll work
 W->>D: Read subscriptions, ABI and successful cursor
 W->>R: Read confirmed block range and logs
 R-->>W: Blocks and raw logs
 W->>W: Check identity and decode
 alt Valid successful batch
 W->>D: Persist valid events and successful cursor
 else RPC, decoding or persistence fault
 W->>D: Record separate watcher failure
 W->>Q: Retry with backoff as applicable
 else Reorganization
 W->>D: Reconcile invalid events, statistics and alerts
 W->>R: Re-read affected range
 end
```
