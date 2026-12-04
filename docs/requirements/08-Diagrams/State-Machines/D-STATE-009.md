# D-STATE-009 — Policy result independence

**Scope:** Versioned decision values and evidence

**Modules:** M4. **Evidence:** §8.3 p16.

Decision alternatives, not transitions among policy results. Selection instant, rules and reevaluation semantics remain unresolved.

[Editable source](D-STATE-009.mmd)

```mermaid
flowchart TD
 E["Run build, test, scan and artifact evidence"] --> P["Evaluate versioned project policy"]
 P --> A["Allowed"]
 P --> R["Review required: reason retained"]
 P --> B["Blocked: new code/run required"]
 A --> Review["Run approval flow"]
 R --> Review
```
