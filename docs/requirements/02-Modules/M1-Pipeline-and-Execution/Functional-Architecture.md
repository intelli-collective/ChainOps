# M1 functional architecture

**SPEC-CONFIRMED ownership; DERIVED decomposition:** submodule IDs group cohesive business capabilities from §5. They are not additional runtime services.

## M1.1 — GitHub Integration

GitHub connection and repository identity. Dependencies: M5 organization/project shell; GitHub App/API/webhook. Owned data: github_installations, repositories.

- [M1.1.F01 — Install and manage the organization GitHub App](Submodules/GitHub-Integration/M1.1.F01.md)
- [M1.1.F02 — Choose repository and handle lost access](Submodules/GitHub-Integration/M1.1.F02.md)

## M1.2 — Pipeline Configuration

Versioned executable configuration and build-only variables. Dependencies: M5 wizard and membership; container execution. Owned data: pipeline_configs, environment_variables.

- [M1.2.F01 — Version pipeline configuration](Submodules/Pipeline-Configuration/M1.2.F01.md)
- [M1.2.F02 — Manage and inject build-only variables](Submodules/Pipeline-Configuration/M1.2.F02.md)

## M1.3 — Run Triggering

First-run, authenticated push and manual run scheduling. Dependencies: GitHub access; configurations; durable queue. Owned data: webhook_deliveries, pipeline_runs.

- [M1.3.F01 — Create the automatic first run](Submodules/Run-Triggering/M1.3.F01.md)
- [M1.3.F02 — Verify pushes and create exact-commit runs](Submodules/Run-Triggering/M1.3.F02.md)
- [M1.3.F03 — Start a manual run](Submodules/Run-Triggering/M1.3.F03.md)

## M1.4 — Run Execution

Isolated ordered stage execution and immutable evidence. Dependencies: M4 scan/policy; Docker; GitHub; shared queue. Owned data: pipeline_runs, pipeline_stages.

- [M1.4.F01 — Execute the isolated six-stage pipeline](Submodules/Run-Execution/M1.4.F01.md)
- [M1.4.F02 — Observe run evidence and terminal outcomes](Submodules/Run-Execution/M1.4.F02.md)
- [M1.4.F03 — Cancel and re-run without rewriting history](Submodules/Run-Execution/M1.4.F03.md)

## M1.5 — Artifact Management

Immutable contract outputs and provenance views. Dependencies: Build stage; file storage; M2/M3/M4 consumers. Owned data: artifacts.

- [M1.5.F01 — Persist immutable contract artifacts](Submodules/Artifact-Management/M1.5.F01.md)
- [M1.5.F02 — Browse project and run artifacts](Submodules/Artifact-Management/M1.5.F02.md)

## M1.6 — Environments and Wallets

Network configuration, protected wallets and restricted signing. Dependencies: M5 authorization; M2 deployment worker; EVM RPC. Owned data: environments, deployer_wallets.

- [M1.6.F01 — Configure allowed deployment environments](Submodules/Environments-and-Wallets/M1.6.F01.md)
- [M1.6.F02 — Generate, replace and fund deployer wallets](Submodules/Environments-and-Wallets/M1.6.F02.md)
- [M1.6.F03 — Provide restricted transaction signing](Submodules/Environments-and-Wallets/M1.6.F03.md)

## M1.7 — Background Jobs

Durable shared work and cleanup recovery. Dependencies: PostgreSQL; worker; M2/M3/M5 job producers. Owned data: jobs if non-pg-boss backend.

- [M1.7.F01 — Schedule durable background jobs](Submodules/Background-Jobs/M1.7.F01.md)
- [M1.7.F02 — Recover orphan containers and bound run lifetime](Submodules/Background-Jobs/M1.7.F02.md)

