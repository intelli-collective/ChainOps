# M2 unresolved decisions and source ambiguities

These are remaining engineering/product details only. The run-level approval model, project-scoped deployment authorization, transaction reconciliation rule, idempotent Registry recovery and the asynchronous watcher handoff (per-environment setting, default on, C-04) are settled in the cross-module invariant register. (Updated Dec 2026 — RC-11, E-0373; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))

| ID | Decision / ambiguity | Source | Proposed resolution | Priority |
|---|---|---|---|---|
| DEC-M2-001 | Submitted versus Pending vocabulary: Submission step sets Submitted, but status list says Pending (submitted). A canonical stored state/alias policy is undefined. | §6.3 p9 | Agree canonical deployment and transaction vocabulary; preserve a separate submitted audit event and confirmed evidence. | high |
| DEC-M2-002 | RESOLVED BY PROJECT DECISION (2026-11-19): approval is Pipeline Run-level and required for every deployment target; Rejected/Blocked/Failed runs are vetoed for every target. No environment-specific or per-deployment approval. | Agreed M2 decision (2026-11-19); source §§4, 8.4, 8.5, 10.1 | Use one run-level approval status and keep Release Policy/environment eligibility separate. | resolved |
| DEC-M2-003 | Engineering implementation details remain: nonce concurrency, signed transaction persistence, replacement identity and crash-boundary recovery algorithm. Product rule is settled: an ambiguous broadcast is Unknown / Reconciliation Needed and blocks another deployment attempt until chain reconciliation; Registry retry never redeploys. | §6.6 p9; §5.7 p8; agreed 2026-11-19 | Specify and test a crash-safe submit/confirm protocol consistent with the settled no-blind-retry rule. | high |
| DEC-M2-004 | Pending to Unknown boundary: No receipt is Unknown but Submitted/Pending also awaits receipt; transition timing and retry bounds are undefined. | §6.3 p9 | Define pending/unknown observation conditions without treating missing receipt as confirmed failure. | medium |
| DEC-M2-005 | Version assignment and supersession scope: Contract name/version and newer Active/older Superseded are required; who assigns version and whether family is per project/contract/environment/network are undefined. | §6.5 p9 | Choose version source and exact family key before implementing automatic supersession. | high |
| DEC-M2-006 | Local reset detection and lifecycle precedence: Reset detection is required, but detection mechanism and how reset interacts with an already Superseded entry are unspecified. | §2 p2; §6.5 p9 | Define reset evidence and status precedence while preserving history. | medium |
| DEC-M2-007 | Gas cap, fee model and payable value: Estimate/max-cap gate is required; cap policy, fee model and whether transaction value is included in maximum funds are undefined. | §6.2 p8 | Specify funds-required calculation and cap policy; retain zero-value restriction for non-payable constructors. | high |
| DEC-M2-008 | Signing, audit and notification payloads: Named shared functions/events have required responsibilities but exact payloads, atomicity and delivery deduplication contracts are open. | §12 p22; §§10.2/10.3/10.4 pp19–20 | Agree versioned internal payload/error contracts with M1/M5 and M4 eligibility evidence. | high |
| DEC-M2-009 | When a blocked submission becomes a retained attempt: Every attempt remains, but the boundary between wizard preflight failure and deployment request/attempt is not defined. | §6.4/6.6 p9 | Define request creation/audit moment and whether backend preflight blocks create attempt history. | medium |
| DEC-M2-010 | Alias of DEC-M1-007 — RESOLVED 26 Nov 2026 (C-04), replacing the 19 Nov mandatory start: asynchronous watcher start after Registry registration when the environment's watcher setting is on (default); M3 owns status and recovery. (Updated Dec 2026 — RC-11, E-0374; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | Agreed M2/M3 decision (2026-11-19) | Specify the M2→M3 handoff payload and idempotency contract without making M2 wait for watcher activation. | resolved |
| DEC-M2-011 | Manual non-main run on approval-required target: Manual branch/commit runs are allowed but Approvals list is for main-branch runs; approval path for another branch is unspecified. | §5.3 p6; §8.4 p16; §10.1 p19 | Resolved in principle with DEC-M4-005 (F7-E, 27 Nov 2026): non-release-branch runs can't be approved or deployed. | high (Updated Dec 2026 — RC-18/RC-06, E-0207; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |

All feature specifications also identify narrower UI/API/validation unknowns. Backend/framework and final SQL design remain platform decisions (§12). The PDF’s preliminary fields must not be mistaken for a complete schema. No code was inspected and no real GitHub issues were created.


## Second-pass canonical authority

Resolve existing IDs through [Decision-Aliases.csv](../../11-Audit-and-Reviews/Decision-Aliases.csv) and [FINAL-OPEN-DECISIONS](../../FINAL-OPEN-DECISIONS.md). The consolidated register is authoritative for duplicate cross-owner decisions; original notes above preserve source history, not separate adopted resolutions.


## Added December 2026

| ID | Decision / ambiguity | Status |
|---|---|---|
| DEC-M2-012 | Ordinary rules for editing or cancelling a deployment attempt (no approval lifecycle, F7-040) | OPEN |
| DEC-M2-013 | M2 summary of the six M3 watcher states (Lagging vs Paused) | OPEN (C-43) |
