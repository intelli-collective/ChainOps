# Readiness Checklist — Gate 3 (master prompt §7)

Status on 4 Dec 2026, checked by the lead. **Met** = evidence exists in the pack. **Not met** = an action is still needed (owner named).

| # | Criterion (§7) | Status | Evidence / what's left |
|---|---|---|---|
| 1 | Every NOW decision is Accepted (ADR) or OPEN with an approved safe default | **Met** | ADR-001…030 are all Accepted (Gate 1 on 3 Dec, Gate 2 and ADR-030 on 4 Dec). The OPEN parts left have approved defaults: OQ-18 email provider (console/SMTP; invite-only hosted, G2-03), F-4 gate approvers (default: the owner) |
| 2 | Every shared table: owner, key fields, idempotency keys, state names | **Met** | `03-Shared-Data/Shared-Tables.md` has 31 tables, each with exactly one `Owner:` line (Consistency §1.3). Idempotency key table and state names are in Shared-Enums (23 enums checked against `contracts.d.ts`) |
| 3 | Every cross-module interface has a contract entry + TypeScript interface, **reviewed by both owners** | **Partly met** | 38 contracts, summary = entries; `tsc --strict` passes. **Not met: owner review.** Each module owner reviews the contracts where they are provider or consumer (reviewer pairs in `Contract-Catalogue.md`, ~30 min each) and ticks below. After the first commit, CODEOWNERS + `module-owner-approved` guard every change (ADR-011 r9, ADR-030 r5) |
| 4 | Permission catalogue covers every role × action, incl. approver list, self-approval, human-approval toggle, archive, organization rules | **Met** | `04-Contracts/Permission-Catalogue.md`: 35 user + 20 system actions, all present in `contracts.d.ts`; conditions K1…; archive and org rules (C-027…C-030) |
| 5 | Every audit and notification event type is listed | **Met** | `Jobs-and-Events.md`: 45 audit actions, 8 notification types, all in `contracts.d.ts` (Consistency §1.5) |
| 6 | Security decisions for sandbox, keys, signing, webhooks, auth, authorization + risk list + spikes | **Met** | `05-Security/Security-Decisions.md` (14 pages), `Risk-List.md` (R-01…R-28), `07-Development-Plan/Spikes.md` (SP-01…11, as 13 tickets) |
| 7 | Untrusted code kept away from Docker socket, platform services, deployer keys, other runs' files, host, cloud metadata | **Met (design)**; proof by spikes | Isolation checklist in Security-Decisions; laptops weaker by owner choice (G2-02, SET-03a). Hosted proof: SP-01, SP-02, SP-09 in Sprint 3 (need the VPS) |
| 8 | Conventions + scaffold spec complete enough that five agents produce the same structure | **Met** | `02-Platform/*` (rules with ✅/❌), `06-AI-Dev-Kit/Repository-Scaffold-Spec.md`, scaffold split into tickets T-P-001…008 |
| 9 | Root and per-module agent files with "stop and ask" rules | **Met** | `06-AI-Dev-Kit/AGENTS.md` (+ `CLAUDE.md` importing it) and `modules/M1…M5/AGENTS.md`; read in full by the lead (Consistency §4) |
| 10 | Every FR/BR/AC appears in Coverage.md | **Met, with 12 OPEN IDs** | `08-Review/Coverage.md`: 404 IDs listed; 78/78 features have tickets. 12 IDs need a look-up in S-REQ (not attached in this session). Action: module owners, before those tickets start |
| 11 | Build order, sprint 1–2 work packages, stand-ins, spikes written | **Met** | `07-Development-Plan/`: Build-Order, Development-Plan (S0–S4), Task-Order (waves, critical path, day plan), Work-Packages-Sprint-1-2, Spikes, `tickets.json` (228 tickets, 125 core) + issue script |
| 12 | No library fact without source and version; no invented facts; no secrets | **Met** | Sources in each ADR; new facts of 4 Dec cited in ADR-030 (Claude Code `attribution`, commitlint 21.3.0, husky 9.1.7). Unverified items labelled ASSUMPTION (e.g. Codex adds no co-author trailer; TanStack Query / React Hook Form versions, checked in T-P-004). No secrets: placeholders only |

## Owner contract review (row 3) — tick when done
Each owner reviews every contract where they are provider **or** consumer (consumer rows: the reviewer-pair table in `Contract-Catalogue.md`).
- [ ] M1 — Trishan: provider of C-006, C-007, C-008, C-017…C-020, C-032; C-036 and C-038 (contracts package, as lead); M1 part of C-031 and C-034
- [ ] M2 — Member 2: provider of C-021, C-022, C-026; M2 part of C-024 and C-034
- [ ] M3 — Member 3: provider of C-023, C-025; M3 part of C-024 and C-034
- [ ] M4 — Kaveesha: provider of C-009…C-016; M4 part of C-034
- [ ] M5 — Member 5: provider of C-001…C-005, C-027…C-031, C-033, C-035, C-037

## Items still open (none blocks starting S0)
| Item | Needed by | Default until answered |
|---|---|---|
| GitHub usernames of the five members + backup pairs | T-P-013 (CODEOWNERS, `module-owners.yml`), Sprint 0 | Placeholders; suggested backups M1→M3, M2→M5, M3→M2, M4→M5, M5→M4 |
| Requirements package (S-REQ) copied to `docs/requirements/` | T-P-001 | Agents read the pack only; the 12 OPEN coverage IDs stay unchecked |
| Lead review load (~45 PRs in S0–S2) | Sprint 1 | PROPOSED: name a co-reviewer for `platform` (see the reply to the owner) |
| Weekends 12–13 Dec worked? | Sprint 2 plan | The plan assumes yes; otherwise use the cut list in `Build-Order.md` §5 |
| Sepolia RPC endpoint + faucet ETH | Sprint 2 (by 12 Dec) | Local Hardhat only in the demo |
| OQ-18 email provider | Before any public demo | Console (local) / SMTP (hosted), invite-only hosted |
| F-4 gate approvers | Gate 3 | The owner |
| VPS disk expanded to 200 GB + access for spikes SP-01/02/09/11 | Sprint 3 | Localhost demo |

**Gate 3 decision:** **APPROVED by the owner on 4 Dec 2026.** Same day: review rule amended (ADR-030 rule 5), AI tooling decided (ADR-031), T-P-032 added (228 tickets). Weekends are working days; no second admin (accepted risk R-29).
