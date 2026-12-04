# D-STATE-003 — Deployment resolution

**Scope:** Submitted is separate from confirmation

**Modules:** M2. **Evidence:** §§6.3–6.6 p9.

Pending/Submitted alias policy is open. The diagram does not finalize Unknown retry transitions or transaction replacements.

[Editable source](D-STATE-003.mmd)

```mermaid
stateDiagram-v2
 state "Submitted / Pending" as Pending
 state "Confirmed" as Confirmed
 state "Failed: reverted" as Failed
 state "Unknown" as Unknown
 Pending --> Confirmed: receipt and required confirmations
 Pending --> Failed: reverted receipt
 Pending --> Unknown: outcome not yet determined
 note right of Unknown
 Reconcile against chain before another attempt.
 Pending-versus-Unknown timing and return paths unresolved.
 end note
 note right of Confirmed
 Create one Registry entry.
 A hash alone is insufficient.
 end note
```
