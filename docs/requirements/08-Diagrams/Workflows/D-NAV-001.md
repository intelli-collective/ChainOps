# D-NAV-001 — Navigation architecture

**Scope:** Confirmed functional surfaces versus observed routes

**Modules:** All. **Evidence:** §§5–9; current-page reaction inventory.

DERIVED logical grouping, not a claim that these arrows are observed prototypes. Exact retrieved transitions are in Route-and-Destination-Matrix.csv; HTTP routes are unresolved.

[Editable source](D-NAV-001.mmd)

```mermaid
flowchart TD
 Public["Public and authentication"] --> Org["Organization and projects"]
 Org --> Workspace["Project workspace"]
 Workspace --> Build["Build: runs, configuration, artifacts"]
 Workspace --> Governance["Security, policy and run approvals"]
 Workspace --> Deploy["Release pipelines and Registry"]
 Workspace --> Monitor["Monitoring, events, rules and alerts"]
 Workspace --> Platform["Dashboard, audit and release report"]
 Org --> Overlays["Organization, profile and notification overlays"]
```
