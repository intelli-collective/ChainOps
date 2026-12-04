# D-ARC-002 — Module dependency contracts

**Scope:** Producer-consumer relationships

**Modules:** All. **Evidence:** §10.2 p19.

Arrows mean uses a capability or evidence, not a synchronous call graph. The five modules are ownership areas, not five services.

[Editable source](D-ARC-002.mmd)

```mermaid
flowchart TD
 M5["M5: authorization, audit, notifications"] --> M1["M1: runs, artifacts, signing, queue"]
 M1 --> M4["M4: scan, policy, run approval"]
 M2["M2: deployment and Registry"] --> M1
 M2 --> M4
 M3["M3: monitoring and alerts"] --> M2
 M3 --> M1
 M1 --> M5
 M2 --> M5
 M3 --> M5
 M4 --> M5
```
