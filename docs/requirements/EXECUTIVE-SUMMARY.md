# Executive summary

ChainOps connects GitHub source to reproducible build/test/security evidence, run-level governance, controlled deployment, Contract Registry and post-deployment monitoring. Platform services enforce organization/project access and preserve audit, notifications and release traceability.

The package documents five official owners: M1 Pipeline & Execution; M2 Deployment & Contract Registry; M3 Monitoring, Events & Alerts; M4 Security & Governance; M5 Platform & Access. It identifies 32 submodules and 78 features, maps 373 requirement records, and includes 36 diagram sources (23 canonical, 13 supporting) and 78 proposed feature issues.

The authoritative baseline supports Solidity/EVM, Local Hardhat and Sepolia; same-code self/team hosting; PostgreSQL-backed jobs; isolated exact-commit runs; immutable artifacts; M1 signing; run-level approval; confirmed-only Registry; confirmed-range event indexing; separate transaction monitoring; independent operational incidents and activity alerts. Mainnet, production custody, custom roles, Release Candidate lifecycle and mandatory AI assistant are excluded.

M1 fixes applied on page ChainOps-Final-Nov-19 (2026-11-19). The November 19 page has 116 frames. The retained November 18 snapshot maps 99 frames and inventories 3,933 candidate UI action nodes and 2,329 prototype actions; those inventories have not been re-exported for November 19. The second pass visually inspected one Add environment render; full-page visual, accessibility and prototype verification remains incomplete.

The finding register contains 144 findings (113 original + 31 added). Eight historical discrepancy families (seven direct conflicts plus one qualified Local RPC context ambiguity) and the original 82 decision-related records are retained; these are not additional finding totals. Priority decisions concern inherited organization rights, rejected Local run veto, non-main approvals, approval counting/policy binding, transaction reconciliation, shared payloads, monitoring cursor/reorg rules and transaction acquisition.

The documentation is suitable for system learning, ownership planning and designing confirmed vertical slices. It is not a fully frozen implementation contract: unresolved payloads, state guards, schemas and algorithms need team agreement. Begin with the decision register and producer-consumer contracts, then implement the exact-SHA run → governance → sign/confirm → Registry → monitoring path with failure tests.


Second-pass review: [REVIEW-SUMMARY](REVIEW-SUMMARY.md) supersedes historical first-pass validation counts. See final readiness and canonical decisions. One environment frame received a targeted live visual review; full visual/prototype/accessibility review remains unfinished.


## Post-review decisions (2026-11-19)

M2 owner review subsequently settled: universal run-level PM approval across Local Hardhat and Sepolia; no initiator self-approval; project-scoped PM/Developer deployment authorization; no redeployment while a broadcast outcome is Unknown / Reconciliation Needed; idempotent Registry registration with sync-only retry after persistence failure; and mandatory asynchronous M3 watcher initialization after Registry registration. These are product decisions, not evidence that the implementation is complete or tested. **Dec 2026:** the self-approval ban and the mandatory watcher start were later replaced (F7-B, C-04, owner decisions 26–30 Nov); see ASSUMPTIONS-AND-DECISIONS, "Decisions applied — December 2026".


## Reconciliation update — December 2026

This package was brought up to date with the decisions of 26 Nov – 2 Dec 2026 (see [ASSUMPTIONS-AND-DECISIONS](ASSUMPTIONS-AND-DECISIONS.md#decisions-applied--december-2026)). Every replaced passage is kept word for word in [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md); historical snapshots (Nov-18/19 Figma evidence, screenshots, source extracts, the original manifest and checksums) are unchanged. Counts: 373 original requirement records plus 7 added (FR-M4-048/049, FR-M5-089–093) and 4 business rules (BR-021–024); 72 canonical decision records (63 + 9).
