# Development Plan — ChainOps MVP

> **Superseded for planning (11 Dec 2026, DECIDED).** The current plan is `redesign-2026-12/ChainOps-Working-Plan.md`; the current tickets are `redesign-2026-12/ChainOps-Demo-Tickets.md`, `redesign-2026-12/ChainOps-Post-Demo-Tickets.md` and the GitHub issues. This file is kept as the record of the 4 Dec plan. Do not plan from it and do not run `create-github-issues.mjs`.

Status: PROPOSED (Agent B, Phase 4, 4 Dec 2026) unless marked DECIDED. Owner decisions: coding starts Sat 5 Dec 2026; core flow end to end on localhost by 16–17 Dec (DECIDED, owner 4 Dec). Git workflow: ADR-030 (DECIDED).

Files in this folder:
- `tickets.json` — **single source of truth**: 228 tickets (one ticket = one GitHub issue = one branch = one PR, ADR-030).
- `Tickets.md` — generated table view. `Task-Order.md` — waves, critical path, per-day plan, merge rules. `Build-Order.md` — module order, stand-ins, risks, cut list. `Work-Packages-Sprint-1-2.md` — per member.
- Written in parallel by another writer: `Spikes.md`, `Deferred-Decisions/`, AI Dev Kit, Configuration-List.

## 1. Milestones
| Milestone | Date | Content | Status |
|---|---|---|---|
| Foundation | Sun 6 Dec (→ Mon 7 Dec midday) | Scaffold, contracts package, CI, Compose, DB base, queue, test harness | PROPOSED |
| Walking skeleton | Sat 12 Dec | Signed push → run through all six stages (stubs) → outcome (T-INT-001) | PROPOSED |
| **`v0.1.0`** | **Thu 17 Dec** | Core flow end to end on localhost: push → run → scan → policy → approval → deploy (Local Hardhat + Sepolia) → confirm → Registry → watcher → alert → notification → audit, with auth/org/project/permissions underneath. Tag per ADR-030 rule 7.6 | DECIDED target (owner); plan PROPOSED |
| Hosting | by Thu 24 Dec | VPS: rootless Docker, firewall, images, TLS, backups, hosted smoke test | PROPOSED |
| **`v0.2.0`** | **Thu 31 Dec** | MVP complete: all 78 features (M1 17, M2 8, M3 21, M4 12, M5 20) | PROPOSED |

## 2. Sprints
| Sprint | Dates | Goal | Demo criteria | Tickets (core) |
|---|---|---|---|---|
| S0 | Sat 5 – Sun 6 Dec | Foundation that everyone builds on | Clean clone → `pnpm dev` runs; CI green; contracts package importable; SP-03, SP-04a, SP-06, SP-07 answered | 19 (19) |
| S1 | Mon 7 – Thu 10 Dec | Every module codes against stand-ins; M5 auth/tenancy/permissions/audit real; M1 GitHub + run skeleton; M4/M2/M3 tables and first commands | Sign-up, sign-in and sessions work through the API; permission service and audit are real; the webhook route verifies and stores deliveries; a queued run walks six stub stages; approval entry and deployment preflight work against stand-ins | 43 (43) |
| S2 | Fri 11 – Thu 17 Dec | Real sandbox, Slither/policy, approval, signer + deploy, Registry, watcher, alert; screens; integration | `v0.1.0` demo script (T-INT-010) runs on a clean clone by a member who did not write it | 63 (63) |
| S3 | Fri 18 – Thu 24 Dec | Hosting on the VPS; lifecycle (archive/restore), invitations, roles, governance settings, policy editing, reorgs, failures, cancel/re-run, build variables | Hosted smoke test passes; archive/restore e2e; invitation e2e | 67 |
| S4 | Fri 25 – Thu 31 Dec | Remaining secondary screens and LATER items; dashboard, release report, public pages; polish | `v0.2.0` demo; all 78 features have a merged ticket | 35 |

ASSUMPTION: S3 and S4 dates are PROPOSED; 24–25 Dec and 31 Dec have reduced capacity, so S3–S4 are planned at ~60 % (simulated finish of S4 work: ~27 Dec).

## 3. Capacity math
- PROPOSED assumption (brief): 5 people × ~2.5 merged tickets/day incl. reviews ≈ 12 tickets/day. Plan at most ~85 %.
- S0+S1 = 6 days → 72 × 0.85 ≈ 61 planned max; plan: **62** tickets, all core (at the limit; the brief expects 60–70). S2 = 7 days → 84 × 0.85 ≈ 71 max; plan: **63** (all core). Core total: **125** (target 120–140).
- Cross-check by size (Task-Order §1): S ≈ 0.2 day, M ≈ 0.4 day, L ≈ 0.8 day, ÷ 0.85 buffer → core effort ≈ 56 member-days over 5 lanes × 13 days = 65 → 86 % load; simulated core finish Thu 17 Dec.
- Sizes: 49 S, 173 M, 6 L (no XL; L = T-SP-01, T-SP-02, T-SP-05a, T-SP-09, T-M1-028, T-M2-006).

Tickets per module label and sprint:

| Module label | S0 | S1 | S2 | S3 | S4 | Total | Core |
|---|---|---|---|---|---|---|---|
| `platform` | 17 | 11 | 11 | 10 | 3 | 52 | 38 |
| `m1` | 1 | 15 | 15 | 16 | 7 | 54 | 31 |
| `m2` | 0 | 4 | 9 | 5 | 5 | 23 | 13 |
| `m3` | 0 | 2 | 9 | 11 | 8 | 30 | 11 |
| `m4` | 0 | 4 | 9 | 8 | 3 | 24 | 13 |
| `m5` | 1 | 8 | 10 | 17 | 9 | 45 | 19 |
| **All** | **19** | **44** | **63** | **67** | **35** | **228** | **125** |

Planned load per lane (tickets per sprint; core effort):

| Lane | S0 | S1 | S2 | S3 | S4 | Core effort (days, incl. 15 % buffer) |
|---|---|---|---|---|---|---|
| M1 | 5 | 8 | 11 | 15 | 5 | 11.3 |
| M2 | 4 | 9 | 13 | 11 | 7 | 11.3 |
| M3 | 4 | 9 | 14 | 14 | 9 | 11.8 |
| M4 | 3 | 8 | 13 | 11 | 8 | 10.8 |
| M5 | 3 | 9 | 12 | 16 | 7 | 10.6 |

## 4. Epics
| Epic | Module label | Tickets | Core | S0 | S1 | S2 | S3 | S4 |
|---|---|---|---|---|---|---|---|---|
| Integration | `platform` | 16 | 11 | 0 | 0 | 11 | 3 | 2 |
| Platform foundation | `platform` | 16 | 16 | 9 | 7 | 0 | 0 | 0 |
| Frontend foundation | `platform` | 6 | 6 | 3 | 3 | 0 | 0 | 0 |
| Contracts package | `platform` | 2 | 2 | 2 | 0 | 0 | 0 | 0 |
| Platform hardening | `platform` | 2 | 0 | 0 | 0 | 0 | 2 | 0 |
| Hosting | `platform` | 5 | 0 | 0 | 0 | 0 | 4 | 1 |
| Spikes | mixed | 13 | 7 | 4 | 3 | 0 | 6 | 0 |
| M1 Run execution | `m1` | 15 | 9 | 0 | 4 | 5 | 5 | 1 |
| M1 GitHub integration | `m1` | 8 | 5 | 0 | 4 | 1 | 1 | 2 |
| M1 Pipeline screens | `m1` | 7 | 2 | 0 | 0 | 2 | 4 | 1 |
| M1 Run sandbox | `m1` | 11 | 8 | 0 | 2 | 6 | 2 | 1 |
| M1 Environments, wallets and signer | `m1` | 6 | 4 | 0 | 3 | 1 | 0 | 2 |
| M2 Deployment execution | `m2` | 8 | 5 | 0 | 2 | 3 | 2 | 1 |
| M2 Deployment preparation | `m2` | 3 | 2 | 0 | 1 | 1 | 0 | 1 |
| M2 Contract Registry | `m2` | 4 | 2 | 0 | 0 | 2 | 2 | 0 |
| M2 Deployment screens | `m2` | 7 | 3 | 0 | 0 | 3 | 1 | 3 |
| M3 Watchers and indexing | `m3` | 15 | 6 | 0 | 2 | 4 | 7 | 2 |
| M3 Alerts | `m3` | 7 | 2 | 0 | 0 | 2 | 2 | 3 |
| M3 Monitoring screens | `m3` | 9 | 3 | 0 | 0 | 3 | 2 | 4 |
| M4 Run approval and gate | `m4` | 5 | 4 | 0 | 1 | 3 | 1 | 0 |
| M4 Security scanning | `m4` | 6 | 4 | 0 | 2 | 2 | 2 | 0 |
| M4 Release policy | `m4` | 4 | 2 | 0 | 1 | 1 | 2 | 0 |
| M4 Governance screens | `m4` | 9 | 3 | 0 | 0 | 3 | 3 | 3 |
| M5 Tenancy and permissions | `m5` | 10 | 7 | 0 | 4 | 3 | 3 | 0 |
| M5 Identity and sessions | `m5` | 9 | 4 | 1 | 3 | 0 | 5 | 0 |
| M5 Audit and notifications | `m5` | 2 | 2 | 0 | 1 | 1 | 0 | 0 |
| M5 Projects and lifecycle | `m5` | 6 | 1 | 0 | 0 | 1 | 2 | 3 |
| M5 Platform screens | `m5` | 17 | 5 | 0 | 0 | 5 | 6 | 6 |

## 5. How a ticket is built (DECIDED by ADR-030 unless marked)
- The lead creates the issues from `tickets.json` with `scripts/create-github-issues.mjs` (written by the other writer; `--dry-run` first): title = ticket title; labels = module, type, size, sprint, `core`, `stand-in`; one milestone per sprint; the body holds goal, scope, out of scope, acceptance, reads, files, serves, stand-in, notes and "Blocked by" links; a hidden `ticket:T-…` marker makes re-runs safe. Tag `v0.1.0` / `v0.2.0` mark the releases (ADR-030 rule 7.6).
- Branch from the issue page off the latest `main`; Conventional Commits with `Refs #n`; draft PR after the first commit; PR title = ticket title; `Closes #n`; module owner (or backup) approves; author rebases and merges (rebase and merge only).
- Each ticket's `reads` list is what the coding agent (Claude Code or Codex) must read; the module `CLAUDE.md` / `AGENTS.md` load automatically.
- Definition of done: `06-AI-Dev-Kit/Definition-of-Done.md` (in short: acceptance bullets met; tests listed in acceptance written (TST rules: requirement ID in test name, "delivered twice", "permission denied" and "archived project" tests where they apply); CI green; no `TEMP-STAND-IN` added outside stand-in tickets — the last rule is PROPOSED here).
- IDs: ADR-030's follow-ups T-000, T-001, T-003 and the scaffold IDs in `06-AI-Dev-Kit/Repository-Scaffold-Spec.md` (PROPOSED there; this backlog is authoritative) map to: T-000 → **T-P-000**; T-001a → **T-P-001** (+ agent files **T-P-016**, CODEOWNERS/templates **T-P-013**); T-001b → **T-P-001**; T-001c → **T-P-002**; T-001d → **T-P-004**; T-001e → **T-P-007** + **T-P-008**; T-003 → **T-P-003** (+ **T-P-013** owner check, **T-P-014** integration/migration jobs, **T-P-018** e2e, **T-P-026** images). Spike IDs follow `Spikes.md` (T-SP-04a/04b, T-SP-05a/05b).

## 6. LATER decisions inside tickets
P1-Modules lists LATER items per module (`LATER-M1-001`… `LATER-M5-016`). They were not decided before coding. Rule (PROPOSED, from master prompt §3.6 "per-module deferred backlog"):
- A LATER item is decided **inside the ticket that first needs it**; that ticket lists the LATER ID in `serves` (e.g. T-M4-004 decides LATER-M4-001, Slither JSON mapping; T-M1-018 decides LATER-M1-008/012, log format and storage).
- The author proposes the decision in the PR description ("Decision: … because …"), the module owner approves it with the PR, and the author records it in the module file under `Deferred-Decisions/`.
- Stop and ask the lead if the decision changes a contract, a shared table, an error code, an audit/notification name or another module's behaviour — then it is a contract change (ADR-011 rule 9), not a LATER decision.
- LATER items with no ticket stay in `Deferred-Decisions/` for after `v0.2.0` (e.g. LATER-M4-014 multi-approver voting).

## 7. Stand-ins and integration
Every provider publishes a stand-in in Sprint 1 (T-Mx-001). Consumers code against it; the provider's real ticket replaces it; integration tickets (T-INT-001…010, owned by the lead, reviewed by every touched owner) join the modules in thin slices and end with the full core-flow Playwright test and the `v0.1.0` demo script. Details: `Build-Order.md` §3.

## 8. Risks and cut list (summary)
Top risks: Sprint 0 chain slip; lead review load (~45 reviews in S0–S2); sandbox on laptops (SP-08); offline runner image (SP-05a); signer/submit correctness; Sepolia faucet. If late, cut in this order: watchers list screen → manual run → fee estimate UI → scan screens → alert rule form (scripted) → full Playwright flow (manual script) → audit screen → Sepolia leg (owner OK needed). Never cut security tests, reviews or CI. Details: `Build-Order.md` §4–5.

## 9. Team rhythm (PROPOSED)
- **Daily sync, 15 min** (e.g. 09:30): each member says merged / next / blocked; the lead checks the critical-path list (Task-Order §3) and moves a cut-list item if a core ticket is > 1 day late.
- **Review SLA: 4 working hours** (ADR-030 rule 5.4). Order: contracts → critical path → migrations → the rest. The lead keeps two review slots a day (late morning, late afternoon).
- **Merge windows**: normal PRs merge any time once approved and green (author rebases first). **Migration PRs** and **contract PRs** merge only in two windows, ~12:00 and ~18:00, announced in the chat, one at a time.
- **Backup reviewers** (PROPOSED for `.github/module-owners.yml`): M1 → M3, M2 → M5, M3 → M2, M4 → M5, M5 → M4.
- **Weekly demo**: end of S1 (Thu 10 Dec, stand-in demo), end of S2 (Thu 17 Dec, `v0.1.0`), end of S3, end of S4.
- Spike results go to `Spike-Results/SP-xx.md` (Spikes.md; spike code is not merged) and LATER decisions to `Deferred-Decisions/Mx.md`, the same day they are made.

## 10. Open points
- OPEN: VPS access (F-1/F-2) date; it decides whether SP-01/SP-02/SP-11 can start before Sprint 3.
- OPEN: whether 12–13 Dec are working days (Task-Order §1 ASSUMPTION).
- OPEN: a Sepolia RPC endpoint and faucet ETH for the team wallet (`<SEPOLIA_RPC_URL>`), needed by Sat 12 Dec.

## Capacity by AI pool (ADR-031, added 4 Dec; M3 Achintha on Claude A, M4 Kaveesha on Codex)
Size points S=1, M=2, L=4; tickets of S0–S2 (the 17 Dec core flow + T-P-032).

| Pool | Who | S0 | S1 | S2 | S0–S2 | Per account |
|---|---|---|---|---|---|---|
| Claude A (shared) | M2, M3, M5 (M/L tickets) | 18 | 46 | 66 | 130 | **one account** |
| Free tool / by hand | M2, M3, M5 (S tickets) | 2 | 4 | 7 | 13 | — |
| Claude B | M1 | 9 | 17 | 23 | 49 | one account |
| Codex | M4 | 5 | 18 | 23 | 46 | one account |

- **People load is balanced** (the 86 % figure above still holds). **AI load is not:** Claude A carries ~2.7× the work of Claude B or Codex on one quota.
- Mitigation, in this order: (1) Claude A only for planning + hard parts of a ticket; routine code (DTOs, simple screens, tests from a plan) by hand or Antigravity free; (2) one AI review pass per PR, preferably on Antigravity; (3) announce big Claude A sessions in the team chat; (4) if Claude A hits its limit in the first week (by Thu 10 Dec), buy a second Claude account for this pool rather than waiting until 24 Dec.
- Not re-assigned: M1 and M4 are already at full people-load; overflow tickets move only when they are blocked.
