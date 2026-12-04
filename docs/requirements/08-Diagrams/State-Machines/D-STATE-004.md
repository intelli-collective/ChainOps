# D-STATE-004 — Registry history

**Scope:** Supersession and Local reset are distinct triggers

**Modules:** M2. **Evidence:** §6.5 p9.



[Editable source](D-STATE-004.mmd)

```mermaid
stateDiagram-v2
 state "Active" as Active
 state "Superseded" as Superseded
 state "Local network reset" as Reset
 [*] --> Active: confirmed deployment creates entry
 Active --> Superseded: newer confirmed version in family
 Active --> Reset: Local chain restart detected
 note right of Superseded
 Family key unresolved (DEC-M2-005).
 Reset precedence for Superseded entries unresolved (DEC-M2-006).
 History remains retained.
 end note
```
