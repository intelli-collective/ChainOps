# Second-pass correction report

This is a targeted improvement of the supplied 324-entry ZIP, not a reconstruction. The audit was read in full and its eight findings verified against the actual package and byte-identical authoritative 24-page PDF. Correct files and IDs were preserved.

| Audit item | Finding | Outcome | Correction / remaining limit | Files | Evidence |
| --- | --- | --- | --- | --- | --- |
| AUD-01 | Action-by-action contracts | CONFIRMED; SUBSTANTIALLY CORRECTED, not exhaustive | Classified all original candidates; added 29 operation-specific contracts and exact node bindings; 59 independent controls bound. Labels/wrappers no longer treated as executable buttons. Unmapped controls and missing guards remain explicit. | 03-UI-UX/Button-and-Action-Matrix.csv; Action-Behavior-Contracts.md/.csv; Action-Contract-Bindings.csv; Action-Classification.md | PDF §§3,5–10; saved hierarchy/text/reactions; feature IDs and explicit PROPOSED loading state |
| AUD-02 | Table/form contract gaps | CONFIRMED; SUBSTANTIALLY CORRECTED, decisions retained | 285 per-column contracts over 48 header instances/27 families; detailed table state/query/action contracts. All 57 original fields retained; sibling label resolution and nine supplemental families. No guessed query/page/date defaults. | 03-UI-UX/Table-Specifications.md; Table-Column-Contracts.csv; Table-Behavior-Contracts.csv; Form-Field-Inventory.csv; Supplemental-Form-Contracts.csv | PDF §§5–9; exact header/field node IDs and sample toolbar text |
| AUD-03 | Visual/behavior verification missing | CONFIRMED; PARTIALLY VERIFIED | Exact page live, 25 target nodes and one environment render reviewed. Four archived links/null source verified as metadata. Full keyboard/contrast/responsive/prototype execution remains not performed. | 11-Audit-and-Reviews/Second-Pass-Preflight.md; 12-Source-Evidence/Second-Pass-Live-*.json | Figma final page 5266:40942; selected source/destination IDs; no whole extraction repeated |
| AUD-04 | Implementation gates | CONFIRMED; REASSESSED | Kept 76 partial/two blocked based on actual gaps; all 78 have blockers/owner/action/evidence. Added concrete unapproved API/DB/atomicity proposals without upgrading readiness. | FINAL-IMPLEMENTATION-READINESS.md; 09-Verification/Final-Feature-Readiness.csv; 04-Architecture/Atomicity-and-Recovery-Review.md; 05-Data/Relational-Integrity-Review.csv; 06-Interfaces/Proposed-Command-and-Result-Contracts.md | PDF §12 open choices; individual feature unresolved details |
| AUD-05 | 36 actual sources vs 23 registered | CONFIRMED; CORRECTED | One register covers 36 sources: 23 canonical/13 supporting, 33 Mermaid/3 PlantUML, exact relative paths and statuses. | 08-Diagrams/Diagram-Register.csv; DIAGRAM-VALIDATION.md | Actual source-file enumeration, preserved source IDs |
| AUD-06 | Rendering/syntax incomplete | CONFIRMED; PARTIAL VALIDATION | Fixed three actual sequence grammar failures; nine Mermaid syntax passes. 24 blocked by Node DOM sanitizer, three PlantUML unavailable, zero renders. Exact per-source outcomes retained. | DIAGRAM-VALIDATION.md; 09-Verification/Diagram-Validation.json | Local installed Mermaid parser; DOM sanitizer and Chromium socket denial; no fabricated render success |
| AUD-07 | Registry reset precedence disagreement | CONFIRMED; RECONCILED AS UNRESOLVED | Removed owner-local assertion Superseded→LocalReset; both models reference DEC-M2-006 for reset precedence. No accepted transition invented. | 02-Modules/M2-Deployment-and-Registry/Diagrams/D-M2-002-Registry-Lifecycle.mmd; 08-Diagrams/State-Machines/D-STATE-004.mmd | PDF §6.5 p9; same canonical decision alias |
| AUD-08 | Checksum register hashes itself incorrectly | CONFIRMED; CORRECTED | Retained old checksums as historical evidence; current source ledger excludes itself and all rows recalculated. Independent package manifest excludes itself; ZIP CRC checked. | 12-Source-Evidence/Checksums.csv; Original-Checksums.csv; PACKAGE-MANIFEST.json; PACKAGE-INTEGRITY-REPORT.md | Recomputed byte sizes/SHA256 against final files |

## Specification/Figma investigations

All eight historical families were checked. Key import, universal Approved-only run selection, active Email channel, Reopen→Acknowledged, Security Reviewer policy role, legacy member roles and self-approval copy are direct discrepancies. GAP-M1-002 needs narrower interpretation: a host endpoint can use loopback when correctly published; internal Docker workers use hardhat-node. UI text proves the displayed address, not backend misuse. The source observation remains, with qualified reasoning and correction. [Exact nodes and plan](FIGMA-CHANGES-REQUIRED.md).

## Cross-module technical completion

Preserved five logical owners, PostgreSQL queue/worker, same-code hosting, exact-commit containers, immutable artifacts, M1-only signing, M4 run policy/approval, M2 confirmed Registry and M3 separate watcher/incident/event/transaction/alert responsibilities. Added source-confirmed/derived/proposed boundaries, crash recovery and 35-entity physical-design review. New risks explicitly tracked: global event identity colliding across tenants/watchers, contract-name collisions across source files, deliberate redeploy versus retry identity, Local-reset transaction identity and key generation with pending attempts.

The 82 original decision-related rows now reference 62 canonical review records. Duplicate owner IDs are aliases, not independently adopted assumptions. Original evidence catalogs remain unedited historical provenance. Exact baseline rejection veto is recorded as a confirmed invariant; editorial omission remains visible.

## Change tracking

[Second-Pass-Change-Log.csv](11-Audit-and-Reviews/Second-Pass-Change-Log.csv) lists every added/modified file, original/updated path, correction type, reason/evidence and verification. No original file is removed. Supporting diagram sources and all original raw source-evidence files are retained. Live target returns are additive evidence; original checksum/validation records are preserved under explicit historical filenames.

## Work not represented as complete

No full visual/accessibility/responsive or interactive prototype testing; no diagram rendered; 24 Mermaid syntax checks remain DOM-blocked and three PlantUML checks lack tooling. Other interactive controls beyond the prioritized contracts still need operation-specific specification; some table/field formats, sort/page semantics and guards remain unresolved. No accepted API/DDL/session/key/nonce/reorg/grouping/delete decision is fabricated. No Figma/source repository/GitHub issue mutation or application tests occurred.

## Resumable backlog

1. Approve canonical decisions and proposed contracts for role scope, config/policy/approval binding, shared payloads/atomicity, nonce/replacement/key rotation, cursor/reorg/typed rules and immutable-history deletion.
2. Render all 36 registered source paths in DOM-capable Mermaid/PlantUML tooling and review the rendered figures against retained semantic decisions.
3. Complete remaining unbound control semantics using existing snapshots; missing Open/reject/rotation/deletion/error states are listed in the Figma correction plan. Do not re-extract all nodes without a documented need.
4. In a separate authorized design operation, fix exact listed Figma nodes/routes, then targeted recheck; perform keyboard/accessibility/responsive and prototype execution.
5. When application code exists, run the source-linked acceptance/denial/race/crash/integration tests. Documentation integrity tests are not application evidence.

[Integrity results](PACKAGE-INTEGRITY-REPORT.md) and [diagram results](DIAGRAM-VALIDATION.md) distinguish passes from blocked/unavailable work.
