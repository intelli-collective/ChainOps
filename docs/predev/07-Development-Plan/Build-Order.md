# Build Order — modules, epics and stand-ins

> **Superseded for planning (11 Dec 2026, DECIDED).** The current plan is `redesign-2026-12/ChainOps-Working-Plan.md`; the current tickets are `redesign-2026-12/ChainOps-Demo-Tickets.md`, `redesign-2026-12/ChainOps-Post-Demo-Tickets.md` and the GitHub issues. This file is kept as the record of the 4 Dec plan. Do not plan from it and do not run `create-github-issues.mjs`.

Status: PROPOSED (Agent B, 4 Dec 2026), following the build-order expectation of master prompt §3.6 (DECIDED): platform skeleton and M5 auth/permissions/audit first; M1 runs/queue/sandbox next; then M4, M2, M3 against published contracts; stand-ins are test doubles that follow the contracts; early spikes; a deferred backlog per module.

## 1. The order in one table
"Merge order" is the order in which **real** providers land. Work on every row starts as early as its stand-ins allow, so all five members code from Sprint 1 day 1.

| Step | What (epics) | Module | Sprint | Real provider tickets | Consumers meanwhile use |
|---|---|---|---|---|---|
| 0 | Platform foundation, contracts package, CI, Compose, DB base, queue, test harness; UI foundation | platform | S0 (→ Mon 7 Dec) | P-000…P-018, P-020…P-024 | — |
| 1 | Stand-ins for every provider facade | all | S1 (M3's in S2: its consumers are S3) | M1-001, M2-001, M3-001, M4-001, M5-001 | — |
| 2 | Identity, sessions, tenancy tables, permission service, lifecycle guard, audit, notifications | m5 | S1 | M5-002…M5-013 | M5 stand-ins (M5-001) |
| 3 | GitHub App, webhook, run queue, executor skeleton, sandbox stages, artifacts, environments, wallets, signer | m1 | S1–S2 | M1-002…M1-028 | M4/M5/M2 stand-ins |
| 4 | Slither stage, findings, policy stage, approval entry, decision, deployment gate | m4 | S1–S2 | M4-002…M4-013 | M1 RunSandbox, M5 stand-ins |
| 5 | Preflight, submit/sign/broadcast, confirm, Registry sync, handoff | m2 | S1–S2 | M2-002…M2-012 | M1 Signer/Env/RPC, M4 gate stand-ins |
| 6 | Watcher handoff, loop, indexing, alert rules and alerts | m3 | S1–S2 | M3-002…M3-012 | M1 RPC, M5 notification stand-ins |
| 7 | Integration slices and `v0.1.0` | platform | S2 | INT-001…INT-010 | real providers only |
| 8 | Remaining MVP: lifecycle (archive/delete), invitations, policy editing, reorgs, failures, dashboard, report, hosting | all | S3–S4 | non-core tickets | real providers; S3 stand-ins for lifecycle hooks |

## 2. Why this order
- **Shared base first.** Every module needs the same scaffold, DB client, queue, error mapping and contract names. Building them once (Sprint 0) avoids five different versions.
- **Contracts and stand-ins remove waiting.** With `packages/contracts` published and a stand-in per provider, a consumer never waits for a provider to finish; it waits only for the stand-in (half a day).
- **M5 before the rest of the real chain**: every write checks permissions (C-001), lifecycle (C-002) and records audit (C-004) in the same transaction; notifications (C-005) close the flow. These are the most-consumed contracts.
- **M1 next**: runs are the input of M4 (scan, policy, approval) and of M2 (artifacts, environments, signer). The sandbox is the highest-risk code (R-01/R-03) and needs the most calendar time.
- **M4, M2, M3 against published contracts**: each consumes real M1/M5 services as they land and stand-ins before that.
- **Thin vertical slices early**: T-INT-001 (push → run → stub stages → outcome) joins M1 with M4/M5 stand-ins in Sprint 2 day 2; each later INT ticket swaps one more stand-in for the real provider.
- **Foreign keys set the migration order**: M5 tenancy → M1 → M4/M2 → M3 (Shared-Tables §2). Table-only tickets (M5-003, M1-002, M1-009, M2-002) come early so FK targets exist.

## 3. Stand-ins (test doubles that follow the contracts)
DECIDED location and rules: TST-10, TST-11 (`apps/api/test/support/stand-ins/<provider>/`, one contract suite run against real and stand-in). PROPOSED addition: each stand-in ticket also binds the stand-in as the temporary provider of the DI token, marked `TEMP-STAND-IN`, so the app boots before the real provider exists; the real-provider ticket removes its binding; T-INT-009 adds a CI guard.

| Provider | Stand-in ticket | Facades (contracts) | Replaced by | Swap verified in |
|---|---|---|---|---|
| M5 | T-M5-001 | PermissionService (C-001), ProjectLifecycleService (C-002), MembersDirectory + CallContextFactory (C-003, C-033), AuditService (C-004), NotificationService (C-005), ProjectLifecycleCommands / MembershipCommands (C-027…C-031) | M5-007, M5-008, M5-011, M5-009, M5-010, M5-014; S3: M5-028, M5-031 | INT-002, INT-004, INT-006, INT-009 |
| M1 | T-M1-001 | RunReadService (C-007), RunSandbox (C-008), ArtifactReadService (C-017), EnvironmentReadService (C-018), RpcClientFactory (C-019), Signer (C-020), GitHubStatusService (C-032), ProjectSetupService (C-031), PipelineLifecycleHooks (C-027…C-029) | M1-022, M1-020, M1-019, M1-027, M1-027, M1-028, M1-006, M1-012; S3: M1-039 | INT-002, INT-003, INT-005 |
| M4 | T-M4-001 | StageService (C-009), GovernanceService (C-011), ApprovalService (C-010, C-012), DeploymentGate (C-013), PolicyService (C-014, C-015), ScanReadService (C-016) | M4-006 (+M4-003), M4-009, M4-007/M4-008, M4-009, M4-005, M4-010 | INT-003, INT-004, INT-005 |
| M2 | T-M2-001 | DeploymentAttemptPort (C-022), RegistryReadService (C-026), DeploymentLifecycleHooks (C-027, C-029) | M2-003, M2-012; S3: M2-017 | INT-005 |
| M3 | T-M3-001 | WatcherReadService (C-025), MonitoringMemberHooks (C-030) | S3: M3-013, M3-027 | INT-012 (S3) |

Consumer tickets that code against a stand-in (from `tickets.json` field `stand_in`):

| Consumer ticket | Codes against (stand-in) | Lane |
|---|---|---|
| T-M1-011 (S1) | M4 StageService stand-in (T-M4-001); stub sandbox stages until T-M1-015…017 | M1 |
| T-M1-004 (S1) | M5 PermissionService and AuditService stand-ins (T-M5-001) until T-M5-007/T-M5-009 merge | M5 |
| T-M2-004 (S1) | M4 DeploymentGate and M1 Artifact/EnvironmentRead stand-ins until T-M4-009, T-M1-019, T-M1-027 merge | M2 |
| T-M4-003 (S1) | M1 RunSandbox stand-in (T-M1-001) until T-M1-020 merges | M4 |
| T-M1-010 (S2) | M5 MembersDirectory/ProjectLifecycleService stand-ins until T-M5-011/T-M5-008 merge | M1 |
| T-M4-007 (S2) | M5 NotificationService/AuditService stand-ins until T-M5-010/T-M5-009 merge | M4 |
| T-M2-006 (S2) | M1 Signer stand-in until T-M1-028 merges | M2 |
| T-M1-021 (S2) | M4 onRunFinalizedInTx stand-in and M5 NotificationService stand-in until T-M4-007/T-M5-010 merge | M1 |
| T-M3-005 (S2) | M1 RpcClientFactory stand-in until T-M1-027 merges | M3 |
| T-M4-008 (S2) | M5 PermissionService stand-in until T-M5-007 merges | M4 |
| T-M3-008 (S2) | M5 NotificationService stand-in until T-M5-010 merges | M3 |
| T-M5-014 (S2) | M1 ProjectSetupService stand-in (T-M1-001) and M4 PolicyService stand-in (T-M4-001) until T-M1-012 / T-M4-005 merge | M5 |
| T-M1-028 (S2) | M4 DeploymentGate stand-in and M2 DeploymentAttemptPort stand-in until T-M4-009/T-M2-003 merge | M1 |
| T-M2-005 (S2) | M1 RpcClientFactory stand-in until T-M1-027 merges | M2 |
| T-M5-017 (S2) | Mocked M1 repository list response until T-M1-006 merges | M5 |
| T-M5-031 (S3) | M1/M2/M3 lifecycle hook stand-ins until T-M1-039, T-M2-017, T-M3-021 merge | M5 |
| T-M5-028 (S3) | M3 MonitoringMemberHooks stand-in until T-M3-027 merges | M5 |
| T-M5-035 (S4) | M1 lifecycle hook stand-in until T-M1-039 | M5 |

Job-based contracts (C-021 submit, C-023 `m3.init-watcher`, archive jobs) need no stand-in: the producer only sends a job whose name and payload schema are in `packages/contracts/src/jobs/`; the handler arrives with its owner's ticket.

## 4. Risks to the 17 Dec target
| # | Risk | Early sign | Mitigation |
|---|---|---|---|
| 1 | Sprint 0 chain slips (scaffold, DB, queue) | P-008 not merged Sun 6 Dec evening | Lead does only the chain; others do spikes/UI; pair on P-008/P-010 |
| 2 | Lead review load: M1 owns `m1` + `platform`, ~45 reviews in S0–S2 (Work-Packages) | PRs waiting > 4 h | Two fixed review slots a day for the lead; small PRs; contract and critical-path PRs first |
| 3 | Sandbox on laptops (Docker Desktop differences, SP-08) | SP-08 fails or differs per OS | Local Linux runner or Compose-only Docker Engine for demos; doc note (C-1) |
| 4 | Offline Hardhat/Slither runner image (SP-05a); arm64 later (SP-05b) | SP-05a fails on Tue 8 Dec | Fallback in Spikes.md; demo on amd64 laptops; arm64 fixed in S3 with hosting |
| 5 | pg-boss in-transaction send or roles fail (SP-07, SP-04a); Neon idle cost (SP-04b) | Spike fails | Dev and demo run on Compose Postgres (Neon is only an option); if SP-07 fails, stop and ask the lead before choosing another outbox design |
| 6 | Signer + submit correctness (no double send) | INT-005 flaky | Keep `retryLimit 0`; extra reviewer; cut fee UI before cutting tests |
| 7 | Sepolia availability (RPC limits, faucet) | No faucet ETH by 15 Dec | Fund the wallet early (Sat 12 Dec); Local-only demo as fallback (cut item 8) |
| 8 | Migration conflicts with 17 core migrations | `migrations-check` red | One migration PR at a time; merge windows |
| 9 | Weekend days not worked (ASSUMPTION in Task-Order §1) | Lanes idle 12–13 Dec | Apply cut items 1–4 |

## 5. Cut list — what goes first if late (ordered)
Cut means "move to Sprint 3", not "drop". Decide at the daily sync; the lead records it in the ticket.
1. T-M3-009 watchers list screen — the demo shows the watcher through the alert and Registry pages.
2. T-M1-024 manual run start — the demo uses a real push.
3. T-M2-005 fee estimate and max cost — use the signer's default gas cap (ADR-017 rule 3.8 PROPOSED default); wizard shows "estimate later".
4. T-M4-011 scan list and detail screens — the approval review screen shows the policy result and finding counts.
5. T-M3-011 alert rule form — create the demo rule with a scripted API call.
6. T-INT-008 full Playwright flow — keep INT-001…INT-006 integration tests; demo follows the script by hand.
7. T-M5-019 audit screen — show audit rows through the API; screen in S3.
8. Sepolia leg (T-INT-007) — Local-only demo on 17 Dec; Sepolia in the first days of S3. Needs the owner's OK, because the target names Sepolia.

Never cut: tests and reviews on the webhook signature, permission service, signer and submit job; required CI checks; the "one approval on the run" rule; secrets handling.
