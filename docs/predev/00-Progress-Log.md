# ChainOps Pre-Development Pack — Progress Log

Status legend: DECIDED (cite source) · PROPOSED (awaiting owner) · ASSUMPTION (what changes if wrong) · OPEN (linked question).

---

## Session 1 — 2 Dec 2026 — Phase 0 (Intake)

### What was read

| Source | Read | Notes |
|---|---|---|
| S-CTX `ChainOps-Merged-Context-2026-11-26.md` v1.3 | In full | Final per S-DEC2 §1 |
| S-DEC2 `ChainOps-Context-Addendum-2026-12-02.md` | In full | Overrides S-CTX where they differ |
| S-REQ ZIP (407 files, reconciled 2 Dec 2026) | Unpacked; lead read README, ASSUMPTIONS-AND-DECISIONS, Business-Rules, Permissions-and-RBAC, Confirmed-Cross-Module-Invariants, FINAL-IMPLEMENTATION-READINESS (M1–M4 rows), file index | Architecture, Data, Interfaces and each module's Requirements / Interface-Contracts / Data-Contracts / Open-Decisions / Acceptance-Criteria are read in depth by the four Phase 1 sub-agents, each for its own scope |
| S-FIG Figma file `WS4Vdr0VXtoBYKx1FatKyX` | Access confirmed (read-only page list) | Page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`) present. No edits made |

### What could not be accessed

| Item | Why | Effect |
|---|---|---|
| Oracle Cloud VPS — `uname -m` | No shell access to the VPS from this workspace | CPU architecture is OPEN (OQ at Gate 1). Plan: require multi-arch (amd64 + arm64) images and add a spike, so the answer only removes work |
| System Specification claude.ai artifact | Not readable from this account (S-CTX §17) | None: the 24-page Nov-18 PDF and extracts are in S-REQ `12-Source-Evidence/` |

### Coverage baseline (from S-REQ)

| Module | FR records | Features | AC (as written in the module file) | Coverage-Matrix test records |
|---|---|---|---|---|
| M1 | 83 (FR-M1-001…083) | 17 | 17 feature AC sections, 72 bullet criteria | 83 |
| M2 | 59 (FR-M2-001…059) | 8 | 8 feature AC rows (table form, no per-line IDs) | 59 |
| M3 | 70 (FR-M3-001…070) | 21 | 65 numbered (AC-M3.x.Fyy-nn) | 70 |
| M4 | 49 (FR-M4-001…049) | 12 | 55 numbered (AC-M4.x.Fyy-nn) | 49 |
| M5 | 93 (FR-M5-001…093) | 20 | 20 feature sections, 73 bullets (6 with IDs AC-M5.x.Fyy-An) | 93 |
| System | NFR-001…020, SYS-001…006 | — | — | 26 |
| **Total** | **354 FR + 26 NFR/SYS = 380** | **78** | — | **380** |

- Business rules: BR-001…BR-024 (24).
- Decision register: 72 canonical DEC records (M1 19, M2 12, M3 13, M4 12, M5 15, SYS 1); 36 still "OPEN: product/engineering".
- Readiness snapshot: 0 READY, 76 PARTIALLY DEFINED, 2 BLOCKED (M3.6.F03, M5.4.F03).
- Coverage.md (Phase 5) must account for all 380 requirement records and the 24 BRs.

### Next step
Phase 1: four sub-agents (platform+data, contracts, security, modules) in parallel.

---

## Session 1 (cont.) — 2 Dec 2026 — Phase 1 (Decision discovery) → Gate 1

### Done
- Four sub-agents ran in parallel. Outputs are in `01-Decisions/discovery/`: P1-Platform-and-Data (58 IMP-X, 25 IMP-D), P1-Contracts (45 IMP-C), P1-Security (46 IMP-S + draft risk list of 20), P1-Modules (42 IMP-Mx NOW, 89 LATER, state machines, requirement indexes).
- The lead merged them into **305 items**: 215 NOW (51 need the owner, 164 routine), 90 LATER. The 51 owner items, after removing duplicates, became **40 questions** (Round 1: OQ-01…27; Round 2: OQ-28…40). Every owner item maps to a question (checked by script).
- Lead resolutions (no owner needed): approval state lives only in an M4-owned table (C-021 + D-018 agree); two database roles (migrator/app) adopted for audit append-only; IMP-D owns the shared enum catalogue; reconciliation misses go to an errata list, not RCRs; run resource limits from IMP-M1-005 and IMP-S-007 merged into one table (OQ-13); ChainOps itself runs on Node 24 LTS, runner default Node 24 (OQ-14).
- RCR-01…09 raised, plus errata list (`01-Decisions/Requirement-Change-Requests.md`).
- Check: all 37 FR/BR/DEC/GAP/AC IDs cited in the Gate 1 files exist in S-REQ.

### Caveat
The sub-agents couldn't read S-CTX/S-DEC2 directly (no Projects tool in their sessions); they worked from master-prompt §1.3 and the S-REQ Reconciliation-Log. The lead checked S-DEC2 against their output: nothing in it changes an item, except that **OQ-04 reopens S-DEC2 §3a "database stays on Neon" for the hosted instance**, and this is raised openly.

### Open
- Gate 1 answers: OQ-01…40, facts F-1…F-6, RCR-01…09.
- Library facts in the discovery files carry sources (checked 2 Dec 2026). Some pg-boss behaviour (`db` adapter inside a caller transaction, queue-name validation) is ASSUMPTION until the week-1 spike.

### Next step
Wait for Gate 1 answers. Then Phase 2: write an ADR for each accepted NOW decision, then the 02-Platform convention documents.

---

## Session 2 — 3 Dec 2026 — Gate 1 answered → Phase 2 started

### Gate 1 result
- The owner answered OQ-01…40. All accepted except: OQ-03 (Drizzle **0.45.x stable only**), OQ-13 (accepted; recheck after F-2), OQ-18 (provider decided later; console/smtp default approved), OQ-20 (auto-approved runs in their own filter).
- Two conflicts were found in the answers and confirmed with the owner the same day:
  - **CONFLICT-1 (OQ-32):** the first answer asked for the F5 Deployment Request + Deployment Approval. The owner confirmed: **keep one run approval** (F7-A stands). OQ-32 = original recommendation; deployment-approval audit events dropped.
  - **CONFLICT-2 (OQ-19 note):** "Governance settings changeable by PM and listed Developers". The owner confirmed: **PM only**, as recorded 30 Nov and in S-DEC2 §2.
- RCR-01…08 accepted with their questions; RCR-09 still OPEN. F-1…F-6 not yet given.
- Answers recorded at the end of `01-Decisions/Owner-Questions-Log.md`; consolidated in `01-Decisions/Gate-1-Decisions-and-Phase-2-Brief.md` (ADR numbering 001–028 and item-to-ADR assignment).

### Phase 2 (in progress)
Four writers in parallel: P2-A (ADR-001…006 + Repository/Backend/Database conventions), P2-B (ADR-007…014 + API, Jobs, Config, Logging, Testing, Local/CI, Hosting), P2-C (security ADR-015…021), P2-D (product ADR-022…028).

## Session 2 (cont.) — 3 Dec 2026 — Phase 2 complete

### Done
- **28 ADRs** written (`01-Decisions/ADR/ADR-001…028`), all "Accepted (owner, 2026-12-03, Gate 1)", some with labelled OPEN or PROPOSED (default) parts.
- **10 platform convention documents** (`02-Platform/`), each rule with ✅/❌ examples. Configuration-List is a draft, finished in Phase 4.
- **Coverage check (script):** all 191 NOW items assigned to ADRs are accepted, each in exactly one ADR. IMP-D-001…025 (except D-018) go to Phase 3 Shared-Data; IMP-C-045 to the errata list.
- **Lead consistency fixes:** ADR-019 variable names now use the `CHAINOPS_` prefix (ADR-009 rule 1); the console email transport writes to the worker log (email is a worker job); ADR-020's cross-reference to IMP-C-038 now points to ADR-027; ADR-014's Accepts line no longer repeats IMP-S-019; `apps/worker` in the Gate 1 summaries corrected (the worker is a second entry point of `apps/api`, ADR-001/002); the migrator URL is `DATABASE_MIGRATOR_URL` (ADR-006), and `DATABASE_URL_DIRECT` stays an optional override.

### Facts verified by writers (3 Dec)
Drizzle 0.45.4 / drizzle-kit 0.31.11 stable (migrator skips migrations older than the last applied one, so "rebase and regenerate before merge" is required); viem 2.58.8 latest (v3 only pre-release); pg-boss 12.40.1 accepts `.` and `-` in queue names (source check; runtime spike still planned); GitHub expects a webhook 2XX within 10 s.

### Defaults to confirm at Gate 2 (PROPOSED (default))
ADR-022: a run blocked by reevaluation keeps Pending Approval in storage but is "closed by reevaluation"; switching the human-approval toggle doesn't change runs already waiting or already auto-approved; no auto-approval while archived. ADR-023: one worker hosts watcher loops; reconcile at start and every 5 min; auto-started watchers subscribe to all ABI events; RCR-09 setting stored but inactive. ADR-024: org delete destroys wallet keys; ChainOps tells the Owner to uninstall the GitHub App; deleted projects can't be restored. ADR-027: "Resend" invalidates the old link; invitations from removed members stay valid. ADR-028: three extra audit events (alert reopened, invitation accepted, finding unacknowledged). ADR-003: CD pages at `/deployments`, release report at `/registry/[entryId]/report`. ADR-019: hosted email verification (and so public sign-up) waits for the OQ-18 provider.

### Next
Phase 3: shared tables + ERD + enums; contract catalogue + `contracts.d.ts` + jobs/events + error codes + permission catalogue; security decision pages + risk list. Then Gate 2.

## Session 2 (cont.) — 3 Dec 2026 — Phase 3 complete → Gate 2

### Done
- Shared data (P3-DATA): 31 shared tables, ERD (renders), 50 enums, 20 state machines.
- Contracts (P3-CONTRACTS): 38 contracts, `contracts.d.ts` (tsc --strict passes, TypeScript 6.0.3), 21 queues, 45 audit actions, 8 notification types, 94 error codes + 56 reasons, 55 permission actions. The writer was stopped by a usage limit at 14:37 and resumed at 18:51 with its files intact.
- Security (P3-SECURITY): 14 decision pages, isolation checklist, 28 risks, 11 spikes.
- Lead reconciliation: **ADR-029** (25 resolutions, Rule 0 on which file wins for names). In-place fixes in ADR-001, 002, 005, 008, 014, 015, 016, 017, 022, 024 and Repository-Structure. A grep check found no stale names outside quoted history; tsc re-run passes.
- Gate 2 review written: `01-Decisions/Gate-2-Review.md` (G2-01…06).

### Next
Wait for Gate 2. Then Phase 4.

---

## Session 3 — 4 Dec 2026 — Gate 2 partly answered; hand-off to a new chat

- **F-1/F-2 answered:** VPS = aarch64 (Ampere A1), kernel 7.0, cgroup v2, 2 OCPU / ~12 GB RAM. Disk 44 GB at 94.9% → owner will expand to 200 GB before hosting. OQ-13 hosted limits confirmed. Development starts locally; localhost demo is an acceptable fallback.
- **G2-01 = B, G2-02 = A, G2-03 = A** (see Gate-2-Review answers). Email provider: the best free one, chosen before any public demo.
- Owner prefers Docker for local development too: already the design (`pnpm dev` = Compose with hot reload).
- **Still open for Gate 2:** G2-04, G2-05, G2-06, the owner contract-review method. **Still open overall:** F-3…F-6, RCR-09, OQ-18 provider.
- To save usage, the owner will continue Phase 4 in a **new chat**. Hand-off instructions: `NEXT-SESSION.md`.
- Usage note: Phases 1–3 used about 3M sub-agent tokens. For Phases 4–5: at most 2 sub-agents with narrow reading lists; Phase 5 coverage done by script.
- **4 Dec, later:** Gate 2 **approved** (G2-04…06 approved; ADR-029 Accepted). Contract review: owners review their provider/consumer contracts before Gate 3, then CODEOWNERS + CI check guard changes. F-3: deadline 14 Dec 2026 (purpose to confirm). F-5: `intelli-collective/ChainOps`, public, only `main` matters. F-6: no domain yet. RCR-09: "Also watch contracts added manually" removed from MVP. Still open: F-4, what the 14 Dec deadline covers, OQ-18 provider.

---

## Session 4 — 4 Dec 2026 — Gate 2 follow-ups, Phase 4, Phase 5 → Gate 3

### Owner answers (this session)
- Git workflow v2 → **ADR-030**: no `dev`; ticket branch from `main`; Conventional Commits on every commit (`Refs #n`); **rebase and merge**; module owner reviews every PR of their module (backup if author); no AI co-author or attribution, ever; `main` protected (PR only).
- Target: **70–80% by 16–17 Dec = core flow end to end on localhost** (`v0.1.0`, 17 Dec). Fast but proper.
- Team: all 5 code in parallel with **Claude Code + Codex** → `AGENTS.md` is canonical, `CLAUDE.md` imports it.
- Tickets: a **script the owner runs** (`create-github-issues.mjs`).

### Done
- Gate 2 follow-ups: RCR-09 removal; G2-01 = B (ADR-018 r2.4/3.1/3.3/3.7, enums, tables, `contracts.d.ts`, tsc passes); G2-02 laptop warning.
- Repo check of `main`: prototype leftovers (npm workspace, `neon.ts`, obsolete `.env.example`, old CONTRIBUTING, MIT LICENSE vs ADR-013 Apache-2.0) and ~30 old branches → cleanup in T-P-000/T-P-001.
- Phase 4 (2 writers + lead): AI kit (06), Configuration-List final, Spikes, Deferred-Decisions M1–M5, full plan S0–S4, Task-Order, Build-Order, work packages, **227 tickets (125 core)**, issue script.
- Phase 5 (lead, scripted): Consistency-Report (all checks pass; T-M3-029 removed: contradicted ADR-023 r8), Coverage (404 IDs; 78/78 features ticketed; 12 IDs OPEN pending S-REQ look-up), Readiness-Checklist.
- Usage: writers ≈ 0.73M sub-agent tokens in total (A ≈ 0.31M, B ≈ 0.42M).

### Open
Owner contract-review ticks; GitHub usernames + backup pairs; S-REQ into `docs/requirements/`; lead review load; weekends; Sepolia RPC + faucet; OQ-18; F-4; VPS disk/access.

### Next
Owner declares Gate 3 → T-P-000 (branch cleanup + ruleset + run the issue script) → Sprint 0.

## Session 4b — 4 Dec 2026 (Gate 3 approved)
- **Gate 3 approved** by the owner.
- **Review rule amended (ADR-030 r5):** one approval from any teammate; lead approval required only on lead paths via CODEOWNERS (contracts, migrations/shared tables, security code, `docs/predev`, `.github`, agent files); module owners look at their module's PRs as a habit (option B). `module-owner-approved` check, `owners.yml` and `module-owners.yml` removed. ADR-001, ADR-011, Contract-Catalogue, DB-36, Local-Setup, AI kit files and T-P-006/T-P-013 updated.
- **ADR-031 (AI tooling):** plan-mode first, one AI review pass, three shared skills, scripts instead of agents; pools Claude A (M2/M4/M5 shared), Claude B (M1), Codex (M3), Antigravity free (all). Multi-agent drafts kept in `06-AI-Dev-Kit/agent-files/optional-later/`.
- tickets.json: field `pool` added to all; T-P-016 widened; **T-P-032** added (S1, non-core) → 228 tickets. Validator 0 errors / 0 warnings; `tsc --strict` OK; consistency unchanged.
- Development-Plan: capacity by pool — Claude A carries ~2.5× one account's AI load in S0–S2; mitigations listed.
- Owner answers: weekends OK; no second admin; GitHub usernames filled by the lead in T-P-013 (only `<GITHUB_USER_LEAD>` placeholder left).

## Session 4c — 4 Dec 2026
- Owners corrected: **M3 Achintha (Claude A, shared)**, **M4 Kaveesha (Codex)**. Pools recomputed in `tickets.json` (92 tickets changed); ADR-031, Agent-Workflow §14, Development-Plan capacity table updated. Claude A now ~2.7× one account's AI load (130 points S0–S2).
- New script `07-Development-Plan/scripts/relabel-pools.mjs` syncs GitHub `pool:*` labels from `tickets.json`.
- Owner done: T-P-000 (archive tags, old branches deleted, `main` ruleset), issues created, docs merged to `main`.
- Confirmed: branch format `<issue-no>-<short-slug>`; pnpm (ADR-001).

## Session 4d — 4 Dec 2026 (skills finalized)
- Skill library finalized: the other chat's six skills merged with this kit's three into **five**: implementation (+ stop-and-ask), testing, git-pr-workflow, code-review (+ security pass; `references/security-invariants.md` with source paths), documentation-consistency (lead; runs `08-Review/scripts`). All "UNVERIFIED" rules replaced by pointers to `docs/predev/`; settled: M4 Kaveesha, branch `<issue-no>-<short-slug>` (ADR-030 r1.3, no prefixes), no AI text in PRs, lead paths, pnpm, G2-01 = B, G2-02 = A, DEC-M5-001 = option C. `known-issues` file and the reviewer role prompt dropped.
- ADR-030 r1.3 and r2.1 (breaking contract change → lead) updated; ADR-031 d3/d4, AGENTS.md §9, Agent-Workflow §8, T-P-016 updated.

## Session 4e — 4 Dec 2026 (skill set v2: phase-review workflow)
- Owner's updated skill set (phase-review handoff workflow) merged with the verified rules → **six skills**: implementation, testing, git-pr-workflow, code-review (Claude's entry point), security-deployment-review, documentation-consistency (the last two loaded by the review only when needed).
- Owner decision: implement mainly in Antigravity / Codex (M4) / Claude B (M1); **Claude Code reviews**. ADR-031 d3/d4, AGENTS.md §9, Agent-Workflow §8/§14, T-P-016 updated.
- Settled the set's open items: phase = ticket = PR, keyed by issue number; files `docs/reviews/<issue>/handoff.md` + `review.md`, committed on the ticket branch; finding IDs `R<issue>-NN`; handoff + Claude review required for M/L, lead-path and security tickets, optional for other S tickets; all UNVERIFIED rules replaced by `docs/predev/` pointers; `known-issues` dropped.

## Session 4f — 4 Dec 2026
- Review rule (owner): **module owner must approve every PR of their module** (CODEOWNERS-enforced), backups as in ADR-030 r5.1; lead `@Trishan0` on lead paths. Usernames recorded. ADR-030 r5, Scaffold spec, GitHub checklist §8, AGENTS.md, DoD, PR template, T-P-013 updated.
