# D-FLOW-001 — Pipeline stages and failure exit

**Scope:** Mandatory cleanup after every path

**Modules:** M1; M4. **Evidence:** §5.4 pp6–7; §8.1 p15.

This expresses required activity ordering. Precise stage enum, cleanup-failure precedence and crash-recovery transitions are unresolved.

[Editable source](D-FLOW-001.mmd)

```mermaid
flowchart TD
 Q["Queued run"] --> R["Running: fresh container"]
 R --> C["Checkout exact SHA"]
 C --> B["Install and Build"]
 B --> T["Test"]
 T --> S["Slither: M4"]
 S --> P["Policy: M4"]
 C -->|"failure"| X["Skip later functional stages"]
 B -->|"failure"| X
 T -->|"failure"| X
 S -->|"failure"| X
 R -->|"cancel or timeout"| X
 P --> Cleanup["Always Cleanup"]
 X --> Cleanup
 Cleanup --> O["Persist immutable final outcome"]
```
