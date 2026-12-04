# D-STATE-005 — Watcher control and connection fragment

**Scope:** User pause versus unexpected disconnection

**Modules:** M3. **Evidence:** §7.1 p10.

Monitoring is an abstract diagram state. This deliberately avoids claiming a complete stored transition model.

[Editable source](D-STATE-005.mmd)

```mermaid
stateDiagram-v2
 state "Monitoring" as Monitoring
 state "Paused" as Paused
 state "Disconnected" as Disconnected
 Monitoring --> Paused: user Disconnect
 Monitoring --> Disconnected: unexpected RPC communication loss
 note right of Monitoring
 Abstract grouping, not a stored status.
 Starting, Active, Lagging, Error also confirmed.
 Complete status precedence/transition graph unresolved.
 end note
 note right of Paused
 Resume Monitoring is supported.
 Intermediate recovery states remain undefined.
 end note
```
