# M1 — Pipeline & Execution

**Evidence:** SPEC-CONFIRMED unless a paragraph explicitly says DERIVED, PROPOSED or UNRESOLVED. Baseline: finalized updated 24-page November 18, 2026 specification. No implementation source code was inspected for this package.

M1 gives the other modules a reproducible, recorded answer to “what was built from this exact commit?” It connects organization GitHub access to isolated execution, preserves output before the container disappears, and owns environment signing material and shared durable work. It does not approve runs, decide release policy, deploy contracts, create Registry entries or interpret monitoring alerts. Those responsibilities remain with M4, M2, M3 and M5 respectively.

The module owner receives a vertical slice: integration/configuration/run/artifact/environment user interfaces, backend operations, owned persistence and operational tests. These are logical ownership boundaries, not evidence for a separately deployed M1 service.

## Inputs, outputs and consumers

| Direction | Contract |
|---|---|
| Inputs | GitHub App installation/repository metadata and authenticated pushes; M5 projects/roles; project configuration/build variables; M4 Slither and policy stages; M2 signing requests |
| Outputs | Exact-commit immutable runs and stage evidence; immutable ABI/bytecode artifacts and fingerprints; environment descriptors and protected wallet signer; PostgreSQL durable queue |
| Consumers | M2 reads run/artifact/environment evidence and invokes signer; M3 reads environment connection and ABI; M4 scans inside run and reviews artifacts; M5 embeds picker/config, displays run/dashboard/report, records audit and delivers notifications |
| External systems | GitHub App/API/webhook, Docker runtime, Hardhat, Slither, PostgreSQL, artifact/log file storage, Local Hardhat node and Sepolia RPC |
| Shared services consumed | M5 role/membership checks, recordAudit, notification event intake; M4 analysis/policy |
| Exclusions | Mainnet/real-fund custody; key import; persistent source-code hosting; Redis/BullMQ queue; custom roles; Release Candidate/artifact approval lifecycle; deployment compilation; mandatory AI assistant |

## Functional decomposition

| ID | Submodule | Responsibility | Owned data |
|---|---|---|---|
| M1.1 | [GitHub Integration](Submodules/GitHub-Integration/README.md) | GitHub connection and repository identity | github_installations, repositories |
| M1.2 | [Pipeline Configuration](Submodules/Pipeline-Configuration/README.md) | Versioned executable configuration and build-only variables | pipeline_configs, environment_variables |
| M1.3 | [Run Triggering](Submodules/Run-Triggering/README.md) | First-run, authenticated push and manual run scheduling | webhook_deliveries, pipeline_runs |
| M1.4 | [Run Execution](Submodules/Run-Execution/README.md) | Isolated ordered stage execution and immutable evidence | pipeline_runs, pipeline_stages |
| M1.5 | [Artifact Management](Submodules/Artifact-Management/README.md) | Immutable contract outputs and provenance views | artifacts |
| M1.6 | [Environments and Wallets](Submodules/Environments-and-Wallets/README.md) | Network configuration, protected wallets and restricted signing | environments, deployer_wallets |
| M1.7 | [Background Jobs](Submodules/Background-Jobs/README.md) | Durable shared work and cleanup recovery | jobs if non-pg-boss backend |

Final specification §§2, 5.1, pp. 2, 5. Also §§5.2–5.7, pp.5–8; §§10.2–10.4, pp.19–20; §11, pp.20–22.

## Reading order

[Requirements](Requirements.md) → [Submodule feature specifications](Functional-Architecture.md) → [UI specification](UI-Specification.md) → [Contracts](Interface-Contracts.md) → [Workflows](Workflows.md) → [Acceptance criteria](Acceptance-Criteria.md) → [Open decisions](Open-Decisions.md).
