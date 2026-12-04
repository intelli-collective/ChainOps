# Use-case catalog

Use cases below are DERIVED decompositions of source-confirmed capabilities. Actors and detailed preconditions/results belong to each feature specification; no new role is introduced. Formal source diagrams live in08-Diagrams/UML.

| Use case | Feature | Capability | Owner | Source |
|---|---|---|---|---|
| UC-M1.1.F01 | M1.1.F01 | Install and manage the organization GitHub App | M1 | §§['2', '5.1'] pp[2, 5] |
| UC-M1.1.F02 | M1.1.F02 | Choose repository and handle lost access | M1 | §§['5.1', '9.4', '12'] pp[5, 17, 22, 23] |
| UC-M1.2.F01 | M1.2.F01 | Version pipeline configuration | M1 | §§['5.2', '3', '11'] pp[3, 5, 6, 21] |
| UC-M1.2.F02 | M1.2.F02 | Manage and inject build-only variables | M1 | §§['5.2', '5.6', '11'] pp[6, 7, 21] |
| UC-M1.3.F01 | M1.3.F01 | Create the automatic first run | M1 | §§['4', '5.3', '9.4'] pp[4, 6, 17] |
| UC-M1.3.F02 | M1.3.F02 | Verify pushes and create exact-commit runs | M1 | §§['5.1', '5.3', '5.7'] pp[5, 6, 8] |
| UC-M1.3.F03 | M1.3.F03 | Start a manual run | M1 | §§['3', '5.3'] pp[3, 6] |
| UC-M1.4.F01 | M1.4.F01 | Execute the isolated six-stage pipeline | M1 | §§['5.4', '8.1', '8.3'] pp[6, 7, 15, 16] |
| UC-M1.4.F02 | M1.4.F02 | Observe run evidence and terminal outcomes | M1 | §§['5.4', '10.1', '11'] pp[7, 18, 21] |
| UC-M1.4.F03 | M1.4.F03 | Cancel and re-run without rewriting history | M1 | §§['3', '5.4'] pp[3, 7] |
| UC-M1.5.F01 | M1.5.F01 | Persist immutable contract artifacts | M1 | §§['5.5', '10.1', '11'] pp[7, 19, 21] |
| UC-M1.5.F02 | M1.5.F02 | Browse project and run artifacts | M1 | §§['5.5', '3'] pp[3, 7] |
| UC-M1.6.F01 | M1.6.F01 | Configure allowed deployment environments | M1 | §§['2', '3', '5.6', '10.1'] pp[2, 3, 7, 19] |
| UC-M1.6.F02 | M1.6.F02 | Generate, replace and fund deployer wallets | M1 | §§['2', '5.6', '10.3', '10.4', '12'] pp[2, 7, 19, 20, 22, 23] |
| UC-M1.6.F03 | M1.6.F03 | Provide restricted transaction signing | M1 | §§['5.6', '6.3', '10.2', '12'] pp[7, 8, 9, 19, 22] |
| UC-M1.7.F01 | M1.7.F01 | Schedule durable background jobs | M1 | §§['2', '5.7', '10.2', '11', '12'] pp[2, 8, 19, 21, 22] |
| UC-M1.7.F02 | M1.7.F02 | Recover orphan containers and bound run lifetime | M1 | §§['5.4', '5.7', '12'] pp[7, 8, 22] |
| UC-M2.1.F01 | M2.1.F01 | Select an eligible run and deployable artifact | M2 | §§['6.1', '6.2', '10.1'] pp[8, 18, 19] |
| UC-M2.1.F02 | M2.1.F02 | Choose environment and validate ABI constructor values | M2 | §§['5.6', '6.1', '6.2', '6.5'] pp[7, 8, 9] |
| UC-M2.1.F03 | M2.1.F03 | Estimate cost, verify funding and review deployment | M2 | §§['6.2', '6.3', '6.6'] pp[8, 9] |
| UC-M2.2.F01 | M2.2.F01 | Recheck, sign and submit contract creation | M2 | §§['5.6', '5.7', '6.3', '10.1', '10.2', '10.3'] pp[7, 8, 9, 19] |
| UC-M2.2.F02 | M2.2.F02 | Track confirmations and reconcile uncertain outcomes | M2 | §§['4', '6.3', '6.6', '10.1', '10.3', '10.4'] pp[5, 9, 19, 20] |
| UC-M2.3.F01 | M2.3.F01 | Preserve every deployment attempt and its transaction evidence | M2 | §§['6.4', '6.6', '9.9', '10.3', '11'] pp[9, 18, 19, 21] |
| UC-M2.4.F01 | M2.4.F01 | Register confirmed contracts and maintain version/reset history | M2 | §§['2', '6.5', '6.6', '10.2', '11'] pp[2, 9, 19, 22] |
| UC-M2.4.F02 | M2.4.F02 | Expose contract evidence, runtime context and release links | M2 | §§['6.5', '7.3', '9.9', '10.2'] pp[9, 12, 18, 19] |
| UC-M3.1.F01 | M3.1.F01 | Create a watcher for a Registry contract | M3 | §§['7.1'] pp[9, 10] |
| UC-M3.1.F02 | M3.1.F02 | Configure event subscriptions and watcher settings | M3 | §§['7.1'] pp[10, 11] |
| UC-M3.1.F03 | M3.1.F03 | Test connection, pause and resume monitoring | M3 | §§['7.1'] pp[10, 11] |
| UC-M3.1.F04 | M3.1.F04 | Represent watcher operational status and health | M3 | §§['7.1', '7.2'] pp[10, 11] |
| UC-M3.2.F01 | M3.2.F01 | Poll confirmed blockchain ranges and retain progress | M3 | §§['7.1', '7.2'] pp[10, 11] |
| UC-M3.2.F02 | M3.2.F02 | Decode, persist and deduplicate events | M3 | §§['7.1', '7.3', '11'] pp[10, 12, 22] |
| UC-M3.2.F03 | M3.2.F03 | Reconcile chain reorganizations | M3 | §§['7.1', '7.4'] pp[10, 12] |
| UC-M3.2.F04 | M3.2.F04 | Retry temporary failures and catch up missed blocks | M3 | §§['7.1', '7.4'] pp[10, 12] |
| UC-M3.3.F01 | M3.3.F01 | Show watcher health, valid-event count and indexing progress | M3 | §§['7.2'] pp[11] |
| UC-M3.3.F02 | M3.3.F02 | Explore event throughput, monitored contracts and recent failures | M3 | §§['7.2'] pp[11] |
| UC-M3.4.F01 | M3.4.F01 | Search, filter, freeze display and export events | M3 | §§['7.3'] pp[11, 12] |
| UC-M3.4.F02 | M3.4.F02 | Inspect event evidence and release context | M3 | §§['7.3'] pp[12] |
| UC-M3.5.F01 | M3.5.F01 | Record operational failure types and recovery status | M3 | §§['7.4'] pp[12, 13] |
| UC-M3.5.F02 | M3.5.F02 | Inspect complete failure history | M3 | §§['7.4'] pp[12] |
| UC-M3.6.F01 | M3.6.F01 | Create, view, edit, enable and disable alert rules | M3 | §§['7.5', '10.4', '11'] pp[13, 14, 20, 22] |
| UC-M3.6.F02 | M3.6.F02 | Define event-based conditions | M3 | §§['7.5'] pp[13, 14] |
| UC-M3.6.F03 | M3.6.F03 | Collect transaction evidence for transaction-based conditions | M3 | §§['7.5'] pp[13, 14] |
| UC-M3.7.F01 | M3.7.F01 | Evaluate enabled rules, create and group alerts | M3 | §§['7.6'] pp[14, 15] |
| UC-M3.7.F02 | M3.7.F02 | Search and filter the alert inbox | M3 | §§['7.6'] pp[14] |
| UC-M3.7.F03 | M3.7.F03 | Acknowledge, resolve, reopen and investigate alerts | M3 | §§['7.6', '10.3', '11'] pp[14, 15, 19, 22] |
| UC-M3.7.F04 | M3.7.F04 | Publish alert notifications and monitoring evidence to shared services | M3 | §§['7.6', '9.6', '9.7', '9.8', '9.9', '10.2', '10.3', '10.4'] pp[14, 18, 19, 20] |
| UC-M4.1.F01 | M4.1.F01 | Execute Slither against the exact run revision | M4 | §§['5.4', '8.1', '12'] pp[6, 7, 15, 22] |
| UC-M4.1.F02 | M4.1.F02 | Normalize and preserve scan findings and evidence | M4 | §§['8', '8.1', '8.2', '11'] pp[15, 16, 21] |
| UC-M4.2.F01 | M4.2.F01 | Track findings across scans and expose trends | M4 | §§['8.2', '11'] pp[15, 16, 21] |
| UC-M4.2.F02 | M4.2.F02 | Inspect findings and acknowledge accepted risk | M4 | §§['3', '8.2', '8.5', '10.3', '11'] pp[3, 15, 16, 19, 21] |
| UC-M4.3.F01 | M4.3.F01 | Maintain versioned project release policy | M4 | §§['3', '4', '8.3', '10.3', '11'] pp[3, 4, 16, 19, 21] |
| UC-M4.3.F02 | M4.3.F02 | Evaluate exact run evidence against policy | M4 | §§['5.4', '8.3', '8.5', '10.1', '11'] pp[6, 7, 16, 18, 19, 21] |
| UC-M4.4.F01 | M4.4.F01 | List eligible approval work and review complete evidence | M4 | §§['3', '8.4', '9.9'] pp[3, 16, 18] |
| UC-M4.4.F02 | M4.4.F02 | Approve or reject a run | M4 | §§['3', '8.4', '8.5', '10.1', '10.3', '10.4', '11'] pp[3, 4, 16, 19, 20, 21] |
| UC-M4.4.F03 | M4.4.F03 | Enforce the single run decision and the self-approval option | M4 | §§['3', '8.4', '9.4', '11', '12'] pp[3, 4, 16, 17, 21, 22, 23] |
| UC-M4.5.F01 | M4.5.F01 | Write governance audit evidence through the shared service | M4 | §§['8.5', '9.8', '10.2', '10.3', '11'] pp[16, 18, 19, 21] |
| UC-M4.5.F02 | M4.5.F02 | Publish governance notification events | M4 | §§['10.2', '10.4'] pp[19, 20] |
| UC-M4.5.F03 | M4.5.F03 | Expose governance gate and reject unsafe bypasses | M4 | §§['4', '8.3', '8.4', '8.5', '10.1', '10.2'] pp[5, 16, 18, 19] |
| UC-M5.1.F01 | M5.1.F01 | Public product pages | M5 | §§['9.1'] pp[17] |
| UC-M5.2.F01 | M5.2.F01 | Create account | M5 | §§['9.2', '11'] pp[17, 20] |
| UC-M5.2.F02 | M5.2.F02 | Sign in | M5 | §§['9.2', '11'] pp[17, 20] |
| UC-M5.2.F03 | M5.2.F03 | Recover password | M5 | §§['9.2', '11'] pp[17, 20] |
| UC-M5.2.F04 | M5.2.F04 | Profile, own account settings and sign out | M5 | §§['9.2'] pp[17] |
| UC-M5.3.F01 | M5.3.F01 | Create organization | M5 | §§['9.3', '11'] pp[17, 20] |
| UC-M5.3.F02 | M5.3.F02 | Select organizations and isolate resources | M5 | §§['2', '9.3'] pp[2, 17] |
| UC-M5.3.F03 | M5.3.F03 | Manage organization details and integration shell | M5 | §§['3', '9.3'] pp[3, 17] |
| UC-M5.4.F01 | M5.4.F01 | Create project through five-step setup | M5 | §§['4', '5.1', '5.2', '5.3', '9.4', '11'] pp[4, 5, 6, 17, 20] |
| UC-M5.4.F02 | M5.4.F02 | Manage project settings and governance controls | M5 | §§['3', '9.4', '11', '12'] pp[3, 4, 17, 20, 22, 23] |
| UC-M5.4.F03 | M5.4.F03 | Delete project with confirmation | M5 | §§['3', '9.4', '10.3'] pp[3, 17, 19] |
| UC-M5.5.F01 | M5.5.F01 | Fixed roles and shared backend authorization | M5 | §§['3', '9.3', '9.4', '10.2', '11'] pp[3, 4, 17, 19, 20] |
| UC-M5.5.F02 | M5.5.F02 | Invite and accept memberships | M5 | §§['9.5', '11'] pp[17, 20] |
| UC-M5.5.F03 | M5.5.F03 | Manage members and fixed role assignments | M5 | §§['3', '9.3', '9.4', '10.3', '11'] pp[3, 17, 19, 20] |
| UC-M5.6.F01 | M5.6.F01 | Aggregate authorized project dashboard | M5 | §§['9.6', '10.2'] pp[17, 18, 19] |
| UC-M5.7.F01 | M5.7.F01 | Route module events to in-app notifications | M5 | §§['5.7', '9.7', '10.2', '10.4', '11'] pp[8, 18, 19, 20] |
| UC-M5.7.F02 | M5.7.F02 | Notification bell, popup and inbox | M5 | §§['9.7', '11'] pp[18, 20] |
| UC-M5.8.F01 | M5.8.F01 | Record shared cross-module audit events | M5 | §§['8.5', '9.8', '10.2', '10.3', '11'] pp[16, 18, 19, 20] |
| UC-M5.8.F02 | M5.8.F02 | Search audit trail and follow evidence | M5 | §§['3', '9.8'] pp[3, 18] |
| UC-M5.9.F01 | M5.9.F01 | Compose and export release evidence report | M5 | §§['6.5', '9.9', '10.2'] pp[9, 18, 19] |
