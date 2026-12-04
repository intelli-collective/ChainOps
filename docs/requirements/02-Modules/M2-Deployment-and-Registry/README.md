# M2 — Deployment & Contract Registry

M2 converts an eligible, immutable build artifact into a confirmed EVM deployment and an inspectable Contract Registry entry. Its owner is **Member 2**, covering UI, backend execution, M2 data and integrations as one vertical slice. The module consumes M1 build/environment/signing services and M4 approval evidence; M5 supplies access, audit and notification services.

[Overview](Module-Overview.md) · [Functional architecture](Functional-Architecture.md) · [Requirements](Requirements.md) · [UI specification](UI-Specification.md) · [Observed UI](Observed-UI.md) · [Data](Data-Contracts.md) · [Interfaces](Interface-Contracts.md) · [Workflows](Workflows.md) · [Acceptance](Acceptance-Criteria.md) · [Open decisions](Open-Decisions.md)

## Capability map

| Submodule | Responsibility | Feature specifications |
|---|---|---|
| M2.1 Preparation | Choose validated inputs, validate ABI constructor values, cost/funding and review | [Run/artifact](Submodules/Preparation/M2.1.F01.md), [Environment/parameters](Submodules/Preparation/M2.1.F02.md), [Cost/review](Submodules/Preparation/M2.1.F03.md) |
| M2.2 Deployment execution | Revalidate, sign through M1, submit, confirm and reconcile | [Submission](Submodules/Deployment-Execution/M2.2.F01.md), [Confirmation/recovery](Submodules/Deployment-Execution/M2.2.F02.md) |
| M2.3 History | Preserve attempts and transaction/governance evidence | [History](Submodules/Deployment-History/M2.3.F01.md) |
| M2.4 Registry | Record confirmed identity, versions, reset and evidence access | [Lifecycle](Submodules/Contract-Registry/M2.4.F01.md), [Contract evidence](Submodules/Contract-Registry/M2.4.F02.md) |

The capability decomposition is **DERIVED** from the authoritative responsibilities in §§6.1–6.6; these are not separate deployed services. No application code was inspected, so the package documents required behavior and observed design rather than verified implementation.
