# M5 unresolved decisions

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

These are decisions needed to finish contracts, not authorization requests or new mandatory scope.

| ID | Issue | Source | Priority | Proposed resolution |
|---|---|---|---|---|
| DEC-M5-001 | Organization Owner/Admin project privileges differ between §3 prose and permission matrix; cannot treat them as automatic PMs. | §3 p.3 | High | Clarify specific inherited settings/read permissions and require explicit project roles for project work. |
| DEC-M5-002 | Project creation and repository selection (alias DEC-M1-008). | §3 p.3; §5.1 p.5; §9.4 p.17; Decision A | High | RESOLVED 2026-11-19: Owner/Admin create projects; creator added as PM |
| DEC-M1-019 | Repository binding in the project lifecycle ([GAP-M1-038](../../03-UI-UX/Figma-Correction-Register.csv)). | Decision C | High | RESOLVED 2026-11-19: A project's repository cannot change after creation; for another repository, create a new project. |
| DEC-M5-003 | Project deletion confirmation conflicts with any assumed cascade over immutable run records; deletion semantics are undefined. | §5.4 p.7; §9.4 p.17 | High | Archive decided 2 Dec 2026 (DEC-M5-013, BR-023). Deletion semantics and evidence retention still OPEN. (Updated Dec 2026 — RC-18/OD-01, E-0210; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| DEC-M5-004 | Authentication/session technology, credential hashing algorithm and security configuration are unspecified. | §9.2 p.17; §12 p.22 | High | Agree identity/session and hash controls before integration. |
| DEC-M5-005 | Password-reset email is required now while general notification email/provider is later; reset transport setup remains undefined. | §9.2 p.17; §9.7 p.18; §12 p.22 | High | Provide a reset email delivery contract separately from optional general notification email. |
| DEC-M5-006 | Invitation delivery, identity matching, lifetime and full states are not defined. | §9.5 p.17; §11 p.20 | Medium | Define invitation acceptance and expiry contract; do not infer email/channel or revoke/resend operations. |
| DEC-M5-007 | Creator project role assignment, including solo projects. | §3 p.3; §9.4 p.17; Decision A | High | RESOLVED 2026-11-19: Owner/Admin create projects; creator added as PM |
| DEC-M5-008 | Default required approval count and effect of changed settings on existing runs are not finalized. | §3 p.4; §9.4 p.17; §12 p.22 | High | Decide initial value and evaluation/version semantics with M4. |
| DEC-M5-009 | Shared audit and notification payloads, error atomicity and deduplication contracts are unspecified. | §9.7–9.8 p.18; §10.2 p.19; §12 p.22 | High | Agree payloads and failure coupling before producers integrate. |
| DEC-M5-010 | Release identity/version/report permission/export format/snapshot policy are undefined. | §6.5 p.9; §9.9 p.18 | Medium | Define report lookup and evidence projection without inventing Release Candidate lifecycle. |
| DEC-M5-011 | Audit retention, immutability, system actor attribution and detail redaction are undefined. | §9.8 p.18; §11 p.20 | High | Agree recordAudit security and retention contract. |
| DEC-M5-012 | UI hide-versus-disable behavior and loading/error/empty coverage is not specified for most platform flows. | §3 p.4; §9 pp.17–18 | Medium | Design explicit states while preserving authoritative backend checks. |


## Second-pass canonical authority

Resolve existing IDs through [Decision-Aliases.csv](../../11-Audit-and-Reviews/Decision-Aliases.csv) and [FINAL-OPEN-DECISIONS](../../FINAL-OPEN-DECISIONS.md). The consolidated register is authoritative for duplicate cross-owner decisions; original notes above preserve source history, not separate adopted resolutions.

Related pipeline decision: DEC-M1-012 — PARTLY RESOLVED: re-run uses latest saved config and records version; queued-run binding still OPEN (Decision B, 2026-11-19).

Related environment decision: DEC-M1-011 — PARTLY RESOLVED (Decision D, 2026-11-19): Local uses built-in Hardhat account #0 at `hardhat-node:8545`, with no key replacement, funding or import; Sepolia uses a ChainOps-generated wallet starting at balance 0. Wallet history semantics remain OPEN.


## Added December 2026

| ID | Decision | Status |
|---|---|---|
| DEC-M5-013 | Archive / restore project behavior (BR-023; FR-M5-090/091) | DECIDED 2 Dec 2026 |
| DEC-M5-014 | Organization ownership, deletion, leaving and member removal (BR-024; FR-M5-092/093) | DECIDED 2 Dec 2026 |
