# Five vertical ownership slices

SPEC-CONFIRMED ownership §1 p1; the following implementation grouping is PROPOSED. Each owner delivers UI/backend/data/integration/tests for capabilities in their module; shared infrastructure stays with its named owner.

| Owner | Vertical scope | Shared contract supplied | Principal dependencies / tests |
|---|---|---|---|
| M1 — Trishan (team lead; leads system-level architecture) (Updated Dec 2026 — RC-15, E-0251; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | GitHub integration,versioned pipeline/runs,container build/test/artifacts,environments/wallets,background jobs | Artifact read,signTransaction,repository/configuration wizard steps,queue | M5 identities/audit; M4 stages. Verify SHA/config,cleanup,secret isolation,duplicate deliveries/lease recovery |
| Member2/M2 | Wizard,cost/funding,eligibility recheck,sign/submit/confirm,history/Registry | Registry read and confirmed-deployment handoff | M1 signer/artifacts/env/queue,M4 approval,M5 authorization/audit. Verify stale eligibility,Unknown reconciliation,no duplicate registry |
| Member3/M3 | Watchers,indexer/checkpoints/reorg,health/failures,events,transaction datasets,rules/alerts | Monitoring summaries and alert notification events | M1 env/queue,M2Registry/ABI links,M5 auth/notification/audit. Verify event replay,lag,Live-off,transactions without logs,grouping/recovery separation |
| M4 — Kaveesha (design lead) (Updated Dec 2026 — RC-15, E-0252; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | Run-bound Slither,findings/history,versionedpolicy,evaluation,runapproval | Slither/policy stage contracts and approval read | M1 exact run/container/artifacts,M5 roles/audit. Verify scannerfail≠clean,ack≠policychange,self/multiple approval/rejection |
| Member5/M5 | Public/auth/org/project/invites,role checks,dashboard,notifications,audit,release report | recordAudit,authorization,notification recipient/delivery/read state | Summary/evidence reads from allmodules. Verify isolation,invitations,reset token,resource links,perrecipient state |

Definition of Done for each feature: confirmed contract implemented; unresolved blockers explicitly decided; consistent UI/permission/failure behavior; owned data migration/references; idempotent external effects; required audit/notification effects; acceptance evidence; cross-module review; no secrets committed. This is a proposed delivery checklist, not a claim about repository CI. No schedule or member capacity is assumed.


**December 2026:** module names follow C-27 (M1 Pipeline & Execution, M2 Deployment & Registry, M3 Monitoring & Alerts, M4 Security & Governance, M5 Platform & Access). M2, M3 and M5 owners are recorded as Member 2/3/5 (no full names recorded, Q-04). Development has not started (C-09, 26 Nov 2026). The shared job queue (PostgreSQL with pg-boss, decided 2 Dec 2026) is M1's.
