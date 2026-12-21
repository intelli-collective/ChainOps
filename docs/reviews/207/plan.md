# Plan #207 (F-04a), CP1 revision 2 (18 Dec 2026)

Replaces the single-PR plan of 16 Dec. Status words: DECIDED, PROPOSED, OPEN, ASSUMPTION.

## 1. Provenance of the lead's concurrence
The M4 owner reported on 18 Dec that Trishan (M1 and lead) approved the technical direction on #207 with three binding conditions. **No written reply from Trishan exists on #207, #226 or PR #493 (checked 21 Dec).** Verbal answers are recorded in `handoff.md`. The conditions below are recorded as DECIDED on the M4 owner's report; the written confirmation by the lead on #207 is OPEN and is requested in the comment linked from the handoff. Nothing here is treated as approved by anyone else.

## 2. Decisions
| # | Decision | Status |
|---|---|---|
| D1 | The real `RunSandbox` adapter is **not** part of #207. It is a separate M1-owned ticket, branch and PR, authored by the M4 owner under Trishan's ownership and review. #207 depends on it for production use. No M1 change enters PR #493. | DECIDED (18 Dec, reported) |
| D2 | The platform-controlled Slither argument list is built by M1 from the existing `SlitherArgs` (`packages/contracts/src/m1/sandbox.ts`, unchanged): repository-config bypass prevention, suppression visibility, explicit Hardhat framework and other fixed arguments. M4 and repositories supply no free-form arguments. M4 validates, parses and normalizes output. A `SlitherArgs` or `runTool` contract change needs separate review before implementation. | DECIDED (18 Dec, reported) |
| D3 | M4 persists findings in the M4-private table reserved as `finding_observations` (Shared-Tables §10). `governance.findings` (T-23) is not changed. Observations, counts and the running to succeeded change commit in one transaction. | DECIDED (18 Dec, reported) |
| D4 | Replace the earlier name `scan_findings` with `finding_observations`. | follows D3 |
| D5 | The zero-contract guard (Slither exits 0 with `results: {}` when build output holds no contracts) needs the argument `--json-types detectors,console` from M1. The lead's wording lists the fixed arguments only generally. | **OPEN**: ask the lead to confirm that argument explicitly |

## 3. Schema finding for D3
Shared-Tables §10 reserves only the name and the purpose ("per-scan occurrences"); the fields are "designed during development". So there is no existing shape to violate, and no deviation to approve. `LATER-M4-002` (Deferred-Decisions/M4.md) recommended `scan_findings (scan_id, finding_id, location)`; that option is superseded because T-23 findings are reconciled by lifecycle work in #222, not by this ticket.
Uniqueness: `security_scans.run_id` is unique (one scan per run, T-22). `finding_observations` references the scan, not the run, and carries **no** unique key on run or project, so one run holds many observations. Keys: primary `id`; unique `(scan_id, ordinal)`. Two observations with equal fingerprints are legal (duplicates retained).

Planned columns (PROPOSED, reviewed by the lead in the migration PR): `id` uuid v7, `scan_id` FK, `project_id` FK (same-project guard through a composite FK on `(scan_id, project_id)`), `ordinal`, `detector`, `severity` (FindingSeverity), `confidence` (FindingConfidence), `title`, `description` (bounded), `file`, `line`, `contract`, `function_signature` (nullable), `origin` (project, dependency, mixed, unknown; informational only), `fingerprint_version`, `fingerprint` (SHA-256 hex), `evidence` jsonb (bounded, sanitized), `created_at`. CHECKs for non-blank text, positive line, sizes. Grants: app role SELECT and INSERT only; UPDATE, DELETE and TRUNCATE revoked (as migration 0029). No other module reads or writes it (R3); reads go through the M4 facade.

## 4. Persistence design (Stage A)
1. Outside any transaction: claim (`running`, one row per run, existing), execute through `RunSandbox`, read, parse (#183 protections), normalize (`47b650c`), compute counts from the normalized observations.
2. One transaction (`…InTx`, R11, BE-12): lock the scan row, verify it is still `running` for this run and project, insert all observations, compare-and-set `running` to `succeeded` with counts equal to the inserted rows by severity, commit. A lost compare-and-set rolls back everything.
3. Failure paths (`timeout`, `tool_error`, `unreadable_output`) write no observations and zero counts, as today.
4. Redelivery (ADR-026 r13): a run with a terminal scan returns the stored result and writes nothing; a `running` claim is never reclaimed. The existing claim insert (`ON CONFLICT (run_id) DO NOTHING`) is the concurrency guard; duplicate observations cannot occur because the second writer never passes the compare-and-set.
5. No Docker, scanner or network call inside the transaction.
6. Counts in the C-009 result and in T-22 must equal the persisted observations; a database CHECK cannot span tables, so a deferred constraint trigger or a test plus the single writer enforces it (decide in the migration PR).

## 5. API and UI (Stage A)
- `GET /projects/:projectId/runs/:runId/scan` exists (`f522cf5`); add `GET .../scan/findings` (cursor-paged observations, project check inside the service, archived projects readable). Regenerate OpenAPI and api-client.
- Findings tab on run detail, Figma page `6290:39578`, frame `6290:41116`: states not started, running, succeeded with findings, zero findings, failed, unavailable, API failure; all five severities; untrusted text rendered as text.
- `/security/scans` moves to #220 (proposed in the 16 Dec request; the lead's reply did not mention it, so it stays OPEN).

## 6. M1 delivery (Stage B, separate PR)
Own ticket (see `m1-sandbox-ticket-draft.md`), branch and PR; authored by the M4 owner, reviewed by Trishan. Must keep ADR-015, R3, R9 (single container-spec path, no user field), `chainops-stage`, no network, no Docker socket in the run container, `M1_SANDBOX_*` errors, closed after Cleanup, the 20 MiB limit enforced while reading, snapshot tests for container-spec fields, C-008 contract tests and real sandbox security tests. #226 is CLOSED ("absorbed into #207", 11 Dec) and holds the original T-M1-020 review history (R155-01, R183-02); recommendation: **reopen #226** and move its three acceptance lines out of #207, instead of opening a duplicate. That change is the lead's or the M4 owner's to make on GitHub; it has not been made.
Dependency: #207 (production path) depends on the M1 PR; the M1 PR does not depend on #207. #207 uses `RunSandbox` stand-ins until then, and no stand-in result counts as production evidence.

## 7. Integration (Stage C) and review (Stage D)
After both PRs exist: real-runner run of ChainVault end to end, persistence, authorization, idempotency, lifecycle and isolation checks; track #219 (policy result) and #220 separately. Update 21 Dec: the planned independent Codex security review will not be done (M4 owner); the code-owner reviews on GitHub are the review.

## 8. Evidence classes used in the handoff
- Verified by test in this repository (unit, integration, golden fixture).
- Verified by experiment on the real runner image (not a security guarantee).
- Not verified.
