# Functional decomposition

Ownership boundaries come from §1 p1. Submodule decomposition is DERIVED from the baseline obligations; it is not a new microservice architecture. Every feature document includes purpose, actor, entry, inputs, validation, flow, errors, outputs,data/UI/backend/security/audit/notification boundaries,evidence and acceptance.

## M1

- **M1.1 → M1.1.F01 — Install and manage the organization GitHub App**; source §§2, 5.1 pp2,5.
- **M1.1 → M1.1.F02 — Choose repository and handle lost access**; source §§5.1, 9.4, 12 pp5,17,22,23.
- **M1.2 → M1.2.F01 — Version pipeline configuration**; source §§5.2, 3, 11 pp3,5,6,21.
- **M1.2 → M1.2.F02 — Manage and inject build-only variables**; source §§5.2, 5.6, 11 pp6,7,21.
- **M1.3 → M1.3.F01 — Create the automatic first run**; source §§4, 5.3, 9.4 pp4,6,17.
- **M1.3 → M1.3.F02 — Verify pushes and create exact-commit runs**; source §§5.1, 5.3, 5.7 pp5,6,8.
- **M1.3 → M1.3.F03 — Start a manual run**; source §§3, 5.3 pp3,6.
- **M1.4 → M1.4.F01 — Execute the isolated six-stage pipeline**; source §§5.4, 8.1, 8.3 pp6,7,15,16.
- **M1.4 → M1.4.F02 — Observe run evidence and terminal outcomes**; source §§5.4, 10.1, 11 pp7,18,21.
- **M1.4 → M1.4.F03 — Cancel and re-run without rewriting history**; source §§3, 5.4 pp3,7.
- **M1.5 → M1.5.F01 — Persist immutable contract artifacts**; source §§5.5, 10.1, 11 pp7,19,21.
- **M1.5 → M1.5.F02 — Browse project and run artifacts**; source §§5.5, 3 pp3,7.
- **M1.6 → M1.6.F01 — Configure allowed deployment environments**; source §§2, 3, 5.6, 10.1 pp2,3,7,19.
- **M1.6 → M1.6.F02 — Generate, replace and fund deployer wallets**; source §§2, 5.6, 10.3, 10.4, 12 pp2,7,19,20,22,23.
- **M1.6 → M1.6.F03 — Provide restricted transaction signing**; source §§5.6, 6.3, 10.2, 12 pp7,8,9,19,22.
- **M1.7 → M1.7.F01 — Schedule durable background jobs**; source §§2, 5.7, 10.2, 11, 12 pp2,8,19,21,22.
- **M1.7 → M1.7.F02 — Recover orphan containers and bound run lifetime**; source §§5.4, 5.7, 12 pp7,8,22.
## M2

- **M2.1 → M2.1.F01 — Select an eligible run and deployable artifact**; source §§6.1, 6.2, 10.1 pp8,18,19.
- **M2.1 → M2.1.F02 — Choose environment and validate ABI constructor values**; source §§5.6, 6.1, 6.2, 6.5 pp7,8,9.
- **M2.1 → M2.1.F03 — Estimate cost, verify funding and review deployment**; source §§6.2, 6.3, 6.6 pp8,9.
- **M2.2 → M2.2.F01 — Recheck, sign and submit contract creation**; source §§5.6, 5.7, 6.3, 10.1, 10.2, 10.3 pp7,8,9,19.
- **M2.2 → M2.2.F02 — Track confirmations and reconcile uncertain outcomes**; source §§4, 6.3, 6.6, 10.1, 10.3, 10.4 pp5,9,19,20.
- **M2.3 → M2.3.F01 — Preserve every deployment attempt and its transaction evidence**; source §§6.4, 6.6, 9.9, 10.3, 11 pp9,18,19,21.
- **M2.4 → M2.4.F01 — Register confirmed contracts and maintain version/reset history**; source §§2, 6.5, 6.6, 10.2, 11 pp2,9,19,22.
- **M2.4 → M2.4.F02 — Expose contract evidence, runtime context and release links**; source §§6.5, 7.3, 9.9, 10.2 pp9,12,18,19.
## M3

- **M3.1 → M3.1.F01 — Create a watcher for a Registry contract**; source §§7.1 pp9,10.
- **M3.1 → M3.1.F02 — Configure event subscriptions and watcher settings**; source §§7.1 pp10,11.
- **M3.1 → M3.1.F03 — Test connection, pause and resume monitoring**; source §§7.1 pp10,11.
- **M3.1 → M3.1.F04 — Represent watcher operational status and health**; source §§7.1, 7.2 pp10,11.
- **M3.2 → M3.2.F01 — Poll confirmed blockchain ranges and retain progress**; source §§7.1, 7.2 pp10,11.
- **M3.2 → M3.2.F02 — Decode, persist and deduplicate events**; source §§7.1, 7.3, 11 pp10,12,22.
- **M3.2 → M3.2.F03 — Reconcile chain reorganizations**; source §§7.1, 7.4 pp10,12.
- **M3.2 → M3.2.F04 — Retry temporary failures and catch up missed blocks**; source §§7.1, 7.4 pp10,12.
- **M3.3 → M3.3.F01 — Show watcher health, valid-event count and indexing progress**; source §§7.2 pp11.
- **M3.3 → M3.3.F02 — Explore event throughput, monitored contracts and recent failures**; source §§7.2 pp11.
- **M3.4 → M3.4.F01 — Search, filter, freeze display and export events**; source §§7.3 pp11,12.
- **M3.4 → M3.4.F02 — Inspect event evidence and release context**; source §§7.3 pp12.
- **M3.5 → M3.5.F01 — Record operational failure types and recovery status**; source §§7.4 pp12,13.
- **M3.5 → M3.5.F02 — Inspect complete failure history**; source §§7.4 pp12.
- **M3.6 → M3.6.F01 — Create, view, edit, enable and disable alert rules**; source §§7.5, 10.4, 11 pp13,14,20,22.
- **M3.6 → M3.6.F02 — Define event-based conditions**; source §§7.5 pp13,14.
- **M3.6 → M3.6.F03 — Collect transaction evidence for transaction-based conditions**; source §§7.5 pp13,14.
- **M3.7 → M3.7.F01 — Evaluate enabled rules, create and group alerts**; source §§7.6 pp14,15.
- **M3.7 → M3.7.F02 — Search and filter the alert inbox**; source §§7.6 pp14.
- **M3.7 → M3.7.F03 — Acknowledge, resolve, reopen and investigate alerts**; source §§7.6, 10.3, 11 pp14,15,19,22.
- **M3.7 → M3.7.F04 — Publish alert notifications and monitoring evidence to shared services**; source §§7.6, 9.6, 9.7, 9.8, 9.9, 10.2, 10.3, 10.4 pp14,18,19,20.
## M4

- **M4.1 → M4.1.F01 — Execute Slither against the exact run revision**; source §§5.4, 8.1, 12 pp6,7,15,22.
- **M4.1 → M4.1.F02 — Normalize and preserve scan findings and evidence**; source §§8, 8.1, 8.2, 11 pp15,16,21.
- **M4.2 → M4.2.F01 — Track findings across scans and expose trends**; source §§8.2, 11 pp15,16,21.
- **M4.2 → M4.2.F02 — Inspect findings and acknowledge accepted risk**; source §§3, 8.2, 8.5, 10.3, 11 pp3,15,16,19,21.
- **M4.3 → M4.3.F01 — Maintain versioned project release policy**; source §§3, 4, 8.3, 10.3, 11 pp3,4,16,19,21.
- **M4.3 → M4.3.F02 — Evaluate exact run evidence against policy**; source §§5.4, 8.3, 8.5, 10.1, 11 pp6,7,16,18,19,21.
- **M4.4 → M4.4.F01 — List eligible approval work and review complete evidence**; source §§3, 8.4, 9.9 pp3,16,18.
- **M4.4 → M4.4.F02 — Approve or reject a run**; source §§3, 8.4, 8.5, 10.1, 10.3, 10.4, 11 pp3,4,16,19,20,21.
- **M4.4 → M4.4.F03 — Enforce the single run decision and the self-approval option**; source §§3, 8.4, 9.4, 11, 12 pp3,4,16,17,21,22,23.
- **M4.5 → M4.5.F01 — Write governance audit evidence through the shared service**; source §§8.5, 9.8, 10.2, 10.3, 11 pp16,18,19,21.
- **M4.5 → M4.5.F02 — Publish governance notification events**; source §§10.2, 10.4 pp19,20.
- **M4.5 → M4.5.F03 — Expose governance gate and reject unsafe bypasses**; source §§4, 8.3, 8.4, 8.5, 10.1, 10.2 pp5,16,18,19.
## M5

- **M5.1 → M5.1.F01 — Public product pages**; source §§9.1 pp17.
- **M5.2 → M5.2.F01 — Create account**; source §§9.2, 11 pp17,20.
- **M5.2 → M5.2.F02 — Sign in**; source §§9.2, 11 pp17,20.
- **M5.2 → M5.2.F03 — Recover password**; source §§9.2, 11 pp17,20.
- **M5.2 → M5.2.F04 — Profile, own account settings and sign out**; source §§9.2 pp17.
- **M5.3 → M5.3.F01 — Create organization**; source §§9.3, 11 pp17,20.
- **M5.3 → M5.3.F02 — Select organizations and isolate resources**; source §§2, 9.3 pp2,17.
- **M5.3 → M5.3.F03 — Manage organization details and integration shell**; source §§3, 9.3 pp3,17.
- **M5.4 → M5.4.F01 — Create project through five-step setup**; source §§4, 5.1, 5.2, 5.3, 9.4, 11 pp4,5,6,17,20.
- **M5.4 → M5.4.F02 — Manage project settings and governance controls**; source §§3, 9.4, 11, 12 pp3,4,17,20,22,23.
- **M5.4 → M5.4.F03 — Delete project with confirmation**; source §§3, 9.4, 10.3 pp3,17,19.
- **M5.5 → M5.5.F01 — Fixed roles and shared backend authorization**; source §§3, 9.3, 9.4, 10.2, 11 pp3,4,17,19,20.
- **M5.5 → M5.5.F02 — Invite and accept memberships**; source §§9.5, 11 pp17,20.
- **M5.5 → M5.5.F03 — Manage members and fixed role assignments**; source §§3, 9.3, 9.4, 10.3, 11 pp3,17,19,20.
- **M5.6 → M5.6.F01 — Aggregate authorized project dashboard**; source §§9.6, 10.2 pp17,18,19.
- **M5.7 → M5.7.F01 — Route module events to in-app notifications**; source §§5.7, 9.7, 10.2, 10.4, 11 pp8,18,19,20.
- **M5.7 → M5.7.F02 — Notification bell, popup and inbox**; source §§9.7, 11 pp18,20.
- **M5.8 → M5.8.F01 — Record shared cross-module audit events**; source §§8.5, 9.8, 10.2, 10.3, 11 pp16,18,19,20.
- **M5.8 → M5.8.F02 — Search audit trail and follow evidence**; source §§3, 9.8 pp3,18.
- **M5.9 → M5.9.F01 — Compose and export release evidence report**; source §§6.5, 9.9, 10.2 pp9,18,19.

See [Feature-Catalog.csv](Feature-Catalog.csv) and each module README. Business capability, ownership, backend boundary, frontend feature and sidebar grouping are separate views of this hierarchy. Shared services remain with one owner; consumers reference their contracts.
