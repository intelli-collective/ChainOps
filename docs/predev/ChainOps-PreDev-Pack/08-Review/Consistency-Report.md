# Consistency Report — Phase 5 (4 Dec 2026)

**Result: consistent.** Every automatic check passes. Two grep hits are quotes, which is intended. One ticket contradicted an ADR and was removed (§4).
How: the scripted checks below run on the pack text; `contracts.d.ts` passes `tsc --noEmit --strict` (TypeScript 6.0.3, re-run 4 Dec); `tickets.json` passes the ticket validator (schema, IDs, no cycles, waves and sprints ordered, commitlint-valid titles). The scripts are kept with the delivery, so the check can be repeated after any change.

## 1. Automatic checks

### 1. Stale names (ADR-029 Verification, ADR-030)

- ✅ `local-hardhat`: 1 hit, a quote in the resolved-conflict table (Shared-Tables C-2) — intended
- ✅ `apps/worker`: 0 live hit(s) 
- ✅ `packages/contracts/<`: 0 live hit(s) 
- ✅ `alternative RPC`: 0 live hit(s) 
- ✅ `contracts-owners-approved`: 0 live hit(s) 
- ✅ `origin/dev\b`: 0 live hit(s) 
- ✅ `PR to `dev``: 0 live hit(s) 
- ✅ `to `dev``: 0 live hit(s) 
- ✅ `is_watch_manually_added`: 0 live hit(s) 
- ✅ `watchManuallyAddedContracts`: 0 live hit(s) 
- ✅ `Default branch is `dev``: 0 live hit(s) 
- ✅ `squash merge only`: 0 live hit(s) 
- ✅ `free-form`: 1 hit, a rejected option in ADR-021 "Options considered" — intended

### 2. Enum codes: Shared-Enums ↔ contracts.d.ts

- ✅ ActorType: enums 2 / ts 2
- ✅ ApprovalFilter: enums 4 / ts 4
- ✅ ApprovalStatus: enums 3 / ts 3
- ✅ ArtifactKind: enums 2 / ts 2
- ✅ ConnectionStatus: enums 2 / ts 2
- ✅ DeploymentFailureReason: enums 4 / ts 4
- ✅ DeploymentStatus: enums 4 / ts 4
- ✅ EnvironmentConnectionStatus: enums 4 / ts 4
- ✅ InvitationStatus: enums 4 / ts 4
- ✅ Network: enums 2 / ts 2
- ✅ OrgRole: enums 3 / ts 3
- ✅ OrganizationLifecycle: enums 2 / ts 2
- ✅ PolicyDecision: enums 3 / ts 3
- ✅ ProjectLifecycle: enums 3 / ts 3
- ✅ ProjectRole: enums 2 / ts 2
- ✅ RegistryStatus: enums 3 / ts 3
- ✅ RunOutcome: enums 6 / ts 6
- ✅ RunStatus: enums 3 / ts 3
- ✅ RunTrigger: enums 3 / ts 3
- ✅ WatcherPauseReason: enums 4 / ts 4
- ✅ WatcherState: enums 6 / ts 6
- ✅ WebhookDeliveryResult: enums 10 / ts 10
- Compared 22 enums present in both files (23 in Shared-Enums, 57 string unions in contracts.d.ts).

### 3. Shared tables have exactly one owner

- ✅ 31 table sections, 31 with a single `Owner: Mx` line
- ✅ table names unique
- Owners: M1 9, M2 3, M3 1, M4 6, M5 12

### 4. Queue names: Jobs-and-Events ↔ contracts.d.ts

- ✅ 21 queues in Jobs-and-Events; not mentioned in contracts.d.ts: []

### 5. Audit actions and notification types

- ✅ 45 audit actions in Jobs-and-Events; missing in contracts.d.ts: []
- ✅ 8 notification types; missing in contracts.d.ts: []

### 6. Permission actions and error codes

- ✅ 35 permission actions; missing in contracts.d.ts: []
- ✅ 49 error/reason codes used in Permission-Catalogue; not defined in Error-Codes: []

### 7. Contract catalogue completeness

- ✅ summary 38 / entries 38; diff []


## 2. Cross-module flows traced through the contracts

| Step | Provider → consumer | Contract / queue (Rule-0 names) | Ticket(s) (core) |
|---|---|---|---|
| Push arrives | GitHub → M1, lifecycle + pusher from M5 | ADR-018; C-033; `webhook_deliveries`; queue `m1.process-github-event` | M1 webhook, M5 lifecycle guard |
| Run queued and executed | M1 | C-006 queue service; `m1.execute-run`; C-008 RunSandbox | M1 queue/run/sandbox epics |
| Scan + policy | M1 → M4 | C-009 Slither and Policy stage calls; C-007 run evidence; C-017 artifacts | M4 scan/policy epics |
| Run finalized → approval entry | M1 → M4 | C-010 `onRunFinalizedInTx`; audit `m4.run.auto_approved`; notification `run.awaiting_approval` | T-M4-007 |
| Approval decision | web → M4 | C-012 `decideRun` (one decision per run, ADR-022) | T-M4-013 |
| Deploy request + gate | M2 → M4 | C-013 `checkRunForTarget` (System approval = Local only) | T-M4-009, M2 preflight |
| Sign + broadcast | M2 submit job → M1 signer | C-021 `m2.submit-deployment` (strict FIFO per wallet); C-020 `signTransaction`; C-019 RPC factory; C-018 env/wallet reads | M1 signer, M2 submit |
| Confirm | M2 | `m2.confirm-deployment`; C-022 attempt read port | M2 confirm |
| Registry | M2 | C-026 registry reads; `m2.sync-registry` | M2 registry |
| Watcher | M2 → M3 | C-023 `m3.init-watcher` (follows environment auto-start); C-025 watcher state reads; C-024 supersession / local reset | M3 watcher epics |
| Alert → notification | M3 → M5 | C-005 `publishInTx` → `m5.deliver-notification` | M3 alerts, M5 inbox |
| Audit everywhere | all → M5 | C-004 `recordInTx` (append-only, two DB roles) | M5 audit |
| Archive / restore | M5 → M1–M4 | C-027; C-002 lifecycle guard; `m1.cancel-runs-for-archive`, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore`; refused while a deployment is Pending/Unknown | S3 lifecycle epic |
| Organization rules | M5 → M1, M2 | C-029 delete + ownership transfer; C-030 member removal / role change / approver list; C-028 project delete | S3–S4 M5 epics |

Every arrow has a provider, a typed interface and at least one ticket. No step needs a table read across modules.

## 3. Changes made in this phase
- Gate 2 follow-ups: RCR-09 setting removed from ADR-023, Shared-Tables, Shared-Enums and `contracts.d.ts`. G2-01 = B applied to ADR-018 (rules 2.4, 3.1, 3.3, 3.7), Shared-Enums #23 (now 10 codes, `duplicate_ignored` display-only), `contracts.d.ts`, Shared-Tables T-15 (`claimed_delivery_id` is not unique, so a forged request can't block a real delivery), and Security-Decisions. G2-02 warning added (Local-Setup SET-03a).
- ADR-030 (Git workflow v2) written. ADR-001, ADR-004, ADR-011, DB-31 and Local-Setup amended in place. The check `contracts-owners-approved` was renamed `module-owner-approved` everywhere.
- Writer conflicts resolved: ADR-011's pr-title scopes now point to ADR-030 rule 2.1. `CHAINOPS_WATCHERS_ENABLED` is used in ADR-023. Risk R-28 is aligned with ADR-001 rule 3 (Dependabot security updates only). Repository-Structure shows the `AGENTS.md` files. The CI diagram is fixed. Ticket IDs are unified on `tickets.json` (`T-P-000`, `T-P-001`, …) in ADR-030, the scaffold spec and the setup checklist. Size meanings and sprint dates are aligned across the plan, checklist and issue script. The `.claude/settings.json` deny list no longer blocks `.env.example`. ADR-021 rule 6.2 wording was fixed.

## 4. Lead review findings
- **Ticket removed:** T-M3-029 "alternative RPC endpoints" contradicted ADR-023 rule 8 (none in MVP). Nothing depended on it. 227 tickets remain.
- **Ticket depth:** core tickets (S0–S2) name routes, contracts, ADR rules and tests. About 80 non-core S3–S4 tickets, mostly screens, are short ("match the Figma … frame"). PROPOSED: each module owner refines their S3 tickets at the S3 planning on 17 Dec. The script re-run is safe, and edits after creation happen in GitHub.
- **AGENTS.md misreading check:** read in full. Rules are concrete and have ✅/❌ examples. The Git section matches ADR-030. Stop-and-ask covers contracts, shared data, security, unclear requirements, Rule-0 conflicts, cross-module edits and new dependencies. Sizes: root 14.1 KB + largest module 7.3 KB = 21.4 KB, under Codex's 32 KiB default.
- **Reviewer load:** the lead reviews about 45 PRs in S0–S2 (owns `m1` and `platform`). See the open item in the Readiness Checklist.
