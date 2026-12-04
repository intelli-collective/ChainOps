# D-SEQ-004 — Activity alert and recipient delivery

**Scope:** Rule evidence, occurrence grouping and M5 inbox

**Modules:** M1; M3; M5. **Evidence:** §§7.5–7.6 pp13–15; §§9.7,10.4 pp18,20.

Notification payload, publication atomicity, grouping/reopen and repeat-notification policy remain unresolved. An event-only collector cannot satisfy all transaction rules.

[Editable source](D-SEQ-004.mmd)

```mermaid
sequenceDiagram
 participant Q as M1 queue
 participant E as M3 evaluator
 participant D as Event and transaction evidence
 participant N as M5 notifications
 Q->>E: Evaluate enabled rule
 E->>D: Read typed rule window evidence
 D-->>E: Event or transaction/receipt/call records
 E->>E: Match condition and deduplicate/group occurrences
 alt New alert generated
 E->>E: Persist Open alert and source evidence
 E->>N: Alert notification event
 N->>N: Resolve named or default project recipients
 N->>Q: Schedule notification delivery
 Q->>N: Deliver background work
 N->>N: Persist recipient item and own read state
 end
```
