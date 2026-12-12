# Tickets — human view of `tickets.json`

> **Superseded for planning (11 Dec 2026, DECIDED).** The current plan is `redesign-2026-12/ChainOps-Working-Plan.md`; the current tickets are `redesign-2026-12/ChainOps-Demo-Tickets.md`, `redesign-2026-12/ChainOps-Post-Demo-Tickets.md` and the GitHub issues. This file is kept as the record of the 4 Dec plan. Do not plan from it and do not run `create-github-issues.mjs`.

Generated from `tickets.json` (the single source of truth) by a script. Do not edit by hand: change the JSON and regenerate.
Goal, scope, acceptance and files live in the JSON and in the GitHub issues made from it.

Columns: **Wave** = earliest start wave (every dependency has a smaller wave). **Lane** = suggested assignee (owner role); it may differ from the module, and the module owner reviews it; the lead reviews lead paths (ADR-030 rule 5). **Pool** (AI account) is in `tickets.json` → field `pool` (ADR-031). **Core** = needed for `v0.1.0` (17 Dec).

| Sprint | Tickets | Core |
|---|---|---|
| S0 | 19 | 19 |
| S1 | 44 | 43 |
| S2 | 63 | 63 |
| S3 | 67 | 0 |
| S4 | 35 | 0 |
| **Total** | **228** | **125** |

## Sprint 0 — Sat 5 to Sun 6 Dec (foundation)

### S0 · `platform` (17)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-P-000 | `chore(platform): delete old branches and set the main ruleset` | S | 0 | — | M1 | yes |
| T-P-001 | `build(platform): scaffold pnpm workspace, config package and root files` | M | 1 | P-000 | M1 | yes |
| T-SP-04a | `docs(platform): record SP-04a pg-boss on Compose Postgres result` | M | 1 | P-000 | M5 | yes |
| T-SP-06 | `docs(platform): record SP-06 Drizzle parallel migrations result` | M | 1 | P-000 | M2 | yes |
| T-SP-07 | `docs(platform): record SP-07 in-transaction pg-boss send result` | M | 1 | P-000 | M3 | yes |
| T-P-002 | `feat(platform): add NestJS api, worker and migrate entry points` | M | 2 | P-001 | M1 | yes |
| T-P-003 | `ci(platform): add PR checks for lint, types, unit tests and commits` | M | 2 | P-001 | M2 | yes |
| T-P-004 | `feat(web): add Next.js app skeleton with route groups` | S | 2 | P-001 | M4 | yes |
| T-P-005 | `feat(contracts): add common types, error codes, job names and helpers` | M | 2 | P-001 | M3 | yes |
| T-P-020 | `feat(web): add design tokens and base UI kit from Figma` | M | 3 | P-004 | M4 | yes |
| T-P-006 | `feat(contracts): add module facade interfaces and DI tokens for m1–m5` | M | 3 | P-005 | M3 | yes |
| T-P-007 | `build(infra): add Compose stack with hot reload and Hardhat node` | M | 3 | P-002, P-004 | M2 | yes |
| T-P-008 | `feat(db): add Drizzle client, Tx type and base schema migration` | M | 3 | P-002, SP-06 | M1 | yes |
| T-P-009 | `feat(platform): add config validation, masked logging and health checks` | M | 3 | P-002 | M5 | yes |
| T-P-021 | `feat(web): add app shell with sidebar, header and project switcher` | M | 4 | P-020 | M4 | yes |
| T-P-013 | `ci(platform): add CODEOWNERS for module owners and lead paths` | M | 3 | P-003 | M3 | yes |
| T-P-016 | `chore(platform): add agent files, shared skills and attribution settings` | S | 3 | P-002, P-004 | M2 | yes |

### S0 · `m1` (1)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-SP-03 | `docs(m1): record SP-03 raw-body webhook verification result` | M | 3 | P-002 | M1 | yes |

### S0 · `m5` (1)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M5-002 | `feat(m5): add users and sessions tables` | S | 4 | P-008 | M5 | yes |

## Sprint 1 — Mon 7 to Thu 10 Dec

### S1 · `platform` (11)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-P-011 | `feat(platform): add call context, error mapping and validation pipe` | M | 4 | P-006, P-009 | M2 | yes |
| T-P-022 | `feat(web): add table, status badge, pagination and state components` | M | 4 | P-020 | M4 | yes |
| T-P-010 | `feat(platform): add QueueService on pg-boss with in-transaction send` | M | 4 | P-006, P-008, SP-04a, SP-07 | M1 | yes |
| T-P-012 | `test(platform): add Testcontainers harness, fixtures and stand-in layout` | M | 4 | P-008 | M3 | yes |
| T-P-017 | `test(platform): add ChainVault Hardhat fixture project` | S | 2 | P-001 | M2 | yes |
| T-P-023 | `feat(web): add form, dialog, confirm and toast components` | M | 4 | P-020 | M4 | yes |
| T-P-015 | `feat(platform): generate OpenAPI and typed api-client with drift check` | M | 5 | P-011 | M3 | yes |
| T-P-024 | `feat(web): add query client, api-client, polling hook and error display` | M | 6 | P-004, P-015 | M3 | yes |
| T-P-018 | `ci(platform): add e2e workflow with Playwright on the Compose stack` | M | 4 | P-007, P-004 | M3 | yes |
| T-P-014 | `ci(platform): add integration test and migrations-check jobs` | S | 5 | P-003, P-012 | M3 | yes |
| T-P-032 | `build(platform): add ticket helper and contract-name check scripts` | S | 4 | P-003, P-006 | M1 | no |

### S1 · `m1` (15)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M1-008 | `feat(m1): add versioned pipeline configs with a default config` | M | 6 | M5-003 | M1 | yes |
| T-SP-05a | `docs(m1): record SP-05a offline Hardhat and Slither runner result` | L | 3 | P-017 | M4 | yes |
| T-SP-08 | `docs(m1): record SP-08 laptop Docker reachability result` | M | 4 | P-007 | M3 | yes |
| T-M1-025 | `feat(m1): add environments with Local and Sepolia and the chain-ID check` | M | 6 | M5-003 | M2 | yes |
| T-M1-003 | `feat(m1): add encrypted GitHub App credentials and first-run setup` | M | 4 | P-008, P-009 | M1 | yes |
| T-M1-009 | `feat(m1): add run, stage and artifact tables with the status model` | M | 7 | M1-008 | M1 | yes |
| T-M1-026 | `feat(m1): add deployer wallets with encrypted keys and the wallet job` | M | 7 | M1-025, M1-003, P-010 | M2 | yes |
| T-M1-002 | `feat(m1): add GitHub installation, repository and delivery tables` | M | 6 | M5-003 | M1 | yes |
| T-M1-011 | `feat(m1): add the run executor walking skeleton with stub stages` | M | 8 | M1-009, P-010, M4-001 | M1 | yes |
| T-M1-001 | `test(m1): add stand-ins for run, sandbox, artifact, env and signer` | M | 5 | P-006, P-012 | M3 | yes |
| T-M1-013 | `build(m1): add runner image with Node 24, Hardhat and pre-warmed solc` | M | 4 | SP-05a | M4 | yes |
| T-M1-005 | `feat(m1): add webhook route with raw-body HMAC and delivery dedup` | M | 7 | M1-002, SP-03, P-010 | M1 | yes |
| T-M1-004 | `feat(m1): add GitHub App install callback and installation linking` | M | 6 | M1-003, M5-001 | M5 | yes |
| T-M1-027 | `feat(m1): add environment and wallet reads and the RPC client factory` | M | 8 | M1-026 | M2 | yes |
| T-M1-014 | `feat(m1): add Docker client via socket proxy with hardened containers` | M | 9 | M1-011, P-007 | M1 | yes |

### S1 · `m2` (4)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-SP-10 | `docs(m2): record SP-10 pg-boss per-wallet serialization result` | M | 5 | P-010 | M2 | yes |
| T-M2-002 | `feat(m2): add deployments, transactions and registry entries tables` | M | 8 | M1-009, M1-026 | M2 | yes |
| T-M2-003 | `feat(m2): add the attempt read port and deployments read API` | S | 9 | M2-002 | M2 | yes |
| T-M2-004 | `feat(m2): add deployment preflight and attempt creation` | M | 10 | M2-003, M5-012, M4-001, M1-001 | M2 | yes |

### S1 · `m3` (2)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M3-002 | `feat(m3): add watchers, subscriptions and contract events tables` | M | 9 | M2-002 | M3 | yes |
| T-M3-003 | `feat(m3): add the init-watcher handler for registered deployments` | M | 10 | M3-002 | M3 | yes |

### S1 · `m4` (4)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M4-001 | `test(m4): add stand-ins for stage, governance, approval, gate and policy` | M | 5 | P-006, P-012 | M4 | yes |
| T-M4-002 | `feat(m4): add security scans and findings tables` | M | 8 | M1-009 | M4 | yes |
| T-M4-005 | `feat(m4): add policy versions, evaluations and the default policy` | M | 8 | M5-003, M1-009 | M4 | yes |
| T-M4-003 | `feat(m4): run Slither through the RunSandbox capability` | M | 9 | M4-002, M1-001, SP-05a | M4 | yes |

### S1 · `m5` (8)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M5-003 | `feat(m5): add organization, project, membership and approver tables` | M | 5 | M5-002 | M5 | yes |
| T-M5-004 | `feat(m5): add session guard, secure cookie and CSRF protection` | M | 5 | M5-002, P-011 | M5 | yes |
| T-M5-001 | `test(m5): add stand-ins for permission, lifecycle, audit, notification` | M | 5 | P-006, P-012 | M5 | yes |
| T-M5-005 | `feat(m5): add sign-up with argon2id password hashing` | M | 6 | M5-004 | M5 | yes |
| T-M5-006 | `feat(m5): add sign-in, sign-out and login rate limiting` | M | 6 | M5-004 | M5 | yes |
| T-M5-012 | `feat(m5): add idempotency keys table and Idempotency-Key interceptor` | S | 5 | M5-002, P-011 | M5 | yes |
| T-M5-009 | `feat(m5): add audit events table and the audit service` | M | 6 | M5-003, M5-001 | M5 | yes |
| T-M5-007 | `feat(m5): implement the permission service with a default-deny matrix` | M | 6 | M5-003, M5-001 | M5 | yes |

## Sprint 2 — Fri 11 to Thu 17 Dec (`v0.1.0`)

### S2 · `platform` (11)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-INT-001 | `test(platform): add walking skeleton from push webhook to run outcome` | M | 10 | M1-010, M1-011, M1-021 | M1 | yes |
| T-INT-006 | `test(platform): add registry to watcher, alert and notification on Local` | M | 14 | M3-008, M3-006, M2-008, M5-010 | M3 | yes |
| T-INT-005 | `test(platform): add Local deployment end to end through the signer` | M | 14 | M1-028, M2-008, M4-009, M2-003, M1-027 | M2 | yes |
| T-INT-003 | `test(platform): run real Slither and policy stages on the fixture` | M | 13 | M4-006, M1-020, M1-017, M1-019, M4-011, P-017 | M4 | yes |
| T-INT-002 | `test(platform): add e2e for sign-up, organization and project wizard` | M | 10 | M5-015, M5-016, M5-017, M1-012, M4-005, P-018 | M1 | yes |
| T-INT-004 | `test(platform): add e2e for run finalization to human approval` | M | 13 | M4-013, M4-007, M1-021, M5-010, M5-007 | M4 | yes |
| T-INT-009 | `chore(platform): remove temporary stand-in bindings and guard in CI` | S | 15 | INT-003, INT-005, INT-006, M1-022, M1-006, M2-012, M4-010, M5-011, M5-008 | M2 | yes |
| T-P-019 | `chore(platform): add dev seed command with demo org, users and project` | S | 9 | M5-014, M5-005 | M4 | yes |
| T-INT-007 | `test(platform): verify a Sepolia deployment with a funded wallet` | S | 15 | INT-005, M2-010 | M2 | yes |
| T-INT-008 | `test(platform): add the full core-flow e2e on Local` | M | 15 | INT-002, INT-003, INT-004, INT-006, M2-010, M2-011, M2-012, M3-012, M5-018, M5-019, M1-023 | M1 | yes |
| T-INT-010 | `docs(platform): add the v0.1.0 demo script and tag the release` | S | 16 | INT-008, INT-007, INT-009, P-019, M1-007 | M1 | yes |

### S2 · `m1` (15)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M1-010 | `feat(m1): create a run and enqueue it on push to the release branch` | M | 8 | M1-005, M1-009, M5-001 | M1 | yes |
| T-M1-015 | `feat(m1): add the checkout stage with an installation token` | M | 10 | M1-014, M1-004 | M1 | yes |
| T-M1-021 | `feat(m1): finalize the run outcome and hand off to approval` | M | 9 | M1-011, M5-001, M4-001 | M1 | yes |
| T-M1-016 | `feat(m1): add build stage with per-stage network and install failures` | M | 11 | M1-015, M1-013, SP-08 | M1 | yes |
| T-M1-019 | `feat(m1): add artifact extraction with fingerprint, Kind and read API` | M | 12 | M1-016 | M2 | yes |
| T-M1-017 | `feat(m1): add the test stage, timeouts and run limits` | M | 12 | M1-016 | M1 | yes |
| T-M1-028 | `feat(m1): add the signer with pre-signing checks` | L | 13 | M1-027, M1-019, M2-001, M4-001 | M1 | yes |
| T-M1-022 | `feat(m1): add the run read service and runs API` | M | 8 | M1-009, M5-001 | M3 | yes |
| T-M1-006 | `feat(m1): add repository listing and GitHub connection status reads` | M | 7 | M1-004 | M5 | yes |
| T-M1-024 | `feat(m1): add manual run start on the default branch` | S | 9 | M1-010, M1-022 | M3 | yes |
| T-M1-020 | `feat(m1): add the RunSandbox capability for M4 stage calls` | M | 12 | M1-016 | M1 | yes |
| T-M1-007 | `feat(m1): add org integrations page with GitHub install and status` | S | 8 | M1-006, P-021, P-022 | M4 | yes |
| T-M1-012 | `feat(m1): add project setup steps and the first run for the wizard` | M | 8 | M1-008, M1-009, M1-006, M1-025 | M5 | yes |
| T-M1-023 | `feat(m1): add runs list and run detail screens with live polling` | M | 9 | M1-022, P-022, P-024 | M3 | yes |
| T-M1-018 | `feat(m1): add run log capture with masking and log budget` | M | 10 | M1-014 | M3 | yes |

### S2 · `m2` (9)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M2-001 | `test(m2): add stand-ins for attempt port, lifecycle hooks, registry` | S | 5 | P-006, P-012 | M2 | yes |
| T-M2-006 | `feat(m2): add the submit-deployment job with nonce journal and signing` | L | 11 | M2-004, SP-10, P-010 | M2 | yes |
| T-M2-009 | `feat(m2): add the deploy wizard run and environment steps` | M | 11 | M2-004, P-023, P-024 | M2 | yes |
| T-M2-007 | `feat(m2): add the confirm-deployment job and deployment notifications` | M | 12 | M2-006 | M2 | yes |
| T-M2-008 | `feat(m2): add registry sync with versions, supersession and handoff` | M | 13 | M2-007 | M2 | yes |
| T-M2-005 | `feat(m2): add the fee estimate and maximum cost` | M | 11 | M2-004 | M2 | yes |
| T-M2-012 | `feat(m2): add registry reads and registry screens` | M | 14 | M2-008, P-022 | M2 | yes |
| T-M2-011 | `feat(m2): add deployments list and deployment detail screens` | M | 10 | M2-003, P-022, P-024 | M2 | yes |
| T-M2-010 | `feat(m2): add the deploy wizard arguments, estimate and deploy steps` | M | 12 | M2-009, M2-005 | M2 | yes |

### S2 · `m3` (9)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M3-004 | `feat(m3): add the watcher loop runtime and recovery job` | M | 11 | M3-003, P-010 | M3 | yes |
| T-M3-005 | `feat(m3): index confirmed logs into events with an atomic checkpoint` | M | 12 | M3-004, M1-001 | M3 | yes |
| T-M3-007 | `feat(m3): add alert rule tables and the event rule API` | M | 10 | M3-002 | M3 | yes |
| T-M3-006 | `feat(m3): add watcher state transitions and health` | M | 13 | M3-005 | M3 | yes |
| T-M3-008 | `feat(m3): evaluate rules on new events and raise alerts` | M | 13 | M3-007, M3-005, M5-001 | M3 | yes |
| T-M3-001 | `test(m3): add stand-ins for watcher reads and member hooks` | S | 5 | P-006, P-012 | M3 | yes |
| T-M3-012 | `feat(m3): add alerts list and alert detail screens` | M | 14 | M3-008, P-022 | M3 | yes |
| T-M3-011 | `feat(m3): add the alert rule form screen` | M | 11 | M3-007, P-023 | M3 | yes |
| T-M3-009 | `feat(m3): add the monitoring watchers list screen` | S | 14 | M3-006, P-022, P-024 | M3 | yes |

### S2 · `m4` (9)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M4-007 | `feat(m4): create the approval entry when a run is finalized` | M | 9 | M4-005, M5-001 | M4 | yes |
| T-M4-004 | `feat(m4): parse Slither JSON into findings with severity mapping` | M | 10 | M4-003 | M4 | yes |
| T-M4-008 | `feat(m4): add the run approval decision command` | M | 10 | M4-007, M5-012 | M4 | yes |
| T-M4-006 | `feat(m4): evaluate the release policy as the Policy stage` | M | 11 | M4-005, M4-004 | M4 | yes |
| T-M4-009 | `feat(m4): add the governance read and the deployment-gate query` | M | 10 | M4-007 | M4 | yes |
| T-M4-010 | `feat(m4): add scan reads and the scans API` | S | 11 | M4-004 | M4 | yes |
| T-M4-012 | `feat(m4): add the approvals list API and screen` | M | 11 | M4-009, P-022, P-024 | M4 | yes |
| T-M4-013 | `feat(m4): add the approval review screen with approve and reject` | M | 12 | M4-012, M4-008, P-023 | M4 | yes |
| T-M4-011 | `feat(m4): add security scans list and scan detail screens` | M | 12 | M4-010, P-022 | M4 | yes |

### S2 · `m5` (10)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M5-010 | `feat(m5): add notifications table, publishInTx and the delivery job` | M | 6 | M5-003, M5-001, P-010 | M5 | yes |
| T-M5-013 | `feat(m5): add create-organization command and my-organizations endpoints` | M | 7 | M5-004, M5-007, M5-009 | M5 | yes |
| T-M5-011 | `feat(m5): add members directory, context factory and pusher matching` | M | 6 | M5-003, M5-004 | M5 | yes |
| T-M5-016 | `feat(m5): add organization create and projects list screens` | M | 8 | M5-013, P-021, P-022, P-024 | M5 | yes |
| T-M5-015 | `feat(m5): add sign-in and sign-up screens` | M | 7 | M5-005, M5-006, P-023, P-024 | M5 | yes |
| T-M5-008 | `feat(m5): add project lifecycle guard and job permission re-checks` | S | 7 | M5-007 | M5 | yes |
| T-M5-014 | `feat(m5): add the createProject wizard command` | M | 8 | M5-013, M5-008, M5-010, M5-011, M1-001, M4-001 | M5 | yes |
| T-M5-017 | `feat(m5): add project creation wizard screens` | M | 9 | M5-014, M5-016 | M5 | yes |
| T-M5-019 | `feat(m5): add the project audit log screen` | M | 7 | M5-009, P-022, P-024 | M5 | yes |
| T-M5-018 | `feat(m5): add notification bell and inbox screen` | M | 7 | M5-010, P-021, P-024 | M5 | yes |

## Sprint 3 — Fri 18 to Thu 24 Dec (PROPOSED)

### S3 · `platform` (10)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-P-025 | `feat(platform): add ETag and 304 support for polled endpoints` | S | 5 | P-011 | M3 | no |
| T-INT-012 | `test(platform): add e2e for archive and restore across modules` | M | 16 | M5-032, M1-039, M2-017, M3-021 | M2 | no |
| T-P-026 | `ci(platform): add multi-arch images workflow` | M | 4 | P-003, P-007 | M1 | no |
| T-P-027 | `build(infra): set up the VPS host with rootless Docker and socket proxy` | M | 2 | SP-02 | M1 | no |
| T-P-028 | `build(infra): add VPS firewall and run network rules` | M | 3 | SP-01, P-027 | M1 | no |
| T-INT-011 | `test(platform): add e2e for invitations, roles and the approver list` | M | 14 | M5-026, M5-028, M4-019 | M4 | no |
| T-P-029 | `build(infra): deploy the Compose stack to the VPS with TLS and backups` | M | 5 | P-026, P-027 | M1 | no |
| T-SP-04b | `docs(platform): record SP-04b pg-boss on Neon idle compute result` | M | 5 | SP-04a, P-010 | M5 | no |
| T-INT-013 | `test(platform): add hosted smoke test on the VPS` | S | 14 | P-029, P-028, SP-09, M5-044 | M1 | no |
| T-P-031 | `chore(platform): make e2e a required check and enforce coverage` | S | 17 | INT-010 | M1 | no |

### S3 · `m1` (16)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M1-040 | `feat(m1): add the pipeline dashboard summary` | S | 9 | M1-022 | M2 | no |
| T-SP-01 | `docs(m1): record SP-01 sandbox network policy on the VPS` | L | 1 | P-000 | M1 | no |
| T-SP-02 | `docs(m1): record SP-02 rootless Docker and socket proxy on the VPS` | L | 1 | P-000 | M1 | no |
| T-M1-031 | `feat(m1): add run cancel for queued and running runs` | M | 13 | M1-017, M1-024 | M2 | no |
| T-M1-039 | `feat(m1): add archive, project delete and org delete hooks` | M | 14 | M1-031, M5-008 | M1 | no |
| T-M1-029 | `feat(m1): add environments list and detail screens` | M | 9 | M1-027, P-022 | M2 | no |
| T-SP-09 | `docs(m1): record SP-09 malicious-repo fixture result` | L | 13 | M1-017, M4-003, SP-01, SP-02 | M1 | no |
| T-M1-034 | `feat(m1): add the pipeline settings screen with config save` | M | 7 | M1-008, P-023 | M4 | no |
| T-M1-032 | `feat(m1): add re-run with the original configuration` | S | 10 | M1-024 | M2 | no |
| T-M1-037 | `feat(m1): add artifacts list and detail screens with downloads` | M | 13 | M1-019, P-022 | M3 | no |
| T-SP-05b | `docs(m1): record SP-05b runner image on arm64 result` | M | 5 | SP-05a, M1-013 | M1 | no |
| T-M1-030 | `feat(m1): add worker crash recovery and the orphan container sweeper` | M | 13 | M1-017 | M1 | no |
| T-M1-035 | `feat(m1): add build variables with masking and run snapshot` | M | 11 | M1-018, M1-003 | M1 | no |
| T-M1-038 | `feat(m1): process installation events and the reconnect state` | M | 8 | M1-005, M1-006 | M1 | no |
| T-M1-036 | `feat(m1): add the environment variables screen` | S | 12 | M1-035, P-022 | M2 | no |
| T-M1-047 | `test(m1): add the malicious-repo fixture as a regression suite` | M | 14 | SP-09 | M1 | no |

### S3 · `m2` (5)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M2-017 | `feat(m2): add lifecycle hooks and the deployment dashboard summary` | M | 10 | M2-003 | M2 | no |
| T-M2-013 | `feat(m2): reconcile Unknown deployment attempts` | M | 13 | M2-007 | M2 | no |
| T-M2-015 | `feat(m2): add the contract page with ABI and watcher status` | M | 15 | M2-012, M3-013 | M2 | no |
| T-M2-014 | `feat(m2): detect Local Hardhat network resets` | M | 14 | M2-008, M3-001 | M2 | no |
| T-M2-016 | `feat(m2): add manual registry sync retry` | S | 14 | M2-008 | M2 | no |

### S3 · `m3` (11)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M3-014 | `feat(m3): add watcher pause, resume and disconnect` | M | 14 | M3-006 | M3 | no |
| T-M3-017 | `feat(m3): add RPC failure incidents and backoff` | M | 14 | M3-006 | M3 | no |
| T-M3-013 | `feat(m3): add watcher state reads and the display mapping` | S | 14 | M3-006 | M3 | no |
| T-M3-021 | `feat(m3): add archive, restore, supersession and reset stop handlers` | M | 15 | M3-014 | M3 | no |
| T-M3-030 | `feat(m3): add the monitoring dashboard summary` | S | 15 | M3-013 | M3 | no |
| T-M3-015 | `feat(m3): add subscription and ABI settings` | M | 14 | M3-006 | M3 | no |
| T-M3-019 | `feat(m3): add alert acknowledge, resolve and reopen` | M | 14 | M3-008 | M3 | no |
| T-M3-016 | `feat(m3): add reorg detection and event invalidation` | M | 13 | M3-005 | M3 | no |
| T-M3-010 | `feat(m3): add the contract events list` | M | 13 | M3-005, P-022, P-024 | M3 | no |
| T-M3-020 | `feat(m3): add alert lifecycle actions to the alert screens` | S | 15 | M3-019, M3-012 | M3 | no |
| T-M3-027 | `feat(m3): add the member removal hook for rule recipients` | S | 11 | M3-007 | M3 | no |

### S3 · `m4` (8)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M4-021 | `feat(m4): add the governance dashboard summary` | S | 11 | M4-009 | M4 | no |
| T-M4-016 | `feat(m4): add policy save with new versions` | M | 12 | M4-006 | M4 | no |
| T-M4-018 | `feat(m4): add the policy editor screen` | M | 13 | M4-016, P-023 | M4 | no |
| T-M4-014 | `feat(m4): track finding identity and presence across runs` | M | 11 | M4-004 | M4 | no |
| T-M4-015 | `feat(m4): add finding acknowledgement with a note` | M | 12 | M4-014, P-023 | M4 | no |
| T-M4-017 | `feat(m4): reevaluate pending runs on policy save` | M | 13 | M4-016, M4-007 | M4 | no |
| T-M4-020 | `feat(m4): add the auto-approved Local filter and decision history` | S | 12 | M4-012 | M4 | no |
| T-M4-019 | `feat(m4): add the governance settings tab` | M | 13 | M5-030, M4-016, P-023 | M4 | no |

### S3 · `m5` (17)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M5-020 | `feat(m5): add e-mail sender and send-email job` | M | 7 | M5-010 | M5 | no |
| T-M5-031 | `feat(m5): add archive and restore orchestration` | M | 8 | M5-008, M5-009, M1-001, M2-001, M3-001 | M5 | no |
| T-M5-033 | `feat(m5): add project settings general and integrations tabs` | M | 8 | M5-013, P-023 | M4 | no |
| T-M5-025 | `feat(m5): add invitation create, resend and revoke` | M | 8 | M5-020, M5-013 | M5 | no |
| T-M5-028 | `feat(m5): add member role change, removal and leave commands` | M | 7 | M5-007, M5-009, M3-001 | M5 | no |
| T-M5-032 | `feat(m5): add archive and restore dialogs and archived banner` | S | 9 | M5-031, P-023 | M5 | no |
| T-M5-026 | `feat(m5): add invitation acceptance` | M | 9 | M5-025 | M5 | no |
| T-SP-11 | `docs(m5): record SP-11 argon2id cost on the VPS result` | M | 1 | P-000 | M5 | no |
| T-M5-029 | `feat(m5): add organization people and project team screens` | M | 8 | M5-028, P-022 | M3 | no |
| T-M5-044 | `feat(m5): add hosted sign-up mode and abuse limits` | S | 7 | M5-005, SP-11 | M5 | no |
| T-M5-030 | `feat(m5): add governance settings API for self-approval and approvers` | M | 7 | M5-007, M5-009 | M5 | no |
| T-M5-034 | `feat(m5): add the project dashboard with module summaries` | M | 16 | M5-013, M1-040, M2-017, M3-030, M4-021 | M5 | no |
| T-M5-042 | `feat(m5): add session and idempotency cleanup jobs` | S | 6 | M5-012, P-010 | M5 | no |
| T-M5-027 | `feat(m5): add invitation management screens` | M | 9 | M5-025, P-022 | M5 | no |
| T-M5-022 | `feat(m5): add password reset API` | M | 8 | M5-020 | M5 | no |
| T-M5-021 | `feat(m5): add e-mail verification at sign-up` | M | 8 | M5-020, M5-005 | M5 | no |
| T-M5-023 | `feat(m5): add password reset screens` | S | 9 | M5-022, P-023 | M5 | no |

## Sprint 4 — Fri 25 to Thu 31 Dec (PROPOSED, `v0.2.0`)

### S4 · `platform` (3)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-P-030 | `docs(platform): add hosted operations runbook` | S | 6 | P-029 | M1 | no |
| T-INT-014 | `test(platform): add e2e for release report and dashboard` | M | 17 | M5-039, M5-034 | M4 | no |
| T-INT-015 | `docs(platform): add v0.2.0 release notes and the MVP demo` | S | 18 | INT-011, INT-012, INT-013, INT-014 | M1 | no |

### S4 · `m1` (7)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M1-046 | `feat(m1): handle empty repositories and install callback errors` | S | 9 | M1-012, M1-007 | M4 | no |
| T-M1-033 | `feat(m1): add the branch and commit picker for manual runs` | M | 10 | M1-024 | M4 | no |
| T-M1-042 | `feat(m1): add environment edit, test connection and balance refresh` | M | 10 | M1-029 | M2 | no |
| T-M1-043 | `feat(m1): add the recent webhook events list` | S | 9 | M1-038 | M4 | no |
| T-M1-045 | `feat(m1): add runner images for other Node majors and validation` | S | 5 | M1-013 | M1 | no |
| T-M1-044 | `feat(m1): record tool versions and test counts on runs` | S | 13 | M1-017 | M1 | no |
| T-M1-041 | `feat(m1): add Sepolia key replacement` | M | 10 | M1-027, M2-003 | M1 | no |

### S4 · `m2` (5)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M2-022 | `feat(m2): add wallet copy, faucet link and estimate refresh` | S | 13 | M2-010 | M2 | no |
| T-M2-018 | `feat(m2): add deployment history filters and status history` | M | 11 | M2-011 | M2 | no |
| T-M2-020 | `feat(m2): handle late receipts and reorgs after confirmation` | M | 14 | M2-013 | M2 | no |
| T-M2-021 | `feat(m2): add registry list sorting and post-reset actions` | S | 15 | M2-012, M2-014 | M2 | no |
| T-M2-019 | `feat(m2): add the value field for payable constructors` | S | 13 | M2-010 | M2 | no |

### S4 · `m3` (9)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M3-022 | `feat(m3): add monitoring overview metrics` | M | 14 | M3-006 | M3 | no |
| T-M3-028 | `feat(m3): add manual Add Contract and watcher removal` | M | 15 | M3-014 | M3 | no |
| T-M3-023 | `feat(m3): add monitoring overview charts and tables` | M | 15 | M3-022 | M3 | no |
| T-M3-031 | `feat(m3): add rule edit effects, delete and similar rule` | S | 15 | M3-011, M3-019 | M3 | no |
| T-M3-025 | `feat(m3): collect transactions for transaction rules` | M | 13 | M3-005 | M3 | no |
| T-M3-026 | `feat(m3): add transaction rule conditions` | M | 14 | M3-025, M3-008 | M3 | no |
| T-M3-024 | `feat(m3): add event search, event detail and CSV export` | M | 14 | M3-010 | M3 | no |
| T-M3-018 | `feat(m3): add watcher failures list and detail screens` | M | 15 | M3-017, P-022 | M3 | no |

### S4 · `m4` (3)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M4-024 | `feat(m4): add scan comparison and finding detail` | M | 13 | M4-014, M4-011 | M4 | no |
| T-M4-023 | `feat(m4): show changes since the last approved run` | M | 13 | M4-014, M4-013 | M4 | no |
| T-M4-022 | `feat(m4): add security overview metrics` | M | 12 | M4-014 | M4 | no |

### S4 · `m5` (9)

| ID | Title | Size | Wave | Depends on | Lane | Core |
|---|---|---|---|---|---|---|
| T-M5-040 | `feat(m5): add audit search filters and CSV export` | M | 8 | M5-019 | M2 | no |
| T-M5-038 | `feat(m5): add release report composition API` | M | 15 | M5-013, M2-012 | M5 | no |
| T-M5-037 | `feat(m5): add public landing pages` | M | 4 | P-020 | M4 | no |
| T-M5-035 | `feat(m5): add project delete with tombstone and key destruction` | M | 9 | M5-031 | M5 | no |
| T-M5-039 | `feat(m5): add the release report screen` | M | 16 | M5-038, P-022 | M5 | no |
| T-M5-036 | `feat(m5): add organization settings, ownership transfer and delete` | M | 9 | M5-031 | M5 | no |
| T-M5-024 | `feat(m5): add account page with profile and password change` | M | 7 | M5-006, P-023 | M5 | no |
| T-M5-043 | `feat(m5): remember the selected organization and project` | S | 9 | M5-016 | M5 | no |
| T-M5-041 | `feat(m5): add inbox mark-all-read, filters and pagination` | S | 8 | M5-018 | M5 | no |
