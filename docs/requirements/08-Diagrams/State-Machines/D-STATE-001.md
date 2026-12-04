# D-STATE-001 — Run execution versus outcome

**Scope:** Small confirmed execution fragment

**Modules:** M1. **Evidence:** §5.4 pp6–7; §10.1 pp18–19.

Confirmed fragment only. Passed/Policy blocked/Compile failed/Test failed/Cancelled/Execution error are outcome values, not invented execution states.

[Editable source](D-STATE-001.mmd)

```mermaid
stateDiagram-v2
 [*] --> Queued
 Queued --> Running: worker starts
 note right of Queued
 Cancel is permitted while Queued.
 Cancellation terminal execution enum is undefined.
 end note
 note right of Running
 Cancel and timeout must terminate work.
 Final outcome is recorded once.
 Full execution status enum is unresolved.
 end note
```
