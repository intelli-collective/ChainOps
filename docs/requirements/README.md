# ChainOps engineering documentation

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


**Second-pass reviewed package.** Start with [REVIEW-SUMMARY](REVIEW-SUMMARY.md), [corrections](SECOND-PASS-CORRECTIONS.md), [readiness](FINAL-IMPLEMENTATION-READINESS.md), [decisions](FINAL-OPEN-DECISIONS.md), [Figma changes](FIGMA-CHANGES-REQUIRED.md), [diagram verification](DIAGRAM-VALIDATION.md), and [integrity](PACKAGE-INTEGRITY-REPORT.md).


Evidence-based system documentation for the November 18, 2026 specification, subsequent November 19 decisions, and the [November 19 Figma change log](03-UI-UX/Figma-Changes-2026-11-19.md). The saved bulk Figma snapshot is still **ChainOps-Final-Nov-18**. This is intended behavior and design evidence, not verified application code.

Start with [Executive summary](EXECUTIVE-SUMMARY.md), then [System decomposition](00-System-Overview/Functional-Decomposition.md), [Integrated workflow](07-Workflows/Pipeline-Lifecycle.md) and [Architecture](04-Architecture/Architecture-Overview.md). Use the [complete index](DOCUMENTATION-INDEX.md) to find owner specifications, CSV inventories and editable diagrams.

| Package | Contents |
| --- | --- |
| Requirements and traceability | 373 requirements, source ledger, role/business rules and acceptance links |
| Owner modules | Five modules, 32 submodules and 78 features with source evidence and implementation caveats |
| UI reverse engineering | 116 frames on ChainOps-Final-Nov-19; the retained Nov-18 snapshot maps 99 frames and inventories hierarchy/text, actions, tables, forms, components and prototype destinations |
| Architecture, data and interfaces | Runtime/trust boundaries, preliminary entities/fields, shared capabilities and jobs |
| Workflows and diagrams | Owner workflows, integrated lifecycle, recovery contracts and 36 diagram sources (23 canonical, 13 supporting) |
| Audit and planning | 144 finding records (113 original + 31 added), unresolved decisions, readiness and 78 proposed feature issues |

Review [coverage](11-Audit-and-Reviews/Documentation-Coverage.md) and [final assessment](11-Audit-and-Reviews/Final-Review.md) before using this as an implementation baseline. UI candidate counts are extraction results, not counts of unique product controls. Frameworks, exact API/schema/algorithms and several business rules still need decisions.

M1 fixes applied on page ChainOps-Final-Nov-19 (2026-11-19). This package records the supplied design changes; the documentation update did not edit Figma, change the application repository or publish GitHub issues. CSV files use UTF-8 and quoted JSON arrays where appropriate. Keep the directory tree intact for relative links; diagrams have .mmd/.puml editable sources and Markdown explanations.


## Reconciliation update — December 2026

This package was brought up to date with the decisions of 26 Nov – 2 Dec 2026 (see [ASSUMPTIONS-AND-DECISIONS](ASSUMPTIONS-AND-DECISIONS.md#decisions-applied--december-2026)). Every replaced passage is kept word for word in [13-Reconciliation-2026-12](13-Reconciliation-2026-12/Reconciliation-Log.md); historical snapshots (Nov-18/19 Figma evidence, screenshots, source extracts, the original manifest and checksums) are unchanged. Counts: 373 original requirement records plus 7 added (FR-M4-048/049, FR-M5-089–093) and 4 business rules (BR-021–024); 72 canonical decision records (63 + 9).
