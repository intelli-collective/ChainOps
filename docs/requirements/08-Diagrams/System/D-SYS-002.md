# D-SYS-002 — Functional decomposition

**Scope:** Capability groups rather than screen numbering

**Modules:** All. **Evidence:** §1 p1; §§5–9 pp5–18.



[Editable source](D-SYS-002.mmd)

```mermaid
flowchart TD
 C["ChainOps"] --> M1["M1 Pipeline and Execution"]
 C --> M2["M2 Deployment and Registry"]
 C --> M3["M3 Monitoring, Events and Alerts"]
 C --> M4["M4 Security and Governance"]
 C --> M5["M5 Platform and Access"]
 M1 --> A["GitHub, configuration, runs, artifacts, environments, queue"]
 M2 --> B["Wizard, preflight, submit, confirmations, history, Registry"]
 M3 --> D["Watchers, indexing, failures, event and transaction rules, alerts"]
 M4 --> E["Slither, findings, policy, approval"]
 M5 --> F["Accounts, orgs, projects, membership, dashboard, audit, notifications, report"]
```
