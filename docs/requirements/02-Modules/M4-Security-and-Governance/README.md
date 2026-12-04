# M4 — Security & Governance

Module 4 supplies evidence-based release governance for the integrated ChainOps product. It is the authority for scan findings, policy decisions and run approvals. It neither owns Docker execution nor deployer keys.

The authoritative functional source is the updated November 18, 2026 specification, principally §§8–8.5 (PDF pp15–16), with permissions §3 (pp3–4), shared contracts §10 (pp18–20), data overview §11 (pp21) and open decisions §12 (pp22). PDF page numbers are physical document pages.

- [Module overview](Module-Overview.md)
- [Functional architecture and state models](Functional-Architecture.md)
- [Requirement ledger](Requirements.md)
- [Security analysis](Submodules/Security-Analysis/Features.md)
- [Finding lifecycle](Submodules/Finding-Lifecycle/Features.md)
- [Release policy](Submodules/Release-Policy/Features.md)
- [Run approval](Submodules/Run-Approval/Features.md)
- [Governance integration](Submodules/Governance-Integration/Features.md)
- [UI specification](UI-Specification.md)
- [Data contracts](Data-Contracts.md)
- [Interface contracts](Interface-Contracts.md)
- [Workflows](Workflows.md)
- [Acceptance criteria](Acceptance-Criteria.md)
- [Open decisions](Open-Decisions.md)

The decomposition is DERIVED for maintainable implementation ownership. It does not turn these submodules into deployed microservices. No source-code implementation was verified. A Figma screen or connection is design evidence only.
