# D-STATE-006 — Individual watcher failure

**Scope:** Recovery tracked independently of current watcher

**Modules:** M3. **Evidence:** §7.4 pp12–13.

DERIVED recovery fragment from confirmed status meanings and retry requirement; incident recurrence and failed-retry state policy are open.

[Editable source](D-STATE-006.mmd)

```mermaid
stateDiagram-v2
 state "Error" as Error
 state "Retrying" as Retrying
 state "Recovered" as Recovered
 Error --> Retrying: retryable failure recovery attempt
 Retrying --> Recovered: operation or reconciliation succeeds
 note right of Error
 Non-retryable configuration may need intervention.
 Full recurrence and grouping model unresolved.
 end note
 note right of Recovered
 Does not resolve activity alerts.
 Does not describe contract security.
 end note
```
