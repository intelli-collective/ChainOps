# Task Order — what runs in parallel, what must wait

> **Superseded for planning (11 Dec 2026, DECIDED).** The current plan is `redesign-2026-12/ChainOps-Working-Plan.md`; the current tickets are `redesign-2026-12/ChainOps-Demo-Tickets.md`, `redesign-2026-12/ChainOps-Post-Demo-Tickets.md` and the GitHub issues. This file is kept as the record of the 4 Dec plan. Do not plan from it and do not run `create-github-issues.mjs`.

Status: PROPOSED (Agent B, Phase 4, 4 Dec 2026). Source of truth for every ticket: `tickets.json`. Human list: `Tickets.md`.

Terms used here:
- **Wave**: the earliest point a ticket can start. Wave 0 has no dependencies; a ticket in wave *n* depends only on tickets in waves below *n*. Tickets in the same wave can run in parallel.
- **Lane**: the member (M1…M5 role) who is planned to do a ticket. A lane may pick another module's ticket; that module's owner still reviews it (ADR-030 rule 5).
- **Stand-in**: an in-memory fake of another module's contract interface, kept in `apps/api/test/support/stand-ins/<provider>/` (TST-10). Consumers code against it until the real provider merges.
- **Critical path**: the chain of tickets whose delay delays the demo.

## 1. How this order was made (PROPOSED)
- Dependencies are hard only: "must be merged first". Everything else runs in parallel against stand-ins.
- A small script simulated the plan: 5 lanes, one ticket at a time per lane, S ≈ 0.2 day, M ≈ 0.4 day, L ≈ 0.8 day of work, divided by 0.85 (15 % buffer for reviews, rebases and surprises), plus an average review/merge wait of ~1 hour after each dependency (~25 min in Sprint 0, when everyone is online). The 4 working hours of ADR-030 rule 5.4 is the upper limit, not the average.
- Result: the last core ticket (T-INT-010) finishes **Thu 17 Dec (day 12.7)**. ASSUMPTION: the team works every day from 5 to 17 Dec (Sprint 0 starts on a Saturday). If weekends 12–13 Dec are off, the plan is ~2 days late: use the cut list in `Build-Order.md` §5.
- The simulated speed is ≈ 2.3 merged tickets per member per day; at the brief's ≈ 2.5 the core finishes about one day earlier (~16 Dec). The simulation is the conservative case.

## 2. Waves
Ticket IDs without the `T-` prefix. Core = needed for `v0.1.0`.

| Wave | Core tickets that can start (in parallel) | Non-core |
|---|---|---|
| 0 | P-000 | — |
| 1 | P-001, SP-04a, SP-06, SP-07 | SP-01, SP-02, SP-11 |
| 2 | P-002, P-003, P-004, P-005, P-017 | P-027 |
| 3 | P-006, P-007, P-008, P-009, P-013, P-016, P-020, SP-03, SP-05a | P-028 |
| 4 | M1-003, M1-013, M5-002, P-010, P-011, P-012, P-018, P-021, P-022, P-023, SP-08 | M5-037, P-026 |
| 5 | M1-001, M2-001, M3-001, M4-001, M5-001, M5-003, M5-004, M5-012, P-014, P-015, SP-10 | M1-045, P-025, P-029, SP-04b, SP-05b |
| 6 | M1-002, M1-004, M1-008, M1-025, M5-005, M5-006, M5-007, M5-009, M5-010, M5-011, P-024 | M5-042, P-030 |
| 7 | M1-005, M1-006, M1-009, M1-026, M5-008, M5-013, M5-015, M5-018, M5-019 | M1-034, M5-020, M5-024, M5-028, M5-030, M5-044 |
| 8 | M1-007, M1-010, M1-011, M1-012, M1-022, M1-027, M2-002, M4-002, M4-005, M5-014, M5-016 | M1-038, M5-021, M5-022, M5-025, M5-029, M5-031, M5-033, M5-040, M5-041 |
| 9 | M1-014, M1-021, M1-023, M1-024, M2-003, M3-002, M4-003, M4-007, M5-017, P-019 | M1-029, M1-040, M1-043, M1-046, M5-023, M5-026, M5-027, M5-032, M5-035, M5-036, M5-043 |
| 10 | INT-001, INT-002, M1-015, M1-018, M2-004, M2-011, M3-003, M3-007, M4-004, M4-008, M4-009 | M1-032, M1-033, M1-041, M1-042, M2-017 |
| 11 | M1-016, M2-005, M2-006, M2-009, M3-004, M3-011, M4-006, M4-010, M4-012 | M1-035, M2-018, M3-027, M4-014, M4-021 |
| 12 | M1-017, M1-019, M1-020, M2-007, M2-010, M3-005, M4-011, M4-013 | M1-036, M4-015, M4-016, M4-020, M4-022 |
| 13 | INT-003, INT-004, M1-028, M2-008, M3-006, M3-008 | M1-030, M1-031, M1-037, M1-044, M2-013, M2-019, M2-022, M3-010, M3-016, M3-025, M4-017, M4-018, M4-019, M4-023, M4-024, SP-09 |
| 14 | INT-005, INT-006, M2-012, M3-009, M3-012 | INT-011, INT-013, M1-039, M1-047, M2-014, M2-016, M2-020, M3-013, M3-014, M3-015, M3-017, M3-019, M3-022, M3-024, M3-026 |
| 15 | INT-007, INT-008, INT-009 | M2-015, M2-021, M3-018, M3-020, M3-021, M3-023, M3-028, M3-029, M3-030, M3-031, M5-038 |
| 16 | INT-010 | INT-012, M5-034, M5-039 |
| 17 | — | INT-014, P-031 |
| 18 | — | INT-015 |

## 3. Critical path to the demo
The core flow chain from the brief, mapped to tickets (keep it staffed every day; review these PRs first):

| # | Ticket | Title | Lane | Planned start |
|---|---|---|---|---|
| 1 | T-M5-002 | `feat(m5): add users and sessions tables` | M5 | Sun 06 Dec |
| 2 | T-M5-004 | `feat(m5): add session guard, secure cookie and CSRF protection` | M5 | Mon 07 Dec |
| 3 | T-M5-005 | `feat(m5): add sign-up with argon2id password hashing` | M5 | Tue 08 Dec |
| 4 | T-M5-006 | `feat(m5): add sign-in, sign-out and login rate limiting` | M5 | Wed 09 Dec |
| 5 | T-M5-003 | `feat(m5): add organization, project, membership and approver tables` | M5 | Mon 07 Dec |
| 6 | T-M5-013 | `feat(m5): add create-organization command and my-organizations endpoints` | M5 | Fri 11 Dec |
| 7 | T-M5-007 | `feat(m5): implement the permission service with a default-deny matrix` | M5 | Thu 10 Dec |
| 8 | T-M5-009 | `feat(m5): add audit events table and the audit service` | M5 | Wed 09 Dec |
| 9 | T-P-010 | `feat(platform): add QueueService on pg-boss with in-transaction send` | M1 | Mon 07 Dec |
| 10 | T-M5-010 | `feat(m5): add notifications table, publishInTx and the delivery job` | M5 | Fri 11 Dec |
| 11 | T-M1-003 | `feat(m1): add encrypted GitHub App credentials and first-run setup` | M1 | Tue 08 Dec |
| 12 | T-M1-004 | `feat(m1): add GitHub App install callback and installation linking` | M5 | Thu 10 Dec |
| 13 | T-M1-005 | `feat(m1): add webhook route with raw-body HMAC and delivery dedup` | M1 | Thu 10 Dec |
| 14 | T-M1-010 | `feat(m1): create a run and enqueue it on push to the release branch` | M1 | Fri 11 Dec |
| 15 | T-M1-011 | `feat(m1): add the run executor walking skeleton with stub stages` | M1 | Wed 09 Dec |
| 16 | T-M1-014 | `feat(m1): add Docker client via socket proxy with hardened containers` | M1 | Thu 10 Dec |
| 17 | T-M1-015 | `feat(m1): add the checkout stage with an installation token` | M1 | Fri 11 Dec |
| 18 | T-M1-016 | `feat(m1): add build stage with per-stage network and install failures` | M1 | Sat 12 Dec |
| 19 | T-M1-017 | `feat(m1): add the test stage, timeouts and run limits` | M1 | Sun 13 Dec |
| 20 | T-M4-003 | `feat(m4): run Slither through the RunSandbox capability` | M4 | Thu 10 Dec |
| 21 | T-M4-004 | `feat(m4): parse Slither JSON into findings with severity mapping` | M4 | Fri 11 Dec |
| 22 | T-M4-006 | `feat(m4): evaluate the release policy as the Policy stage` | M4 | Sat 12 Dec |
| 23 | T-M4-007 | `feat(m4): create the approval entry when a run is finalized` | M4 | Fri 11 Dec |
| 24 | T-M4-008 | `feat(m4): add the run approval decision command` | M4 | Sat 12 Dec |
| 25 | T-M1-028 | `feat(m1): add the signer with pre-signing checks` | M1 | Sun 13 Dec |
| 26 | T-M2-004 | `feat(m2): add deployment preflight and attempt creation` | M2 | Thu 10 Dec |
| 27 | T-M2-006 | `feat(m2): add the submit-deployment job with nonce journal and signing` | M2 | Fri 11 Dec |
| 28 | T-M2-007 | `feat(m2): add the confirm-deployment job and deployment notifications` | M2 | Sat 12 Dec |
| 29 | T-M2-008 | `feat(m2): add registry sync with versions, supersession and handoff` | M2 | Sun 13 Dec |
| 30 | T-M3-003 | `feat(m3): add the init-watcher handler for registered deployments` | M3 | Thu 10 Dec |
| 31 | T-M3-004 | `feat(m3): add the watcher loop runtime and recovery job` | M3 | Fri 11 Dec |
| 32 | T-M3-005 | `feat(m3): index confirmed logs into events with an atomic checkpoint` | M3 | Sat 12 Dec |
| 33 | T-M3-007 | `feat(m3): add alert rule tables and the event rule API` | M3 | Sat 12 Dec |
| 34 | T-M3-008 | `feat(m3): evaluate rules on new events and raise alerts` | M3 | Sun 13 Dec |
| 35 | T-INT-008 | `test(platform): add the full core-flow e2e on Local` | M1 | Wed 16 Dec |
| 36 | T-INT-010 | `docs(platform): add the v0.1.0 demo script and tag the release` | M1 | Thu 17 Dec |

The simulated **schedule-critical chain** (longest chain of waits in the plan) is:
`P-000 → P-001 → P-002 → P-008 → M5-002 → M5-003 → M1-008 → M1-009 → M4-005 → M4-007 → M4-009 → M4-012 → M4-013 → INT-004 → INT-008 → INT-010`.
It shows that the risk is at both ends: the Sprint 0 foundation (one serial chain) and the last screens + integration tests on 15–17 Dec.

## 4. Per-day plan, 5–17 Dec (core tickets)
Each cell lists the tickets a lane is planned to **start** that day. `*` = on the critical path list (§3). `·` = no new core ticket (finish, review, fix, or pick a fallback ticket from `Work-Packages-Sprint-1-2.md`). M1 = Trishan (lead), M2 = Member 2, M3 = Member 3, M4 = Kaveesha, M5 = Member 5.

**Sprint 0 and Sprint 1 (5–10 Dec)**

| Lane | Sat 05 | Sun 06 | Mon 07 | Tue 08 | Wed 09 | Thu 10 |
|---|---|---|---|---|---|---|
| **M1** | P-000<br>P-001<br>P-002 | P-008<br>SP-03 | P-010*<br>M1-008 | M1-003*<br>M1-009 | M1-002<br>M1-011* | M1-005*<br>M1-014* |
| **M2** | SP-06<br>P-003 | P-007<br>P-016 | P-011<br>P-017<br>SP-10 | M1-025<br>M1-026 | M2-002 | M2-003<br>M1-027<br>M2-004* |
| **M3** | SP-07<br>P-005 | P-006<br>P-013 | P-012<br>P-015 | SP-08<br>P-024 | P-018<br>P-014<br>M1-001 | M3-002<br>M3-003* |
| **M4** | P-004 | P-020<br>P-021 | P-022<br>P-023 | SP-05a<br>M4-001 | M4-002<br>M1-013 | M4-005<br>M4-003* |
| **M5** | SP-04a | P-009<br>M5-002* | M5-003*<br>M5-004* | M5-001<br>M5-005* | M5-006*<br>M5-012<br>M5-009* | M1-004*<br>M5-007* |

**Sprint 2 (11–17 Dec)**

| Lane | Fri 11 | Sat 12 | Sun 13 | Mon 14 | Tue 15 | Wed 16 | Thu 17 |
|---|---|---|---|---|---|---|---|
| **M1** | M1-010*<br>M1-015* | M1-021<br>M1-016*<br>INT-001 | M1-017*<br>M1-028* | M1-020 | INT-002 | INT-008* | INT-010* |
| **M2** | M2-001<br>M2-006* | M2-009<br>M2-007* | M1-019<br>M2-008* | M2-005<br>M2-012 | INT-005<br>M2-011 | M2-010<br>INT-009<br>INT-007 | · |
| **M3** | M3-004* | M3-005*<br>M3-007* | M3-006<br>M3-008*<br>M1-022 | M1-024<br>M3-001 | INT-006<br>M1-023<br>M3-012 | M1-018<br>M3-011 | M3-009 |
| **M4** | M4-007*<br>M4-004* | M4-008*<br>M4-006* | M4-009<br>M4-010<br>M4-012 | M4-013<br>M1-007 | M4-011<br>INT-003 | INT-004<br>P-019 | · |
| **M5** | M5-010*<br>M5-013* | M5-011<br>M5-016 | M5-015<br>M5-008<br>M5-014 | M1-006<br>M5-017 | M1-012<br>M5-019 | M5-018 | · |

Notes:
- Sprint 0 serial chain: `P-000 → P-001 → (P-002, P-004, P-005, P-003) → (P-006, P-007, P-008) → (P-010, P-011, P-012)`. The scaffold, contracts and DB base land on Sat–Sun; the queue service, test harness and API client land on Mon 7 Dec. This is half a day later than the brief's target (Sun 6 Dec morning) because P-008 → P-010/P-012 cannot overlap. Meanwhile the other members do spikes (SP-04a, SP-06, SP-07), the Compose stack, CI, the contracts package and the UI foundation.
- Spikes that block core code (Spikes.md 'must' list + SP-08): SP-06 → P-008; SP-04a + SP-07 → P-010; SP-03 → M1-005; SP-05a → M1-013, M4-003; SP-08 → M1-016; SP-10 → M2-006.
- SP-01, SP-02, SP-11 (VPS), SP-04b (Neon), SP-05b (arm64) and SP-09 (hostile repo) are Sprint 3, as in Spikes.md: they block hosting only. If VPS access (F-1/F-2) arrives earlier, they are the first fallback work for M1/M5.

## 5. Merge-order constraints
1. **Contracts first.** P-005 then P-006 merge before any module code that imports a facade. A later contract change needs the lead's approval and is tagged to the provider + every consumer owner (ADR-030 rule 5). Announce contract PRs in the team chat; reviewers answer within 2 h on Sprint 0/1 days.
2. **Stand-ins before consumers.** Each provider's stand-in ticket (M1-001, M2-001, M3-001, M4-001, M5-001) merges before tickets that list it in `stand_in`. A real-provider ticket removes its own `TEMP-STAND-IN` binding; T-INT-009 adds the CI guard.
3. **Migrations one at a time** (ADR-004 rule 5, ADR-030 rule 6.4, SP-06). Only one open migration PR may be "ready to merge" at a time; after another migration merges, rebase and regenerate before merging. Planned core order:
   `P-008, M5-002, M5-003, M1-008, M1-025, M1-009, M1-026, M1-002, M4-002, M2-002, M5-012, M5-009, M3-002, M4-005, M5-010, M4-007, M3-007`.
   Order is decided by foreign keys (Shared-Tables §2): M5 tenancy tables → M1 tables → M4/M2 tables → M3 tables. Use the migration merge windows (Development-Plan §9).
4. **CI before rules.** P-003 and P-013 merge, then the lead adds their checks to the `main` ruleset. `e2e` becomes required only after T-INT-010 (ADR-030 rule 7.3; T-P-031).
5. **Rebase and merge only, branch up to date** (ADR-030 rule 6). With five lanes, `main` moves often: rebase right before merging, never merge a red PR.
6. **Integration tickets merge last in their slice**: T-INT-00x waits for every ticket it lists; defects found there become `fix(mX)` tickets for the owning module, not changes inside the INT PR.

## 6. Epic flow (Mermaid)
```mermaid
flowchart LR
  SPK["Spikes SP-03…SP-10 (S0–S1)"] --> PF
  PF["Platform foundation (S0)"] --> CON["Contracts package (S0)"]
  PF --> FE["Frontend foundation (S0–S1)"]
  CON --> STD["Stand-ins m1–m5 (S1)"]
  STD --> M5A["M5 Identity and sessions"]
  M5A --> M5T["M5 Tenancy and permissions"]
  M5T --> M5N["M5 Audit and notifications"]
  STD --> M1G["M1 GitHub integration"]
  M5T --> M1G
  M1G --> M1R["M1 Run execution"]
  M1R --> M1S["M1 Run sandbox"]
  STD --> M4S["M4 Security scanning"]
  M1S --> M4S
  M4S --> M4P["M4 Release policy"]
  M4P --> M4A["M4 Run approval and gate"]
  M5T --> M1E["M1 Environments, wallets and signer"]
  M1E --> M2P["M2 Deployment preparation"]
  M4A --> M2P
  M2P --> M2E["M2 Deployment execution"]
  M2E --> M2R["M2 Contract Registry"]
  M2R --> M3W["M3 Watchers and indexing"]
  M3W --> M3A["M3 Alerts"]
  M5N --> M3A
  FE --> UI["Module screens M1–M5"]
  UI --> INT["Integration slices INT-001…010"]
  M3A --> INT
  INT --> V1(["v0.1.0 — 17 Dec"])
  V1 --> S34["Sprints 3–4: hardening, secondary screens, hosting"]
  S34 --> V2(["v0.2.0 — end of Dec (PROPOSED)"])
```
