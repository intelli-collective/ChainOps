# M5 — Platform & Access

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

M5 supplies identity, organization boundaries, project context and the shared evidence surfaces that connect the other four modules. Without it, a correct pipeline or deployment could still be exposed to the wrong team, approvals could be made with an incorrect role, and each module could build incompatible notification and audit systems.

M5 owns account and membership data, the project wizard shell and project settings, the project dashboard, notification routing/read state, shared audit storage and release report composition. M1 owns the repository/pipeline wizard steps, environments/wallets and job queue; M2 owns deployment and Registry; M3 owns monitoring and alert lifecycle; M4 owns findings, policy and approval. These are ownership boundaries within one product, not evidence of five deployed services.

Inputs are credentials, account and team details, invitation acceptance, selected organization/project, domain events and read models from M1–M4. Outputs are authorized identity/context, account/org/project/membership records, recipient-specific notifications, attributable audit records and linked reports.

The frontend owns forms and navigation, but the backend owns credential validation, authorization and isolation. M5 consumes M1's background queue for notification work and provides role checks, audit writes and notification ingestion to every module (§10.2 pp.19–20). External email transport is required for password reset; a provider and general notification email remain unresolved/later scope.

Exclusions: custom roles, per-person permissions, current Viewer/Security Reviewer/Operations roles, AI assistant and invented release-candidate entities. M5 does not hold deployer private keys or independently approve runs. See §§1–3 pp.1–4 and §9 pp.17–18.

## Implementation ownership

Member 5 owns this vertical slice: frontend flows and shared components, backend membership/identity and evidence capabilities, owned data persistence, contracts used by other modules, integration tests and module documentation. No member names or academic division should appear in the product UI.

## Submodules

- [M5.1 — Public entry and explanation](Submodules/Public-Product-Pages/README.md): Explain the product and provide account entry without exposing private project data.
- [M5.2 — Identity and account](Submodules/Identity-and-Account/README.md): Establish an individual identity, recover account access and maintain own details.
- [M5.3 — Organization tenancy and context](Submodules/Organizations-and-Context/README.md): Create and select the organization boundary that protects every project.
- [M5.4 — Project lifecycle](Submodules/Project-Lifecycle/README.md): Compose M1 setup capabilities into a project and manage its settings.
- [M5.5 — Membership, invitations and fixed access](Submodules/Membership-and-Authorization/README.md): Apply separate organization and project roles through shared backend checks.
- [M5.6 — Project dashboard](Submodules/Project-Dashboard/README.md): Assemble a current project view from the modules that own its evidence.
- [M5.7 — In-app notifications](Submodules/Notifications/README.md): Turn module events into recipient-specific inbox records.
- [M5.8 — Shared audit](Submodules/Shared-Audit/README.md): Provide a single attributable record and authorized evidence explorer.
- [M5.9 — Release evidence report](Submodules/Release-Evidence/README.md): Follow a release from exact commit to deployed address and monitoring health.

## Contracts and readiness

Read [Interface-Contracts.md](Interface-Contracts.md), [Data-Contracts.md](Data-Contracts.md), [Open-Decisions.md](Open-Decisions.md) and each feature before implementing. Foundation work can proceed on identity validation, fixed role vocabularies and context-scoped reads; deletion and ambiguous inherited organization permissions need decisions before final authorization/deletion behavior.
