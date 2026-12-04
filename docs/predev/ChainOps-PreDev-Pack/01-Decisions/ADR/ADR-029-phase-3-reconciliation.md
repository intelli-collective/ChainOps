# ADR-029 — Phase 3 reconciliation: naming and small conflicts between ADRs

Status: **Accepted (owner, 2026-12-04, Gate 2).** Edits marked "in-place" have already been applied to the ADR texts so that AI agents never read the old wording. Each amended ADR carries "Amended by ADR-029" in its Status line.

## Context
Three Phase 3 writers (shared data, contracts, security) found contradictions between ADR-001…028. Each writer stated a default that its files already follow. This ADR records one answer per conflict. Sources: `03-Shared-Data/Shared-Tables.md` §11 (C-1…C-10), `04-Contracts/Contract-Catalogue.md` §5 (X-1…X-19), `05-Security/Security-Decisions.md` "Conflicts for the lead" (S-1…S-7).

## Decision

### Rule 0 — Which document wins for names and signatures
1. **Decisions** (what and why) are in the ADRs.
2. **Exact names, codes and signatures** are in four files, which win over any example in an ADR:
   - `03-Shared-Data/Shared-Enums-and-States.md` (state and enum codes);
   - `04-Contracts/contracts.d.ts` (TypeScript types and interface signatures);
   - `04-Contracts/Jobs-and-Events.md` (queue, audit and notification names);
   - `04-Contracts/Error-Codes.md` (error and reason codes).
3. If one of these four files contradicts an ADR's **decision** (not just a name), stop and ask the lead. Don't pick one yourself.

✅ ADR-017 shows `nonce: number`, `contracts.d.ts` declares the nonce type → use `contracts.d.ts`.
❌ ADR-022 says Sepolia needs a human approval, the code allows a System approval → that's a decision conflict: stop and ask.

### Resolutions
| ID | Conflict | Resolution | Applied |
|---|---|---|---|
| R-01 (C-1, X-11) | Membership rows deleted (ADR-005 r25) vs "marked removed" on org delete (ADR-024 r4.3) | Normal removal deletes the membership row (history lives in audit and actor columns). Org delete leaves rows unchanged; the org tombstone makes them unusable. No `removed_at` column | ADR-024 in-place |
| R-02 (C-2, X-2) | `local_hardhat` vs `'local-hardhat'` | `local_hardhat` everywhere (stored and JSON) | ADR-016, ADR-022 in-place |
| R-03 (C-3) | Attempt state "signed" in ADR-017 | No stored `signed` stage. "Signed, not yet broadcast" = status `pending`, stage `queued`, `raw_signed_tx` set | Shared-Enums |
| R-04 (C-4) | "M3 alternative RPC URLs" encrypted (ADR-016) | None in MVP (ADR-023 rule 8); removed from ADR-016 | ADR-016 in-place |
| R-05 (C-5) | Invalid-signature and duplicate deliveries not stored (ADR-018) vs FR-M1-027 / Figma show them | **Default:** follow ADR-018 (security). **Gate 2 question G2-01** proposes storing metadata only | — |
| R-06 (C-6, X-1) | Actor shape `kind/job` vs `type/component` | TypeScript `{ kind: 'user' \| 'system', userId?, component? }` (ADR-002); stored as `actor_type` + `actor_component` | contracts.d.ts |
| R-07 (C-7, X-19) | First run trigger "Manual" (ADR-024) vs "Automatic first" (S-REQ ENT-014) | `manual`, triggered by the creator (S-CTX §6 step 4, owner source, wins over S-REQ); first run = `run_number = 1`. Trigger codes `push` / `manual` / `rerun` | Shared-Enums |
| R-08 (C-8) | `deleted_at` tombstone vs ADR-005's ban on soft-delete columns | `deleted_at` allowed on exactly `projects` and `organizations` | ADR-005 in-place |
| R-09 (C-9) | pg-boss schema migrated by the worker (IMP-D-025) vs the migrate step only (ADR-006 r8) | ADR-006 wins | — |
| R-10 (C-10, X-9) | Error-code prefixes | HTTP `code` carries the module prefix (`M4_RUN_NOT_APPROVED`); reason values inside results are unprefixed (`POLICY_BLOCKED`). M2 shows gate denials over HTTP as `M2_PREFLIGHT_FAILED` + reasons. Error-Codes.md is authoritative | Error-Codes |
| R-11 (X-3, X-4, X-8, X-13, X-17) | Example signatures differ (bigint vs number, `can(ctx…)` vs `can(actor…)`, missing `ctx`/`InTx`, `orgId` vs `organizationId`, permission resource types) | Rule 0: `contracts.d.ts` wins | contracts.d.ts |
| R-12 (X-5) | Job re-check action | `forJob(payload, action)`. The submit handler checks system action `system.deployment.submit` **and** re-checks the requesting user with `deployment.request` before signing | Jobs-and-Events |
| R-13 (X-6) | ADR-017 points to `apps/worker/…` | The M2 submit handler folder inside `apps/api/src/modules/m2-deployment/` | ADR-017 in-place |
| R-14 (X-7) | Contracts package path | `packages/contracts/src/<mX>/` | ADR-001, Repository-Structure in-place |
| R-15 (X-10) | Webhook component name | `m1.github-webhook` | contracts.d.ts |
| R-16 (X-12, S-3) | A refused submit job blocks the wallet's strict-FIFO key | An expected refusal completes the job; only technical failures block | ADR-008, ADR-017 in-place |
| R-17 (X-14) | `getBalance` also writes | Accepted: it records the balance check and the balance-low notification state (OQ-39). Documented in C-catalogue | — |
| R-18 (X-16) | Watcher recovery cadence | Every 5 min (standard profile), aligned to the hourly wake-up on the neon profile (ADR-008) | — |
| R-19 (X-18) | Standalone audit `transaction_signed` | Kept (ADR-028 N3); added to the audit list | Jobs-and-Events |
| R-20 (S-2) | Sweeper used pg-boss cron | `QueueService.every` | ADR-015 in-place |
| R-21 (S-4) | RPC factory name | `m1.rpc.clientFor(ctx, environmentId, purpose)` | ADR-014 in-place |
| R-22 (S-1) | Laptop Build can reach host ports through `host.docker.internal` | **Default:** accepted risk on laptops (a laptop runs its owner's own code); strict blocking on the hosted VPS. **Gate 2 question G2-02** | — |
| R-23 (S-5) | Oracle DNS may use 169.254.169.254, which the metadata block would cut | Spike SP-01 decides (allow DNS port 53 to the resolver only, or use a public resolver for run containers) | — |
| R-24 (S-6) | Hosted email verification impossible until an email provider is chosen | **Default:** hosted stays invite-only; invitation acceptance trusts the inviter-entered email until OQ-18 is decided. **Gate 2 question G2-03** | — |
| R-25 (S-7) | Two secret masks (`[REDACTED]` in app logs, `***` in run logs) | Both intended; Logging-and-Health and ADR-015 say so | — |

## Consequences
- AI agents get one rule for names (Rule 0), so most future ADR-vs-contract drift stops being a question.
- Three items need the owner at Gate 2 (G2-01…03).

## Verification
Phase 5 consistency check: grep for `local-hardhat`, `apps/worker`, `packages/contracts/<`, `alternative RPC` and old actor shapes across the pack; every hit must be a quote of superseded text.

## Sources
The three conflict lists named above; ADR-001…028.
