# D-DATA-001 — Conceptual lifecycle ER relationships

**Scope:** Owner records and traceability links

**Modules:** All. **Evidence:** §11 pp20–22.

DERIVED conceptual cardinalities from baseline references; not final SQL DDL. Nullable relations, deletion rules, replacement tx multiplicity and watcher uniqueness require decisions.

[Editable source](D-DATA-001.mmd)

```mermaid
erDiagram
 ORGANIZATIONS ||--o{ PROJECTS : contains
 PROJECTS ||--o{ PIPELINE_RUNS : records
 PIPELINE_RUNS ||--o{ ARTIFACTS : produces
 PIPELINE_RUNS ||--o{ SECURITY_SCANS : references
 PIPELINE_RUNS ||--o{ APPROVALS : receives
 PIPELINE_RUNS ||--o{ DEPLOYMENTS : supports
 ARTIFACTS ||--o{ DEPLOYMENTS : supplies
 DEPLOYMENTS ||--o{ TRANSACTIONS : tracks
 DEPLOYMENTS ||--o| REGISTRY_ENTRIES : confirms
 REGISTRY_ENTRIES ||--o{ WATCHERS : monitors
 WATCHERS ||--o{ CONTRACT_EVENTS : indexes
 WATCHERS ||--o{ WATCHER_FAILURES : records
 REGISTRY_ENTRIES ||--o{ ALERT_RULES : targets
 ALERT_RULES ||--o{ ALERTS : generates
 ALERTS ||--o{ ALERT_NOTES : contains
```
