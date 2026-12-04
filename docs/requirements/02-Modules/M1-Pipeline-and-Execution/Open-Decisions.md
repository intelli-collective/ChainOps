# M1 open decisions, contradictions and readiness

No item here silently changes the finalized baseline. The specification remains authoritative over current design. Implementation can begin on confirmed invariants while unresolved contracts are decided.

## Explicit specification decisions still open

| ID | Decision / source | Consequence and safe implementation boundary |
|---|---|---|
| DEC-M1-001 | Backend language/framework; pg-boss versus jobs table — §12 p.22 | PARTLY RESOLVED 2 Dec 2026: PostgreSQL queue with pg-boss (Redis/BullMQ not used); NestJS current, not finalized (Updated Dec 2026 — RC-18/CF-03, E-0203; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| DEC-M1-002 | Run time/CPU/memory/log size/artifact retention/retry count — §12 p.22 | Enforce configurable limits and bounded lifetime, but do not invent numerical defaults |
| DEC-M1-003 | Dependency installation failure outcome — §12 p.22 | Current §5.4 baseline uses Compile failed for install/compile; separate outcome remains proposal |
| DEC-M1-004 | M4 Slither/Policy direct call versus waited job — §12 p.22 | Same run container/exact commit and M4 ownership confirmed; invocation contract open |
| DEC-M1-005 | Shared signer/audit/notification payloads — §12 p.22 | Preserve confirmed function names/owners; exact DTOs/errors/transport remain undefined |
| DEC-M1-006 | Wallet encryption/master-key location — §12 p.22 | Encrypt keys; AES-GCM is proposed, not final. §2 says per-install encryption secret in .env; operational custody/recovery details unresolved |
| DEC-M1-007 | RESOLVED 26 Nov 2026 (C-04), replacing the 19 Nov mandatory start: per-environment setting "Start a watcher for contracts deployed here" (default on), asynchronous; M3 owns recovery (Updated Dec 2026 — RC-18/RC-11, E-0204; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Exact M2→M3 handoff payload/idempotency remains an engineering detail |

## Source ambiguities and missing contracts

| ID | Ambiguity | Sources / implementation impact |
|---|---|---|
| DEC-M1-008 | Project creation and repository selection (alias of DEC-M5-002) | RESOLVED 2026-11-19: Owner/Admin create projects; creator added as PM |
| DEC-M1-009 | GitHub default branch versus literal main | PARTLY RESOLVED 30 Nov 2026: project default, trigger and release branch = `main`; repositories whose GitHub default isn't `main` remain OPEN (Updated Dec 2026 — RC-18/RC-06, E-0205; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| DEC-M1-010 | Organization Owner/Admin settings/environment/wallet/policy powers versus no automatic PM rights | §3 p.3 matrix/prose. Keep listed management abilities and project approval/execute permissions distinct; clarify scoped access before permission implementation |
| DEC-M1-011 | Generated environment wallet versus Local built-in account | PARTLY RESOLVED (Decision D, 2026-11-19): Local uses built-in Hardhat account #0 at `hardhat-node:8545`, with no key replacement, funding or import. Sepolia uses a ChainOps-generated wallet starting at balance 0. Wallet history semantics remain OPEN. |
| DEC-M1-012 | Configuration binding for queued runs and re-runs | PARTLY RESOLVED: re-run uses latest saved config and records version; queued-run binding still OPEN. Decision B (2026-11-19): the re-run is a new run on the same commit. |
| DEC-M1-013 | Artifact SHA-256 input, mock classification, file-retention policy | §§5.5/12 pp.7/22. Immutable stored artifact and Test only restriction confirmed; exact algorithms/physical retention open |
| DEC-M1-014 | Cleanup/worker-restart state reconciliation and repeated side effects | §§5.4/5.7 pp.7–8. Must guarantee bounded Running/cleanup/no duplicates without rewriting terminal outcomes |
| DEC-M1-015 | Build-variable permission/masking/snapshot behavior | §§3/5.2/5.6/11 pp.3/6/7/21. Do not infer arbitrary per-person permissions or unconfirmed reveal/import controls |
| DEC-M1-016 | Webhook callback/intake error schemas and transaction boundaries | §§5.1/5.3 pp.5–6. Signature/delivery ID/branch checks confirmed; exact auth callback and durable enqueue recovery contract open |
| DEC-M1-017 | Failure-notification qualification and account matching | §10.4 p.20: pusher/starter notified; cancellation/policy-blocked notification treatment and GitHub-to-ChainOps mapping not detailed |
| DEC-M1-018 | Key replacement with pending transaction and current signer | OPEN. §§5.6/6.6 pp.7/9. Do not assume re-signing/re-submission or dropped attempt is safe. The Nov-19 Replace key design shows “Not available while a deployment is pending”; this is a **proposal awaiting team confirmation**. |
| DEC-M1-019 | Repository immutability ([GAP-M1-038](../../03-UI-UX/Figma-Correction-Register.csv)) | RESOLVED 2026-11-19: A project's repository cannot change after creation; for another repository, create a new project. |

## Current design findings

See [UI specification](UI-Specification.md) and [Figma evidence](Figma-Evidence.md). GAP-M1-001 import-key option and GAP-M1-002 Local RPC address directly conflict with final baseline. GAP-M1-003 dropdown-looking branch field requires read-only correction. GAP-M1-004 artifact kind distinction is missing; GAP-M1-005/006 prototype run identities mismatch; GAP-M1-007/008 undefined save/rotation flows; GAP-M1-009 policy/scan controls need boundary clarification; GAP-M1-010 Cleanup missing from strip while present in summary text. Recommendations do not authorize Figma edits.

## Readiness assessment

All 17 features are **PARTIALLY DEFINED** at complete-feature granularity: intended capabilities and many acceptance invariants are explicit, while concrete integration/security/validation/state/error contracts remain. Confirmed metadata reads, default configuration presentation, artifact/run history projections and tested rejection invariants can proceed. Public signer exposure, arbitrary network support, key import, customizable roles, artifact approvals and an added Redis queue cannot proceed as current baseline features.

Before marking an individual implementation task READY, resolve only decisions it actually depends on, record its exact source/design/evidence relationship, and test authorized success plus relevant rejection/recovery paths. Figma has not verified implementation behavior, and no application source code was inspected.


## Second-pass canonical authority

Resolve existing IDs through [Decision-Aliases.csv](../../11-Audit-and-Reviews/Decision-Aliases.csv) and [FINAL-OPEN-DECISIONS](../../FINAL-OPEN-DECISIONS.md). The consolidated register is authoritative for duplicate cross-owner decisions; original notes above preserve source history, not separate adopted resolutions.

Related wizard decision: DEC-M5-007 — RESOLVED 2026-11-19: Owner/Admin create projects; creator added as PM.


## Added December 2026

| ID | Decision | Status |
| --- | --- | --- |
| DEC-M1-020 | Environment "Who can deploy" field replaced by a read-only Deployment rules summary; deploy permission = project role (PM, Developer) | DECIDED 30 Nov 2026 (Q-17) |
