# Work Packages — Sprints 0 to 2, per member

> **Superseded for planning (11 Dec 2026, DECIDED).** The current plan is `redesign-2026-12/ChainOps-Working-Plan.md`; the current tickets are `redesign-2026-12/ChainOps-Demo-Tickets.md`, `redesign-2026-12/ChainOps-Post-Demo-Tickets.md` and the GitHub issues. This file is kept as the record of the 4 Dec plan. Do not plan from it and do not run `create-github-issues.mjs`.

Status: PROPOSED (Agent B, 4 Dec 2026). Generated from `tickets.json` and the simulated schedule in `Task-Order.md`; dates are planned **start** days. Ticket order = planned order. If the order and a dependency disagree, the dependency wins.

Rules for every member (DECIDED, ADR-030): one ticket = one branch from the latest `main` = one PR; Conventional Commits with `Refs #n`; no AI co-author trailers; the module owner (or the backup when the owner is the author) approves; rebase and merge.

Review rule (**amended 2026-12-04**: anyone reviews, lead on lead paths — ADR-030 rule 5; the counts below are the old worst case for each owner) — old rule: a PR is reviewed by its module owner (`platform` → M1); if the author is that owner, by the PROPOSED backup (M1 → M3, M2 → M5, M3 → M2, M4 → M5, M5 → M4). INT tickets are also reviewed by every touched module owner (not counted).

## M1 — Trishan — team lead, owner of `m1` and `platform`

Focus: Sprint 0 serial chain (scaffold, api skeleton, DB base, queue), then the run pipeline: GitHub credentials, run tables, executor skeleton, webhook → run, sandbox stages, RunSandbox, signer; then the integration slices and the `v0.1.0` demo. Also reviews every `m1` and `platform` PR done by others.

### Tickets (S0–S2) in order

| # | Ticket | Title | Sprint | Size | Start (plan) | Core |
|---|---|---|---|---|---|---|
| 1 | T-P-000 | `chore(platform): delete old branches and set the main ruleset` | S0 | S | Sat 05 | yes |
| 2 | T-P-001 | `build(platform): scaffold pnpm workspace, config package and root files` | S0 | M | Sat 05 | yes |
| 3 | T-P-002 | `feat(platform): add NestJS api, worker and migrate entry points` | S0 | M | Sat 05 | yes |
| 4 | T-P-008 | `feat(db): add Drizzle client, Tx type and base schema migration` | S0 | M | Sun 06 | yes |
| 5 | T-SP-03 | `docs(m1): record SP-03 raw-body webhook verification result` | S0 | M | Sun 06 | yes |
| 6 | T-P-010 | `feat(platform): add QueueService on pg-boss with in-transaction send` | S1 | M | Mon 07 | yes |
| 7 | T-M1-008 | `feat(m1): add versioned pipeline configs with a default config` | S1 | M | Mon 07 | yes |
| 8 | T-M1-003 | `feat(m1): add encrypted GitHub App credentials and first-run setup` | S1 | M | Tue 08 | yes |
| 9 | T-M1-009 | `feat(m1): add run, stage and artifact tables with the status model` | S1 | M | Tue 08 | yes |
| 10 | T-M1-002 | `feat(m1): add GitHub installation, repository and delivery tables` | S1 | M | Wed 09 | yes |
| 11 | T-M1-011 | `feat(m1): add the run executor walking skeleton with stub stages` | S1 | M | Wed 09 | yes |
| 12 | T-M1-005 | `feat(m1): add webhook route with raw-body HMAC and delivery dedup` | S1 | M | Thu 10 | yes |
| 13 | T-M1-014 | `feat(m1): add Docker client via socket proxy with hardened containers` | S1 | M | Thu 10 | yes |
| 14 | T-M1-010 | `feat(m1): create a run and enqueue it on push to the release branch` | S2 | M | Fri 11 | yes |
| 15 | T-M1-015 | `feat(m1): add the checkout stage with an installation token` | S2 | M | Fri 11 | yes |
| 16 | T-M1-021 | `feat(m1): finalize the run outcome and hand off to approval` | S2 | M | Sat 12 | yes |
| 17 | T-M1-016 | `feat(m1): add build stage with per-stage network and install failures` | S2 | M | Sat 12 | yes |
| 18 | T-INT-001 | `test(platform): add walking skeleton from push webhook to run outcome` | S2 | M | Sat 12 | yes |
| 19 | T-M1-017 | `feat(m1): add the test stage, timeouts and run limits` | S2 | M | Sun 13 | yes |
| 20 | T-M1-028 | `feat(m1): add the signer with pre-signing checks` | S2 | L | Sun 13 | yes |
| 21 | T-M1-020 | `feat(m1): add the RunSandbox capability for M4 stage calls` | S2 | M | Mon 14 | yes |
| 22 | T-INT-002 | `test(platform): add e2e for sign-up, organization and project wizard` | S2 | M | Tue 15 | yes |
| 23 | T-INT-008 | `test(platform): add the full core-flow e2e on Local` | S2 | M | Wed 16 | yes |
| 24 | T-INT-010 | `docs(platform): add the v0.1.0 demo script and tag the release` | S2 | S | Thu 17 | yes |

### Stand-ins (fakes) this lane codes against
- M4 DeploymentGate stand-in and M2 DeploymentAttemptPort stand-in until T-M4-009/T-M2-003 merge
- M4 StageService stand-in (T-M4-001); stub sandbox stages until T-M1-015…017
- M4 onRunFinalizedInTx stand-in and M5 NotificationService stand-in until T-M4-007/T-M5-010 merge
- M5 MembersDirectory/ProjectLifecycleService stand-ins until T-M5-011/T-M5-008 merge

### Reviews in S0–S2 (45 PRs)
SP-04a, SP-06, SP-07, P-003, P-004, P-005, P-020, P-006, P-007, P-009, P-021, P-013, P-016, P-011, P-022, P-012, P-017, P-023, P-015, SP-05a, SP-08, M1-025, P-024, M1-026, P-018, P-014, M1-001, M1-013, M1-004, M1-027, M1-019, M1-022, M1-006, M1-024, M1-007, INT-006, INT-005, M1-012, M1-023, INT-003, INT-004, M1-018, INT-009, P-019, INT-007

### Fallback tickets if blocked
Pick these (in order) when every planned ticket waits on a dependency or a review; check their dependencies are merged first. Otherwise help the critical path (Task-Order §3) by reviewing.
- T-SP-01 `docs(m1): record SP-01 sandbox network policy on the VPS` (S3)
- T-SP-02 `docs(m1): record SP-02 rootless Docker and socket proxy on the VPS` (S3)
- T-P-026 `ci(platform): add multi-arch images workflow` (S3)
- T-SP-05b `docs(m1): record SP-05b runner image on arm64 result` (S3)
- T-M1-030 `feat(m1): add worker crash recovery and the orphan container sweeper` (S3)

## M2 — Member 2 — owner of `m2` (Deployment & Registry)

Focus: Sprint 0 CI, Compose and the error/validation layer; then M1's environments and wallets (M2 is their main consumer), M2 tables, preflight, submit/confirm jobs, Registry sync, deploy wizard and deployment screens; integration of the Local deploy slice and the Sepolia check.

### Tickets (S0–S2) in order

| # | Ticket | Title | Sprint | Size | Start (plan) | Core |
|---|---|---|---|---|---|---|
| 1 | T-SP-06 | `docs(platform): record SP-06 Drizzle parallel migrations result` | S0 | M | Sat 05 | yes |
| 2 | T-P-003 | `ci(platform): add PR checks for lint, types, unit tests and commits` | S0 | M | Sat 05 | yes |
| 3 | T-P-007 | `build(infra): add Compose stack with hot reload and Hardhat node` | S0 | M | Sun 06 | yes |
| 4 | T-P-016 | `chore(platform): add CLAUDE.md, AGENTS.md and agent attribution settings` | S0 | S | Sun 06 | yes |
| 5 | T-P-011 | `feat(platform): add call context, error mapping and validation pipe` | S1 | M | Mon 07 | yes |
| 6 | T-P-017 | `test(platform): add ChainVault Hardhat fixture project` | S1 | S | Mon 07 | yes |
| 7 | T-SP-10 | `docs(m2): record SP-10 pg-boss per-wallet serialization result` | S1 | M | Mon 07 | yes |
| 8 | T-M1-025 | `feat(m1): add environments with Local and Sepolia and the chain-ID check` | S1 | M | Tue 08 | yes |
| 9 | T-M1-026 | `feat(m1): add deployer wallets with encrypted keys and the wallet job` | S1 | M | Tue 08 | yes |
| 10 | T-M2-002 | `feat(m2): add deployments, transactions and registry entries tables` | S1 | M | Wed 09 | yes |
| 11 | T-M2-003 | `feat(m2): add the attempt read port and deployments read API` | S1 | S | Thu 10 | yes |
| 12 | T-M1-027 | `feat(m1): add environment and wallet reads and the RPC client factory` | S1 | M | Thu 10 | yes |
| 13 | T-M2-004 | `feat(m2): add deployment preflight and attempt creation` | S1 | M | Thu 10 | yes |
| 14 | T-M2-001 | `test(m2): add stand-ins for attempt port, lifecycle hooks, registry` | S2 | S | Fri 11 | yes |
| 15 | T-M2-006 | `feat(m2): add the submit-deployment job with nonce journal and signing` | S2 | L | Fri 11 | yes |
| 16 | T-M2-009 | `feat(m2): add the deploy wizard run and environment steps` | S2 | M | Sat 12 | yes |
| 17 | T-M2-007 | `feat(m2): add the confirm-deployment job and deployment notifications` | S2 | M | Sat 12 | yes |
| 18 | T-M1-019 | `feat(m1): add artifact extraction with fingerprint, Kind and read API` | S2 | M | Sun 13 | yes |
| 19 | T-M2-008 | `feat(m2): add registry sync with versions, supersession and handoff` | S2 | M | Sun 13 | yes |
| 20 | T-M2-005 | `feat(m2): add the fee estimate and maximum cost` | S2 | M | Mon 14 | yes |
| 21 | T-M2-012 | `feat(m2): add registry reads and registry screens` | S2 | M | Mon 14 | yes |
| 22 | T-INT-005 | `test(platform): add Local deployment end to end through the signer` | S2 | M | Tue 15 | yes |
| 23 | T-M2-011 | `feat(m2): add deployments list and deployment detail screens` | S2 | M | Tue 15 | yes |
| 24 | T-M2-010 | `feat(m2): add the deploy wizard arguments, estimate and deploy steps` | S2 | M | Wed 16 | yes |
| 25 | T-INT-009 | `chore(platform): remove temporary stand-in bindings and guard in CI` | S2 | S | Wed 16 | yes |
| 26 | T-INT-007 | `test(platform): verify a Sepolia deployment with a funded wallet` | S2 | S | Wed 16 | yes |

### Stand-ins (fakes) this lane codes against
- M1 RpcClientFactory stand-in until T-M1-027 merges
- M1 Signer stand-in until T-M1-028 merges
- M4 DeploymentGate and M1 Artifact/EnvironmentRead stand-ins until T-M4-009, T-M1-019, T-M1-027 merge

### Reviews in S0–S2 (11 PRs)
M3-002, M3-003, M3-004, M3-005, M3-007, M3-006, M3-008, M3-001, M3-012, M3-011, M3-009

### Fallback tickets if blocked
Pick these (in order) when every planned ticket waits on a dependency or a review; check their dependencies are merged first. Otherwise help the critical path (Task-Order §3) by reviewing.
- T-M1-040 `feat(m1): add the pipeline dashboard summary` (S3)
- T-M2-017 `feat(m2): add lifecycle hooks and the deployment dashboard summary` (S3)
- T-M2-013 `feat(m2): reconcile Unknown deployment attempts` (S3)
- T-M1-031 `feat(m1): add run cancel for queued and running runs` (S3)
- T-M1-029 `feat(m1): add environments list and detail screens` (S3)

## M3 — Member 3 — owner of `m3` (Monitoring & Alerts)

Focus: Sprint 0 contracts package (P-005, P-006), test harness, OpenAPI client, e2e workflow; M1's stand-ins and run read/screens; then watchers, indexing, alert rules, alerts and their screens; the monitoring integration slice.

### Tickets (S0–S2) in order

| # | Ticket | Title | Sprint | Size | Start (plan) | Core |
|---|---|---|---|---|---|---|
| 1 | T-SP-07 | `docs(platform): record SP-07 in-transaction pg-boss send result` | S0 | M | Sat 05 | yes |
| 2 | T-P-005 | `feat(contracts): add common types, error codes, job names and helpers` | S0 | M | Sat 05 | yes |
| 3 | T-P-006 | `feat(contracts): add module facade interfaces and DI tokens for m1–m5` | S0 | M | Sun 06 | yes |
| 4 | T-P-013 | `ci(platform): add CODEOWNERS, module-owner check and PR template` | S0 | M | Sun 06 | yes |
| 5 | T-P-012 | `test(platform): add Testcontainers harness, fixtures and stand-in layout` | S1 | M | Mon 07 | yes |
| 6 | T-P-015 | `feat(platform): generate OpenAPI and typed api-client with drift check` | S1 | M | Mon 07 | yes |
| 7 | T-SP-08 | `docs(m1): record SP-08 laptop Docker reachability result` | S1 | M | Tue 08 | yes |
| 8 | T-P-024 | `feat(web): add query client, api-client, polling hook and error display` | S1 | M | Tue 08 | yes |
| 9 | T-P-018 | `ci(platform): add e2e workflow with Playwright on the Compose stack` | S1 | M | Wed 09 | yes |
| 10 | T-P-014 | `ci(platform): add integration test and migrations-check jobs` | S1 | S | Wed 09 | yes |
| 11 | T-M1-001 | `test(m1): add stand-ins for run, sandbox, artifact, env and signer` | S1 | M | Wed 09 | yes |
| 12 | T-M3-002 | `feat(m3): add watchers, subscriptions and contract events tables` | S1 | M | Thu 10 | yes |
| 13 | T-M3-003 | `feat(m3): add the init-watcher handler for registered deployments` | S1 | M | Thu 10 | yes |
| 14 | T-M3-004 | `feat(m3): add the watcher loop runtime and recovery job` | S2 | M | Fri 11 | yes |
| 15 | T-M3-005 | `feat(m3): index confirmed logs into events with an atomic checkpoint` | S2 | M | Sat 12 | yes |
| 16 | T-M3-007 | `feat(m3): add alert rule tables and the event rule API` | S2 | M | Sat 12 | yes |
| 17 | T-M3-006 | `feat(m3): add watcher state transitions and health` | S2 | M | Sun 13 | yes |
| 18 | T-M3-008 | `feat(m3): evaluate rules on new events and raise alerts` | S2 | M | Sun 13 | yes |
| 19 | T-M1-022 | `feat(m1): add the run read service and runs API` | S2 | M | Sun 13 | yes |
| 20 | T-M1-024 | `feat(m1): add manual run start on the default branch` | S2 | S | Mon 14 | yes |
| 21 | T-M3-001 | `test(m3): add stand-ins for watcher reads and member hooks` | S2 | S | Mon 14 | yes |
| 22 | T-INT-006 | `test(platform): add registry to watcher, alert and notification on Local` | S2 | M | Tue 15 | yes |
| 23 | T-M1-023 | `feat(m1): add runs list and run detail screens with live polling` | S2 | M | Tue 15 | yes |
| 24 | T-M3-012 | `feat(m3): add alerts list and alert detail screens` | S2 | M | Tue 15 | yes |
| 25 | T-M1-018 | `feat(m1): add run log capture with masking and log budget` | S2 | M | Wed 16 | yes |
| 26 | T-M3-011 | `feat(m3): add the alert rule form screen` | S2 | M | Wed 16 | yes |
| 27 | T-M3-009 | `feat(m3): add the monitoring watchers list screen` | S2 | S | Thu 17 | yes |

### Stand-ins (fakes) this lane codes against
- M1 RpcClientFactory stand-in until T-M1-027 merges
- M5 NotificationService stand-in until T-M5-010 merges

### Reviews in S0–S2 (24 PRs)
P-000, P-001, P-002, P-008, SP-03, P-010, M1-008, M1-003, M1-009, M1-002, M1-011, M1-005, M1-014, M1-010, M1-015, M1-021, M1-016, INT-001, M1-017, M1-028, M1-020, INT-002, INT-008, INT-010

### Fallback tickets if blocked
Pick these (in order) when every planned ticket waits on a dependency or a review; check their dependencies are merged first. Otherwise help the critical path (Task-Order §3) by reviewing.
- T-M3-014 `feat(m3): add watcher pause, resume and disconnect` (S3)
- T-M3-017 `feat(m3): add RPC failure incidents and backoff` (S3)
- T-M3-013 `feat(m3): add watcher state reads and the display mapping` (S3)
- T-M3-015 `feat(m3): add subscription and ABI settings` (S3)
- T-P-025 `feat(platform): add ETag and 304 support for polled endpoints` (S3)

## M4 — Kaveesha — owner of `m4` (Security & Governance), design lead

Focus: Sprint 0–1 frontend foundation (Next.js skeleton, tokens, shell, shared components) following Figma (read-only); runner image + Slither spike; then scans, policy, approval entry, decision command, gate and the approvals screens; Slither and approval integration slices.

### Tickets (S0–S2) in order

| # | Ticket | Title | Sprint | Size | Start (plan) | Core |
|---|---|---|---|---|---|---|
| 1 | T-P-004 | `feat(web): add Next.js app skeleton with route groups` | S0 | S | Sat 05 | yes |
| 2 | T-P-020 | `feat(web): add design tokens and base UI kit from Figma` | S0 | M | Sun 06 | yes |
| 3 | T-P-021 | `feat(web): add app shell with sidebar, header and project switcher` | S0 | M | Sun 06 | yes |
| 4 | T-P-022 | `feat(web): add table, status badge, pagination and state components` | S1 | M | Mon 07 | yes |
| 5 | T-P-023 | `feat(web): add form, dialog, confirm and toast components` | S1 | M | Mon 07 | yes |
| 6 | T-SP-05a | `docs(m1): record SP-05a offline Hardhat and Slither runner result` | S1 | L | Tue 08 | yes |
| 7 | T-M4-001 | `test(m4): add stand-ins for stage, governance, approval, gate and policy` | S1 | M | Tue 08 | yes |
| 8 | T-M4-002 | `feat(m4): add security scans and findings tables` | S1 | M | Wed 09 | yes |
| 9 | T-M1-013 | `build(m1): add runner image with Node 24, Hardhat and pre-warmed solc` | S1 | M | Wed 09 | yes |
| 10 | T-M4-005 | `feat(m4): add policy versions, evaluations and the default policy` | S1 | M | Thu 10 | yes |
| 11 | T-M4-003 | `feat(m4): run Slither through the RunSandbox capability` | S1 | M | Thu 10 | yes |
| 12 | T-M4-007 | `feat(m4): create the approval entry when a run is finalized` | S2 | M | Fri 11 | yes |
| 13 | T-M4-004 | `feat(m4): parse Slither JSON into findings with severity mapping` | S2 | M | Fri 11 | yes |
| 14 | T-M4-008 | `feat(m4): add the run approval decision command` | S2 | M | Sat 12 | yes |
| 15 | T-M4-006 | `feat(m4): evaluate the release policy as the Policy stage` | S2 | M | Sat 12 | yes |
| 16 | T-M4-009 | `feat(m4): add the governance read and the deployment-gate query` | S2 | M | Sun 13 | yes |
| 17 | T-M4-010 | `feat(m4): add scan reads and the scans API` | S2 | S | Sun 13 | yes |
| 18 | T-M4-012 | `feat(m4): add the approvals list API and screen` | S2 | M | Sun 13 | yes |
| 19 | T-M4-013 | `feat(m4): add the approval review screen with approve and reject` | S2 | M | Mon 14 | yes |
| 20 | T-M1-007 | `feat(m1): add org integrations page with GitHub install and status` | S2 | S | Mon 14 | yes |
| 21 | T-M4-011 | `feat(m4): add security scans list and scan detail screens` | S2 | M | Tue 15 | yes |
| 22 | T-INT-003 | `test(platform): run real Slither and policy stages on the fixture` | S2 | M | Tue 15 | yes |
| 23 | T-INT-004 | `test(platform): add e2e for run finalization to human approval` | S2 | M | Wed 16 | yes |
| 24 | T-P-019 | `chore(platform): add dev seed command with demo org, users and project` | S2 | S | Wed 16 | yes |

### Stand-ins (fakes) this lane codes against
- M1 RunSandbox stand-in (T-M1-001) until T-M1-020 merges
- M5 NotificationService/AuditService stand-ins until T-M5-010/T-M5-009 merge
- M5 PermissionService stand-in until T-M5-007 merges

### Reviews in S0–S2 (19 PRs)
M5-002, M5-003, M5-004, M5-001, M5-005, M5-006, M5-012, M5-009, M5-007, M5-010, M5-013, M5-011, M5-016, M5-015, M5-008, M5-014, M5-017, M5-019, M5-018

### Fallback tickets if blocked
Pick these (in order) when every planned ticket waits on a dependency or a review; check their dependencies are merged first. Otherwise help the critical path (Task-Order §3) by reviewing.
- T-M4-021 `feat(m4): add the governance dashboard summary` (S3)
- T-M4-016 `feat(m4): add policy save with new versions` (S3)
- T-M5-033 `feat(m5): add project settings general and integrations tabs` (S3)
- T-M4-014 `feat(m4): track finding identity and presence across runs` (S3)
- T-M1-034 `feat(m1): add the pipeline settings screen with config save` (S3)

## M5 — Member 5 — owner of `m5` (Platform & Access)

Focus: Sprint 0 config/logging/health and the pg-boss spike; then the critical start of the chain: users/sessions, tenancy tables, session guard, sign-up/sign-in, permission service, audit, notifications, create-organization and createProject; M1's GitHub install callback and repository listing; auth/org/wizard screens, inbox and audit screens.

### Tickets (S0–S2) in order

| # | Ticket | Title | Sprint | Size | Start (plan) | Core |
|---|---|---|---|---|---|---|
| 1 | T-SP-04a | `docs(platform): record SP-04a pg-boss on Compose Postgres result` | S0 | M | Sat 05 | yes |
| 2 | T-P-009 | `feat(platform): add config validation, masked logging and health checks` | S0 | M | Sun 06 | yes |
| 3 | T-M5-002 | `feat(m5): add users and sessions tables` | S0 | S | Sun 06 | yes |
| 4 | T-M5-003 | `feat(m5): add organization, project, membership and approver tables` | S1 | M | Mon 07 | yes |
| 5 | T-M5-004 | `feat(m5): add session guard, secure cookie and CSRF protection` | S1 | M | Mon 07 | yes |
| 6 | T-M5-001 | `test(m5): add stand-ins for permission, lifecycle, audit, notification` | S1 | M | Tue 08 | yes |
| 7 | T-M5-005 | `feat(m5): add sign-up with argon2id password hashing` | S1 | M | Tue 08 | yes |
| 8 | T-M5-006 | `feat(m5): add sign-in, sign-out and login rate limiting` | S1 | M | Wed 09 | yes |
| 9 | T-M5-012 | `feat(m5): add idempotency keys table and Idempotency-Key interceptor` | S1 | S | Wed 09 | yes |
| 10 | T-M5-009 | `feat(m5): add audit events table and the audit service` | S1 | M | Wed 09 | yes |
| 11 | T-M1-004 | `feat(m1): add GitHub App install callback and installation linking` | S1 | M | Thu 10 | yes |
| 12 | T-M5-007 | `feat(m5): implement the permission service with a default-deny matrix` | S1 | M | Thu 10 | yes |
| 13 | T-M5-010 | `feat(m5): add notifications table, publishInTx and the delivery job` | S2 | M | Fri 11 | yes |
| 14 | T-M5-013 | `feat(m5): add create-organization command and my-organizations endpoints` | S2 | M | Fri 11 | yes |
| 15 | T-M5-011 | `feat(m5): add members directory, context factory and pusher matching` | S2 | M | Sat 12 | yes |
| 16 | T-M5-016 | `feat(m5): add organization create and projects list screens` | S2 | M | Sat 12 | yes |
| 17 | T-M5-015 | `feat(m5): add sign-in and sign-up screens` | S2 | M | Sun 13 | yes |
| 18 | T-M5-008 | `feat(m5): add project lifecycle guard and job permission re-checks` | S2 | S | Sun 13 | yes |
| 19 | T-M5-014 | `feat(m5): add the createProject wizard command` | S2 | M | Sun 13 | yes |
| 20 | T-M1-006 | `feat(m1): add repository listing and GitHub connection status reads` | S2 | M | Mon 14 | yes |
| 21 | T-M5-017 | `feat(m5): add project creation wizard screens` | S2 | M | Mon 14 | yes |
| 22 | T-M1-012 | `feat(m1): add project setup steps and the first run for the wizard` | S2 | M | Tue 15 | yes |
| 23 | T-M5-019 | `feat(m5): add the project audit log screen` | S2 | M | Tue 15 | yes |
| 24 | T-M5-018 | `feat(m5): add notification bell and inbox screen` | S2 | M | Wed 16 | yes |

### Stand-ins (fakes) this lane codes against
- M1 ProjectSetupService stand-in (T-M1-001) and M4 PolicyService stand-in (T-M4-001) until T-M1-012 / T-M4-005 merge
- M5 PermissionService and AuditService stand-ins (T-M5-001) until T-M5-007/T-M5-009 merge
- Mocked M1 repository list response until T-M1-006 merges

### Reviews in S0–S2 (26 PRs)
SP-10, M4-001, M4-002, M2-002, M2-003, M4-005, M2-004, M4-003, M2-001, M4-007, M2-006, M4-004, M4-008, M2-009, M4-006, M2-007, M4-009, M4-010, M2-008, M4-012, M2-005, M4-013, M2-012, M4-011, M2-011, M2-010

### Fallback tickets if blocked
Pick these (in order) when every planned ticket waits on a dependency or a review; check their dependencies are merged first. Otherwise help the critical path (Task-Order §3) by reviewing.
- T-M5-020 `feat(m5): add e-mail sender and send-email job` (S3)
- T-M5-031 `feat(m5): add archive and restore orchestration` (S3)
- T-M5-028 `feat(m5): add member role change, removal and leave commands` (S3)
- T-SP-11 `docs(m5): record SP-11 argon2id cost on the VPS result` (S3)
- T-M5-030 `feat(m5): add governance settings API for self-approval and approvers` (S3)
