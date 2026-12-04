# D-STATE-008 — Finding presence comparison

**Scope:** Successful later scan versus risk acknowledgement

**Modules:** M4. **Evidence:** §8.2 p15.

Presence and acknowledged risk are independent concepts; overlap/undo/reappearance/correlation are unresolved. Failed scan does not substantiate a fix (DERIVED).

[Editable source](D-STATE-008.mmd)

```mermaid
flowchart TD
 S["Successful current scan"] --> Q{"Finding compared to baseline"}
 Q -->|"first report"| New["New"]
 Q -->|"continues"| Present["Still present"]
 Q -->|"absent from later scan"| Fixed["Fixed"]
 Ack["PM acknowledges risk"] --> Audit["Audit acknowledgement; policy unchanged"]
```
