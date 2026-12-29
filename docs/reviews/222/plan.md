# Plan - #222 (P-23) follow a finding across runs

Owner: Kaveesha (M4). Base: `ff53a99f`. Status words: DECIDED, PROPOSED.

## Decisions
| # | Decision | Status |
|---|---|---|
| D1 | `governance.findings.file`, `line`, `contract` become nullable: Slither reports findings with no location (pragma, solc version), and a location is never invented (R6). Migration and Shared-Tables T-23. | PROPOSED, needs the lead (@Trishan0) on the PR |
| D2 | `identity_hash` = the stored observation fingerprint (detector, file, contract, evidence; no line numbers) (ADR-027 r1.1). | DECIDED (M4 owner, 29 Dec) |
| D3 | Presence and history are computed from all succeeded `main` scans, ordered by run id (creation order), not from scan start time. Late, repeated or pre-existing scans need no special case. | DECIDED (M4 owner, 29 Dec) |
| D4 | Reconciliation runs inside the transaction that marks the scan succeeded, serialized per project by an advisory lock. | DECIDED |
| D5 | Screen scope: state badge and history on finding detail (ticket Build line). The project-wide Findings list (6290:41160) is not built here. | DECIDED (M4 owner, 29 Dec) |

## Steps
1. `domain/finding-presence.ts`: one pure rule (SM-5) from "present in scan n?" to presence and events. Unit tests first.
2. Migration, `infra/finding-tracking.repository.ts`, call from `finishSucceededScanInTx`. Integration tests.
3. `GET .../scans/:scanId/findings/:ordinal` returns `tracking`; OpenAPI and api-client.
4. Finding screen: current state on `main`, history. Component tests.
5. Docs, handoff, independent review.

## Tests
Present, absent, present; still present; non-`main` and failed scans change nothing; duplicate fingerprints; no-location finding; late older run; concurrent finishers; acknowledgement cleared at Fixed; outsider 404; archived readable.

## Limits
- Cost per scan grows with the number of `main` scans in the project.
- A new `FINGERPRINT_VERSION` would show every finding as Fixed and New.
