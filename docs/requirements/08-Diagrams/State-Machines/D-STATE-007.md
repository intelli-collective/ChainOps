# D-STATE-007 — Activity alert handling

**Scope:** Awareness, handling and recurrence

**Modules:** M3. **Evidence:** §7.6 pp14–15.

Logical handling graph DERIVED from confirmed user actions; the source does not provide a complete guard table. Resolve-from-Open and Acknowledged-to-Resolved are proposed guard paths pending full agreement; only the listed status meanings/actions are confirmed.

[Editable source](D-STATE-007.mmd)

```mermaid
stateDiagram-v2
 [*] --> Open: enabled rule creates alert
 Open --> Acknowledged: authorized acknowledge
 Open --> Resolved: PROPOSED direct-resolve guard
 Acknowledged --> Resolved: PROPOSED resolve guard
 Resolved --> Open: authorized reopen; recurrence policy unresolved
 note right of Open
 Reopened means returned to Open, not a fourth stored state.
 Guard details and recurrence policy remain unresolved.
 end note
```
