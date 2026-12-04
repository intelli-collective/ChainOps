# Logical module boundaries

**SPEC-CONFIRMED — PDF §1 p1 and §10.2 p19.** Each owner delivers a vertical slice across UI, backend, data and integration. A shared screen can compose data from several owners; a table's storage owner does not make every field's decision that owner's responsibility.

| Owner | Owns | Publishes | Must not take over |
| --- | --- | --- | --- |
| M1 Pipeline & Execution | GitHub connection, config/triggers/runs/stages/artifacts, environments/wallets/build variables, shared queue | Repository picker/config steps, run/artifact evidence, signing, background execution | M4 policy/approvals; M2 deployment choices; M3 alert decisions |
| M2 Deployment & Registry | Wizard, funding/eligibility checks, transaction construction/submission/tracking, deployment and Registry history | Confirmed Registry records and deployment evidence | Compilation/scanning; private-key ownership; governance approval |
| M3 Monitoring, Events & Alerts | Watchers/subscriptions/cursors/events/failures/transaction activity/rules/alerts | Runtime activity, health and generated-alert events | M2's confirmation/Registry authority; M5 notification inbox/recipient state |
| M4 Security & Governance | Exact-run scan, finding history, versioned release policy, policy evaluation, run approvals | Scan/policy evidence, approval status and governance audit events | Deployment requests; artifact lifecycle; UI-only access checks |
| M5 Platform & Access | Public/auth/org/project/membership/dashboard/notification/audit/report composition | Membership checks, recordAudit, notification delivery | Duplicating module records or taking ownership of run/Registry decisions |

## Shared screen composition

The project wizard is M5's workflow with M1's repository picker and pipeline configuration steps. The organization Integrations page is M5's shell with an M1 GitHub card. Environment navigation may appear among platform settings, but environment/wallet behavior belongs to M1. Security findings, approval and policy UI belongs to M4; the global audit and release report belong to M5 even if a frame name carries an M4 prefix. Figma labels are not ownership decisions.

## Synchronous and asynchronous contracts

**SPEC-CONFIRMED:** signing occurs during M2's deployment worker; audit is written through one M5 function; notifications originate as module events and are delivered by M5 jobs. Pipeline/deployment/watcher/alert/notification long work uses M1's shared queue.

**UNRESOLVED:** HTTP/internal call transports, exact event envelopes, Slither/Policy integration (direct call or awaited job), read-model shape, transaction boundaries and whether notifications/audit publication are committed with domain mutations. Do not represent an unspecified capability as an existing endpoint.

## Cross-module change review

**PROPOSED:** changes to a published capability are reviewed by provider and consumer owners together. Keep shared contract tests for signing identity/permission, run identity/version, artifact content/hash, approval count, Registry confirmation, event dedup/cursor and notification recipients. A module owner may start its internal UI/data work before every consumer is complete using an agreed stub contract, but must not mark integration verified until the real provider and recovery paths pass.
