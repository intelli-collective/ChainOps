# Proposed GitHub issues

Prepared only; no issue created,closed or edited. Source-confirmed capability scope is distinguished from proposed implementation allocation. Each issue is a vertical feature slice with UI/backend/data/tests and linked blocking decisions; keep focused subtasks together rather than splitting each file into an issue.

## ISSUE-M1.1.F01 — [M1] Install and manage the organization GitHub App

Purpose: An organization GitHub connection and accessible repository metadata.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-1-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- GitHub App connection is once per organization and managed by Org Owner/Admin.
- Project repository step shows Install GitHub App when no organization connection exists.
- GitHub selects account/organization and all or selected repositories; installation ID is stored against ChainOps organization.
- Do not store GitHub passwords or personal access tokens.
- Each ChainOps install has its own GitHub App using manifest setup; localhost webhooks use smee.io or ngrok.
- All repositories receive pushes through the single App webhook, not per-repository webhook setup.
- Configure on GitHub/Manage GitHub connection grants missing repository access and returns with repository listed.
- Write GitHub connected or disconnected audit event through M5 shared recordAudit.

Figma: ['5266:42006', '5266:45347']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-001, TEST-FR-M1-002, TEST-FR-M1-003, TEST-FR-M1-004, TEST-FR-M1-005, TEST-FR-M1-006, TEST-FR-M1-007, TEST-FR-M1-077. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.1.F02 — [M1] Choose repository and handle lost access

Purpose: A stable project-to-repository association or explicit Disconnected presentation.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-1-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Project repository picker lists accessible repositories and does not offer a creation-time branch picker.
- Repository default branch comes from GitHub.
- Persist repository metadata only: GitHub ID, owner/name/default branch, never a retained source-code copy.
- Repository tracking by GitHub ID survives a rename.
- App uninstall or repository removal makes project Disconnected, shows Reconnect and stops push-triggered runs.

Figma: ['5266:42006']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-008, TEST-FR-M1-009, TEST-FR-M1-010, TEST-FR-M1-011, TEST-FR-M1-012. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.2.F01 — [M1] Version pipeline configuration

Purpose: Versioned configuration and a per-run configuration reference.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-2-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Expose root directory, Node version, install/build/test commands and triggers in creation Pipeline step and Build Configuration.
- Defaults are ./, 20 LTS, npm ci, npx hardhat compile, npx hardhat test, push to main and manual runs allowed.
- Every configuration save creates a new version.
- Each run records the config version used; a running run retains its version.
- Write Pipeline config changed audit event through M5 shared recordAudit.

Figma: ['5266:42048', '5266:42403']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-013, TEST-FR-M1-014, TEST-FR-M1-015, TEST-FR-M1-016, TEST-FR-M1-078. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.2.F02 — [M1] Manage and inject build-only variables

Purpose: Build commands receive authorized build values without deployment keys.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-2-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Build secrets are injected into run container and masked in logs.
- Deployer keys are never given to a pipeline run.
- Environment Variables contains build-only variables with masked values; RPC URLs and keys belong to environments.
- Secret environment variable values are encrypted in the preliminary logical model.
- Support Add / Edit build variable ([ACT-M1-009](../03-UI-UX/Action-Behavior-Contracts.csv)); PM/Developer edit permissions remain proposed (DEC-M1-015 open).

Figma: ['5266:41746', '5266:42403']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-017, TEST-FR-M1-018, TEST-FR-M1-019, TEST-FR-M1-020. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.3.F01 — [M1] Create the automatic first run

Purpose: First immutable run record queued for creator and visible on project dashboard.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-3-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Project creation immediately starts first run on latest commit of main.
- First run is recorded as Manual by the creator.

Figma: ['5266:41537']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-021, TEST-FR-M1-022. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.3.F02 — [M1] Verify pushes and create exact-commit runs

Purpose: Authenticated delivery evidence plus at most one scheduled run for each valid delivery.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-3-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Verify webhook signature with webhook secret; invalid signature rejects delivery and creates no run.
- Ignore repeated delivery IDs.
- Ignore branches not configured as triggers.
- Valid relevant push creates run for exact head commit and answers GitHub in seconds.
- Every webhook delivery is listed in Recent webhook events.
- Several pushes produce one run each, waiting one at a time per project.

Figma: ['5266:42403']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-023, TEST-FR-M1-024, TEST-FR-M1-025, TEST-FR-M1-026, TEST-FR-M1-027, TEST-FR-M1-028. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.3.F03 — [M1] Start a manual run

Purpose: New Manual run identifying branch, exact commit and starter.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-3-F03']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- PM/Developer can start manual runs by choosing branch and commit then Start run.
- Manual runs are marked Manual with starter identity.
- Backend checks all project permissions rather than relying on hidden controls.
- Write Run started manually audit event through M5 shared recordAudit.

Figma: ['5266:42089', '5266:42129']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-029, TEST-FR-M1-030, TEST-FR-M1-031, TEST-FR-M1-079. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.4.F01 — [M1] Execute the isolated six-stage pipeline

Purpose: Completed run with durable stage evidence, artifacts and write-once outcome.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-4-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Worker changes Queued to Running and uses fresh container preinstalled with Node, Hardhat and Slither.
- Nothing is kept between pipeline runs.
- Checkout fetches exact commit using short-lived GitHub App token.
- Build installs dependencies, compiles with Hardhat and records compiler/tool versions and artifacts.
- Tests record passed and failed counts.
- M4 Slither runs against exact commit inside same run container.
- M4 policy returns Allowed, Review required or Blocked.
- Cleanup deletes container on pass, fail, cancel or timeout.
- Failed stage skips subsequent ordinary stages while Cleanup still runs.
- Time, CPU and memory limits apply; exceeding them ends Execution error.
- Slither failure/timeout is scan failure and run Execution error, never an empty clean finding result.

Figma: ['5266:42168', '5266:42203', '5266:42370']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-032, TEST-FR-M1-033, TEST-FR-M1-034, TEST-FR-M1-035, TEST-FR-M1-036, TEST-FR-M1-037, TEST-FR-M1-038, TEST-FR-M1-039, TEST-FR-M1-040, TEST-FR-M1-041, TEST-FR-M1-042. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.4.F02 — [M1] Observe run evidence and terminal outcomes

Purpose: A reproducible, read-only evidence record with independent policy and approval attributes.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-4-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Run detail updates live with stage status, secret-masked log and elapsed time.
- Run outcomes are Passed, Policy blocked, Compile failed, Test failed, Cancelled and Execution error.
- Outcome is set once and never changed.
- No run can remain Running forever.
- Persist commit, branch, author, trigger, config version, each stage status/timing/log, test counts, tool versions, artifacts and total duration.
- Runs are never edited or deleted.
- Execution outcome, policy result and run approval remain independent attributes.
- Send Run failed notification event to M5 for person who pushed or started run.

Figma: ['5266:42089', '5266:42168', '5266:42203', '5266:42244', '5266:42285', '5266:42326', '5266:42370']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-043, TEST-FR-M1-044, TEST-FR-M1-045, TEST-FR-M1-046, TEST-FR-M1-047, TEST-FR-M1-048, TEST-FR-M1-049, TEST-FR-M1-083. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.4.F03 — [M1] Cancel and re-run without rewriting history

Purpose: Cancelled original run, or a new scheduled run preserving historical original.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-4-F03']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- PM/Developer can cancel a Queued or Running run.
- Re-run creates new run/new number on same commit.
- Re-run uses the latest saved config and records the config version (Decision B).
- Write Run cancelled audit event through M5 shared recordAudit.

Figma: ['5266:42089', '5266:42168', '5266:42203', '5266:42244', '5266:42285', '5266:42370']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-050, TEST-FR-M1-051, TEST-FR-M1-080. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.5.F01 — [M1] Persist immutable contract artifacts

Purpose: Immutable contract artifact file and metadata linked to originating run.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-5-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- One artifact per contract per run contains name/source/ABI/creation bytecode/deployed bytecode/compiler metadata/size/SHA-256.
- Copy artifacts to ChainOps file storage before Cleanup; DB retains details and fingerprint.
- Saved artifacts never change.
- Classify artifacts Deployable or Test only; Test only mocks never deploy.
- M4 reviews artifacts; M2 deploys and rechecks fingerprints; Registry retains them; M3 decodes with their ABI.
- Approval/deployability belong to run; no Release Candidate or artifact lifecycle is introduced.

Figma: ['5266:42326', '5266:45716', '5266:45780', '5266:45881']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-052, TEST-FR-M1-053, TEST-FR-M1-054, TEST-FR-M1-055, TEST-FR-M1-056, TEST-FR-M1-057. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.5.F02 — [M1] Browse project and run artifacts

Purpose: Artifact details and provenance accessible without modifying compiled output.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-5-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Show artifacts in run Artifacts tab and Build Artifacts Overview, All artifacts and Artifact detail.

Figma: ['5266:42326', '5266:45716', '5266:45780', '5266:45881']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-058. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.6.F01 — [M1] Configure allowed deployment environments

Purpose: Environment descriptor shared with deployment and monitoring.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-6-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Environment fields include name, Local Hardhat/Sepolia network, filled chain ID, secret RPC URL, explorer, confirmations and deploy rule.
- Local environment allows passed runs with 1 confirmation; Sepolia requires approved runs with 2 confirmations.
- Local Hardhat is stack node at http://hardhat-node:8545 in both installation models.
- Environment RPC URL is encrypted in preliminary data model.
- Expose Test connection for environments.
- Write Environment created or changed audit event through M5 shared recordAudit.

Figma: ['5266:41695', '5569:12758']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-059, TEST-FR-M1-060, TEST-FR-M1-061, TEST-FR-M1-062, TEST-FR-M1-063, TEST-FR-M1-081. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.6.F02 — [M1] Generate, replace and fund deployer wallets

Purpose: Protected environment signing material plus public funding address/balance.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-6-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Generate new environment wallet without private-key import; Local Hardhat uses built-in test account.
- Encrypt private key and never show it; show address/balance only.
- Users fund their environment wallets with test ETH now or later; zero balance is allowed.
- Display low-balance warning below 0.02 ETH.
- Expose Replace key action.
- Deployer-balance-low notification is delivered through M5 to project PMs.
- Write Key replaced audit event through M5 shared recordAudit.

Figma: ['5266:41695', '5569:12758']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-064, TEST-FR-M1-065, TEST-FR-M1-066, TEST-FR-M1-067, TEST-FR-M1-068, TEST-FR-M1-069, TEST-FR-M1-082. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.6.F03 — [M1] Provide restricted transaction signing

Purpose: Signing result while private key remains inside M1.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-6-F03']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- signTransaction(environmentId, tx) may be called only by M2 deployment worker.
- Private key never leaves M1 and is decrypted only inside signer.

Figma: ['5569:12758']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-070, TEST-FR-M1-071. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.7.F01 — [M1] Schedule durable background jobs

Purpose: Shared durable execution and recovery capability for long-running module work.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-7-F01']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Long background work uses PostgreSQL queue without an extra queue service.
- Use pg-boss if backend Node.js, otherwise a jobs table and worker loop.
- Queue supports pipelines, orphan cleanup, M2 deploy submit/confirm, M3 watcher polling/alert checks and M5 notifications.
- Retry temporary failures, use leases to reclaim crashed jobs and unique job keys to prevent duplicate runs/deployments.

Figma: []. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-072, TEST-FR-M1-073, TEST-FR-M1-074, TEST-FR-M1-075. Labels: m1, feature, needs-contract-review.

## ISSUE-M1.7.F02 — [M1] Recover orphan containers and bound run lifetime

Purpose: No retained run container and eventual recorded terminal run outcome.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M1-7-F02']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Orphan-container cleanup is supported through shared job queue and run lifetime remains bounded.

Figma: ['5266:42168']. Documentation: `02-Modules/M1-Pipeline-and-Execution`. Tests: TEST-FR-M1-076. Labels: m1, feature, needs-contract-review.

## ISSUE-M2.1.F01 — [M2] Select an eligible run and deployable artifact

Purpose: Identify the exact validated contract output that a project member intends to deploy.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-001', 'CAP-M1-artifacts', 'CAP-M4-approval']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Backend denies deployment to actors without a project PM/Developer role.
- Unsupported network never reaches signing.
- The deployment entry point reaches the wizard.
- Selected artifact belongs to selected eligible run; Test only is rejected.
- No per-artifact approval lifecycle is required or used.
- All predicate clauses are checked before signing.
- Deployment consumes the M4 run approval without creating its own approval.
- Each prohibited run is rejected on backend, including a Local attempt.
- Deployment path consumes saved outputs without replacing build/security ownership.

Figma: ['5266:43456', '5965:3869']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-001, TEST-FR-M2-002, TEST-FR-M2-003, TEST-FR-M2-004, TEST-FR-M2-005, TEST-FR-M2-006, TEST-FR-M2-007, TEST-FR-M2-008, TEST-FR-M2-059. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.1.F02 — [M2] Choose environment and validate ABI constructor values

Purpose: Bind the deployment to a supported chain and encode valid constructor values from the selected artifact ABI.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-002', 'CAP-M1-environments', 'CAP-M1-artifacts']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each listed target exposes all four context fields.
- Changing selected contract changes fields according to its ABI.
- Invalid ABI constructor value produces feedback and blocks submission.
- Recorded values remain unchanged for a deployed attempt.
- Escrow arbiter is the supplied constructor value; no platform-admin power is implied.

Figma: ['5266:43658', '5965:3919', '5965:3964']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-009, TEST-FR-M2-010, TEST-FR-M2-011, TEST-FR-M2-012, TEST-FR-M2-013. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.1.F03 — [M2] Estimate cost, verify funding and review deployment

Purpose: Show the monetary requirements of a testnet deployment and prevent an underfunded wallet from being submitted.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-003', 'CAP-M1-balance']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Displayed estimated cost corresponds to the specified product.
- Review distinguishes maximum cost from the estimate.
- Cost/funding exposes before and after balance.
- Non-payable deployment cannot send nonzero value.
- Underfunded request cannot proceed to signing.
- Underfunded state exposes the amount and destination for test ETH.
- All three recovery actions are available; refresh obtains updated funding evidence.
- The review presents the selected evidence before submission.

Figma: ['5266:43768', '5965:3964', '5965:4031']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-014, TEST-FR-M2-015, TEST-FR-M2-016, TEST-FR-M2-017, TEST-FR-M2-018, TEST-FR-M2-019, TEST-FR-M2-020, TEST-FR-M2-021. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.2.F01 — [M2] Recheck, sign and submit contract creation

Purpose: Turn a valid user request into one safely signed and submitted contract-creation transaction.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-004', 'signTransaction(environmentId, tx)', 'recordAudit(actor, action, resource, project, details)']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Revoked project permission after review blocks execution.
- Changed/missing governance evidence blocks execution.
- Artifact tampering after review blocks execution.
- Unsupported target or changed insufficient balance blocks execution.
- No failing preflight reaches signing; caller receives reason.
- The transaction represents the reviewed artifact/values without M2 recompilation.
- Only the M2 worker can invoke signer capability.
- M2 receives no plaintext key and stores none in deployment records.
- A submitted request records the network transaction hash.
- Worker restarts/retries recover without duplicate deployment.
- Both specified audit events use the shared audit function/table.

Figma: ['5266:43868', '5965:4031']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-022, TEST-FR-M2-023, TEST-FR-M2-024, TEST-FR-M2-025, TEST-FR-M2-026, TEST-FR-M2-027, TEST-FR-M2-028, TEST-FR-M2-029, TEST-FR-M2-030, TEST-FR-M2-031, TEST-FR-M2-041. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.2.F02 — [M2] Track confirmations and reconcile uncertain outcomes

Purpose: Determine whether a submitted transaction actually created a contract, failed, or remains unknown.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-005', 'CAP-M1-queue', 'CAP-M5-notification', 'recordAudit(actor, action, resource, project, details)']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- No receipt/insufficient confirmations never produces Confirmed.
- Network-specific confirmation gate is exercised for both targets.
- Each outcome is represented without treating hash as success.
- Confirmed deployment exposes address from successful chain evidence.
- Reverted receipt persists failure reason and attempt.
- Receipt absence is explicit uncertainty.
- Retry does not blindly submit a second creation transaction.
- Failure injection in each class preserves no-duplicate guarantees.
- Final outcome notification recipient set includes deployer and PMs.
- Final outcome is present in the single shared log.

Figma: ['5266:43868', '5266:43904', '5266:43938', '5266:43972', '5266:44006', '5965:2939', '5965:3032']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-032, TEST-FR-M2-033, TEST-FR-M2-034, TEST-FR-M2-035, TEST-FR-M2-036, TEST-FR-M2-037, TEST-FR-M2-038, TEST-FR-M2-039, TEST-FR-M2-040, TEST-FR-M2-042. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.3.F01 — [M2] Preserve every deployment attempt and its transaction evidence

Purpose: Provide an inspectable history of every attempt and the evidence behind it.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-006', 'CAP-M5-release-report']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A later attempt does not remove an earlier attempt.
- Each attempt traces exact input evidence.
- Attempt detail exposes the available recorded execution/governance evidence.
- Two valid attempts against one run remain distinct records.
- Failure history survives and Registry count does not increase.

Figma: ['5266:43456', '5266:44006', '5965:2939', '5965:3032']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-043, TEST-FR-M2-044, TEST-FR-M2-045, TEST-FR-M2-046, TEST-FR-M2-047. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.4.F01 — [M2] Register confirmed contracts and maintain version/reset history

Purpose: Maintain a versioned record of what was actually deployed, where, and from which validated build.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-007', 'CAP-M2-registry', 'CAP-M1-artifacts']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Confirmation retry cannot create a second entry.
- Selected entry identifies each provenance item.
- Runtime decoding and inspection use the saved artifact references.
- New version preserves prior entry and updates lifecycle state.
- Reset entries remain inspectable as reset and do not claim a current contract.
- Consumers access the M2-owned Registry context.
- A configured auto-start path receives confirmed Registry context.

Figma: ['5266:43904', '5266:44090', '5965:3215']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-048, TEST-FR-M2-049, TEST-FR-M2-050, TEST-FR-M2-051, TEST-FR-M2-052, TEST-FR-M2-053, TEST-FR-M2-058. Labels: m2, feature, needs-contract-review.

## ISSUE-M2.4.F02 — [M2] Expose contract evidence, runtime context and release links

Purpose: Give developers one contract record that links deployment provenance with current monitoring evidence.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['CAP-M2-008', 'CAP-M3-runtime-context', 'CAP-M5-release-report']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Evidence corresponds to the selected Registry version.
- Runtime context comes from M3 for this contract/network; absent data is not fabricated.
- Each destination preserves the selected release/contract context.
- Report can link transaction/Registry evidence to upstream run and downstream monitoring.

Figma: ['5266:44090', '5266:44173', '5266:45258', '5965:3125', '5965:3215']. Documentation: `02-Modules/M2-Deployment-and-Registry`. Tests: TEST-FR-M2-054, TEST-FR-M2-055, TEST-FR-M2-056, TEST-FR-M2-057. Labels: m2, feature, needs-contract-review.

## ISSUE-M3.1.F01 — [M3] Create a watcher for a Registry contract

Purpose: Establish a logical monitoring instance for one Registry contract on one blockchain network.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A watcher resolves to the intended Registry contract and network.
- Enabled successful-deployment path creates monitoring; disabled path does not imply auto-start.
- Manual creation preserves selected Registry target and subscribed events.
- M5 receives watcher-added/removed evidence, without a separate M3 audit table.

Figma: ['5266:44568', '5266:44742', '5266:44779']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-001, TEST-FR-M3-002, TEST-FR-M3-003, TEST-FR-M3-004. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.1.F02 — [M3] Configure event subscriptions and watcher settings

Purpose: Control which ABI events a watcher indexes and the connection/confirmation configuration it uses.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All four operations are represented without conflating subscription and watcher state.
- The configuration capability exists; unspecified ranges/options are not invented.

Figma: ['5266:44638', '5266:44710', '5266:44779', '5840:12849', '5852:205133', '5852:73950']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-005, TEST-FR-M3-006. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.1.F03 — [M3] Test connection, pause and resume monitoring

Purpose: Distinguish deliberate monitoring suspension from unexpected RPC failure.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All three operations are available to authorized project actors.
- The same display state is not used for both causes.

Figma: ['5266:44568', '5266:44638']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-007, TEST-FR-M3-008. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.1.F04 — [M3] Represent watcher operational status and health

Purpose: Explain the monitoring process condition without making a security claim about the smart contract.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each status is represented with the §7.1 meaning.
- Health copy and tests do not equate operational status to security.
- Healthy count uses this criterion and a configured/decided delay.

Figma: ['5266:44244', '5266:44568', '5266:44638']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-009, TEST-FR-M3-010, TEST-FR-M3-011. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.2.F01 — [M3] Poll confirmed blockchain ranges and retain progress

Purpose: Continuously retrieve eligible blockchain logs and retain a durable restart position.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Polling job scheduling uses M1 and preserves the specified interval.
- Logs are requested for the selected contract/network/subscriptions.
- Tests distinguish eligible confirmed from ineligible recent blocks.
- Restart resumes from durable progress and processes missed blocks.

Figma: ['5266:44244', '5852:205133', '5852:73950']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-012, TEST-FR-M3-013, TEST-FR-M3-014, TEST-FR-M3-015. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.2.F02 — [M3] Decode, persist and deduplicate events

Purpose: Store verifiable raw and decoded event evidence with blockchain identity and release context.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A known log decodes according to the applicable ABI.
- Every valid record retains the specified provenance.
- Replaying indexed logs does not create duplicate valid records.
- Both decoded and raw views can be reconstructed.

Figma: ['5266:44494', '5861:51092']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-016, TEST-FR-M3-017, TEST-FR-M3-018, TEST-FR-M3-019. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.2.F03 — [M3] Reconcile chain reorganizations

Purpose: Correct monitored history when previously processed blocks are replaced.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Replaced-block test corrects affected data and backfills the range.
- Invalidated occurrences no longer support unchanged authoritative totals/alert evidence.

Figma: ['5266:44244', '5266:45989']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-020, TEST-FR-M3-021. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.2.F04 — [M3] Retry temporary failures and catch up missed blocks

Purpose: Restore indexing after temporary operational failure without losing progress.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A retryable outage enters recovery without requiring recreation.
- A gap in connectivity does not create a permanent gap in indexed history.
- Configured fallback can participate in recovery; no fallback is assumed otherwise.
- Such failures are not falsely marked Recovered.

Figma: ['5266:45989', '5869:13365']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-022, TEST-FR-M3-023, TEST-FR-M3-024, TEST-FR-M3-025. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.3.F01 — [M3] Show watcher health, valid-event count and indexing progress

Purpose: Present defined operational metrics for the selected network while retaining each watcher’s own progress.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Both populated and empty cases follow §7.2.
- Invalidated events are not counted as valid.
- A lagging watcher can be identified independently.
- Lag is not calculated against an unconfirmed head without accounting for confirmations.
- Missing height is not fabricated as current synchronized data.

Figma: ['5266:44244']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-026, TEST-FR-M3-027, TEST-FR-M3-028, TEST-FR-M3-029, TEST-FR-M3-030. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.3.F02 — [M3] Explore event throughput, monitored contracts and recent failures

Purpose: Provide operational drill-in context alongside aggregate monitoring metrics.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Series and axes match the specified metric.
- The selected network governs displayed monitoring information.
- Each required field has a defined source.
- Failure history access exists independently of watcher state.

Figma: ['5266:44244', '5266:44568']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-031, TEST-FR-M3-032, TEST-FR-M3-033, TEST-FR-M3-034. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.4.F01 — [M3] Search, filter, freeze display and export events

Purpose: Help users find and export indexed contract events without stopping background monitoring.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Both search keys return matching authorized indexed records.
- Each filter is available and scopes the dataset.
- Worker ingestion continues while the display is frozen.
- Export follows intended selection/filter scope and project access.

Figma: ['5266:44437']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-035, TEST-FR-M3-036, TEST-FR-M3-037, TEST-FR-M3-038. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.4.F02 — [M3] Inspect event evidence and release context

Purpose: Explain an indexed event using blockchain identity, decoded parameters, raw log, ABI and Registry provenance.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All §7.3 overview fields appear for a selected event.
- Each evidence group resolves to the selected event.

Figma: ['5266:44494', '5861:51092']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-039, TEST-FR-M3-040. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.5.F01 — [M3] Record operational failure types and recovery status

Purpose: Retain individual monitoring incidents independently of current watcher status.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Tests cover decoding, timeout, reorg, rate limit, connection and processing/database faults.
- Status represents the incident recovery outcome.
- Updating incident status does not overwrite the watcher state model.

Figma: ['5266:45989', '5869:13365']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-041, TEST-FR-M3-042, TEST-FR-M3-043. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.5.F02 — [M3] Inspect complete failure history

Purpose: Make monitoring incidents and recovery outcomes reviewable by contract and time.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Every specified column and selected incident-view capability is represented.

Figma: ['5266:45989', '5869:13365']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-044. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.6.F01 — [M3] Create, view, edit, enable and disable alert rules

Purpose: Configure an enabled valid activity rule for a Registry contract and notification recipients.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Form/model represents each field without silently adding types.
- Each operation obeys project authorization.
- Invalid rule cannot become enabled.
- Email is not represented as an implemented required delivery channel.
- M5 recordAudit receives rule-change evidence.
- Recipient resolution follows §10.4 rather than every platform user.

Figma: ['5266:44860', '5266:44937', '5266:46127', '5266:46208', '5883:13520', '5993:1003']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-045, TEST-FR-M3-046, TEST-FR-M3-047, TEST-FR-M3-048, TEST-FR-M3-049, TEST-FR-M3-050. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.6.F02 — [M3] Define event-based conditions

Purpose: Evaluate meaningful event activity using configured rule conditions.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each condition has suitable validated configuration and can use indexed events.

Figma: ['5266:44860', '5266:44937']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-051. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.6.F03 — [M3] Collect transaction evidence for transaction-based conditions

Purpose: Support conditions that cannot be inferred from emitted events alone.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **BLOCKED BY DECISION**.

Acceptance:

- All three conditions have defined evidence needs.
- Tests include calls that emit no relevant event.
- The implementation does not claim full transaction coverage from events alone.
- Trace capability/scope is an explicit decision before claiming internal-call coverage.

Figma: ['5266:46127', '5266:46208', '5883:13520']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-052, TEST-FR-M3-053, TEST-FR-M3-054, TEST-FR-M3-055. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.7.F01 — [M3] Evaluate enabled rules, create and group alerts

Purpose: Turn satisfied activity conditions into traceable alerts without redundant duplicates.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Both evidence classes remain distinct and disabled rules do not evaluate.
- The alert retains traceable evidence.
- Replay does not flood duplicate alert records.
- Notification storage/delivery remains M5 responsibility.

Figma: ['5266:44816', '5266:45010']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-056, TEST-FR-M3-057, TEST-FR-M3-058, TEST-FR-M3-059. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.7.F02 — [M3] Search and filter the alert inbox

Purpose: Provide a scoped operational inbox for generated activity alerts.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Tab datasets follow current alert status.
- Each specified filter scopes authorized alerts.
- Every specified field is represented.

Figma: ['5266:44816', '5993:738']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-060, TEST-FR-M3-061, TEST-FR-M3-062. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.7.F03 — [M3] Acknowledge, resolve, reopen and investigate alerts

Purpose: Record human handling of an activity alert with notes, history and linked evidence.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Acknowledge leaves condition handling separate.
- The model does not persist an invented terminal Reopened state.
- Evidence/history/notes are accessible for selected alert.
- Recovered operational fault does not auto-resolve activity alert.
- M5 receives those operations.

Figma: ['5266:45010', '5266:45092', '5266:45174']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-063, TEST-FR-M3-064, TEST-FR-M3-065, TEST-FR-M3-066, TEST-FR-M3-067. Labels: m3, feature, needs-contract-review.

## ISSUE-M3.7.F04 — [M3] Publish alert notifications and monitoring evidence to shared services

Purpose: Keep alert detection, recipient resolution, delivery and audit records under their authoritative owners.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: []. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- M3 supplies context and M5 delivers/stores read state.
- No separate M3 audit table is introduced.
- Read contracts retain correct project and provenance context.

Figma: ['5266:44816', '5266:45010']. Documentation: `02-Modules/M3-Monitoring-Events-and-Alerts`. Tests: TEST-FR-M3-068, TEST-FR-M3-069, TEST-FR-M3-070. Labels: m3, feature, needs-contract-review.

## ISSUE-M4.1.F01 — [M4] Execute Slither against the exact run revision

Purpose: Run static security analysis as part of the same isolated CI execution that builds and tests the selected commit.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-001']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Scan output links to the same run and commit as the container source.
- Failed scan remains visibly distinct from successful zero findings.
- Inject scanner timeout; failed status and Execution error appear.

Figma: ['5266:42791']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-001, TEST-FR-M4-002, TEST-FR-M4-003. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.1.F02 — [M4] Normalize and preserve scan findings and evidence

Purpose: Convert Slither output into structured finding records while keeping scan status separate.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-001']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each reported finding exposes these semantic fields.
- Consumers can distinguish each evidence kind.
- Review/evaluation evidence remains tied to identified run.
- List comparison and individual detail accessible.

Figma: ['5266:42486', '5266:43043', '5562:52438', '5562:52959']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-004, TEST-FR-M4-005, TEST-FR-M4-006, TEST-FR-M4-011. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.2.F01 — [M4] Track findings across scans and expose trends

Purpose: Show whether a finding is new, remains present, or was fixed in a later scan.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-002']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- First successful report records new/first-seen context.
- Repeated report retains first-seen run.
- A successful later scan without the issue marks it Fixed.
- Overview exposes each specified metric/series.

Figma: ['5266:42530', '5266:42621', '5562:52438', '5562:52959']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-007, TEST-FR-M4-008, TEST-FR-M4-009, TEST-FR-M4-010. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.2.F02 — [M4] Inspect findings and acknowledge accepted risk

Purpose: Let authorized readers inspect the source and history of a finding, and PMs record acceptance of its risk.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-002']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Finding read model contains these concepts.
- All named evidence shown without substituting policy text.
- Developer acknowledgement is denied; PM can acknowledge.
- Acknowledging a finding leaves stored Blocked/Review required unchanged.

Figma: ['5266:42530', '5266:42792']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-012, TEST-FR-M4-013, TEST-FR-M4-014, TEST-FR-M4-015. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.3.F01 — [M4] Maintain versioned project release policy

Purpose: Record the release checks governing a project as versioned rules.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-003']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Save creates/preserves versioned project policy.
- Policy/approval access uses approved role model only.

Figma: ['5266:42989']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-016, TEST-FR-M4-047. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.3.F02 — [M4] Evaluate exact run evidence against policy

Purpose: Apply the project policy to a run and retain the resulting gate decision and its reasons.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-003']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Policy evidence matches the requested run commit/test/scan.
- Allowed main-branch run appears in review queue.
- Flag and reason remain visible on review.
- Blocked run excluded and backend deployment denied.
- Result record preserves each named concept.

Figma: ['5531:13238', '5562:52959']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-017, TEST-FR-M4-018, TEST-FR-M4-019, TEST-FR-M4-020, TEST-FR-M4-021. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.4.F01 — [M4] List eligible approval work and review complete evidence

Purpose: Give reviewers a single run-based approval queue and the evidence needed for a human decision.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-004']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All decision records reference run; no Release Candidate lifecycle introduced.
- Named filters operate on eligible run set.
- Review evidence includes all listed categories.

Figma: ['5266:42486', '5266:43138', '5266:43172', '5531:13238']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-022, TEST-FR-M4-023, TEST-FR-M4-024. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.4.F02 — [M4] Approve or reject a run

Purpose: Record a PM decision on a validated run and make its approval result available to deployment.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-004']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- No-note approval succeeds and remains attributable.
- Empty-reason rejection fails validation.
- Rejected run denied for a deployment request.
- Org-only or Developer decision request denied.
- Org-only actor cannot approve without PM project role.

Figma: ['5266:43172', '5266:43289', '5266:43323']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-025, TEST-FR-M4-026, TEST-FR-M4-027, TEST-FR-M4-033, TEST-FR-M4-046. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.4.F03 — [M4] Enforce the single run decision and the self-approval option

Purpose: Enforce one decision per run, the project's self-approval option and the run-approver list, without double counting. (Updated Dec 2026 — RC-03, E-0155; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-004']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A project can require more than one approval.
- Replayed approval does not increment count again.
- Initiating PM is always denied; a different authorized PM must approve.
- New project default false unless explicit decision changes baseline.
- Self-approval attempts are denied; record actual approval decisions in shared audit.

Figma: ['5266:43138', '5266:43172', '5266:43289']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-028, TEST-FR-M4-029, TEST-FR-M4-030, TEST-FR-M4-031, TEST-FR-M4-032. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.5.F01 — [M4] Write governance audit evidence through the shared service

Purpose: Make sensitive governance decisions traceable in one platform audit log.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-005']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each required event invokes M5 audit service.
- Denied decision produces attributable evidence.
- M4 events written to platform audit storage.

Figma: ['5266:43356', '5266:43404']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-034, TEST-FR-M4-035, TEST-FR-M4-040. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.5.F02 — [M4] Publish governance notification events

Purpose: Inform reviewers and run authors when governance work is ready or decided.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-005']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Recipients resolve to project PMs.
- Author receives decision event.
- No separate M4 inbox/notification table.

Figma: []. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-041, TEST-FR-M4-042, TEST-FR-M4-043. Labels: m4, feature, needs-contract-review.

## ISSUE-M4.5.F03 — [M4] Expose governance gate and reject unsafe bypasses

Purpose: Provide the run policy and approval truth consumed by deployment and enforce governance denials.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M4-005']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Remove required evidence; no signing allowed.
- Direct request bypassing UI is denied.
- Unapproved runs denied on every target; auto-approved runs deploy to Local only; Sepolia needs a human approval. (Updated Dec 2026 — RC-09, E-0225; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))
- M1 and M2 consume M4-owned evidence through agreed contracts.
- Gate read is part of pre-sign recheck.
- Run policy/approval remain independent from immutable artifact kind.

Figma: ['5266:43404']. Documentation: `02-Modules/M4-Security-and-Governance`. Tests: TEST-FR-M4-036, TEST-FR-M4-037, TEST-FR-M4-038, TEST-FR-M4-039, TEST-FR-M4-044, TEST-FR-M4-045. Labels: m4, feature, needs-contract-review.

## ISSUE-M5.1.F01 — [M5] Public product pages

Purpose: Explain ChainOps and provide account entry.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-001']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All four specified public pages are available; account entry actions reach the appropriate account capability.
- Provide Homepage, Workflow, Security and Documentation pages.
- Provide Get Started and Sign in account entry actions.

Figma: ['5266:40943', '5266:46026', '5266:46059', '5266:46093']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-001, TEST-FR-M5-021, TEST-FR-M5-022. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.2.F01 — [M5] Create account

Purpose: Create a validated individual identity.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-002']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Duplicate email is refused.
- Capture full name, unique email, password and terms/privacy acceptance.
- Require a password of at least eight characters containing a number and a symbol.
- Hash the password before saving it.

Figma: ['5266:41144', '5266:41207']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-002, TEST-FR-M5-023, TEST-FR-M5-024, TEST-FR-M5-025. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.2.F02 — [M5] Sign in

Purpose: Authenticate an existing individual.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-003']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Correct credentials authenticate.
- Compare sign-in credentials against the stored password hash.
- Show an error for wrong sign-in credentials.

Figma: ['5266:41080', '5266:45643']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-003, TEST-FR-M5-026, TEST-FR-M5-027. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.2.F03 — [M5] Recover password

Purpose: Recover account access with a scoped single-use link.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-004']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A valid unexpired token supports reset.
- Send a reset link containing a secure, time-limited token to the entered email.
- Allow setting a new password through the valid reset link.
- Invalidate the reset token after it is used.

Figma: ['5266:45691', '5266:45705']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-004, TEST-FR-M5-028, TEST-FR-M5-029, TEST-FR-M5-030. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.2.F04 — [M5] Profile, own account settings and sign out

Purpose: Maintain own identity details and end authenticated access.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-005']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Users can view/edit their own supported details.
- Allow users to view and edit their own account details.
- Provide sign out.

Figma: ['5266:46302']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-005, TEST-FR-M5-031, TEST-FR-M5-032. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.3.F01 — [M5] Create organization

Purpose: Create a distinct organization with an accountable Owner.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-006']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- A successful creation records the creator as Owner.
- Create organization from name, unique slug and team size.
- Make the organization creator its Owner.
- Support organization creation during first-time setup and through organization menu.

Figma: ['5266:41270', '5266:46304']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-006, TEST-FR-M5-033, TEST-FR-M5-034, TEST-FR-M5-035. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.3.F02 — [M5] Select organizations and isolate resources

Purpose: Select an authorized organization without mixing tenant data.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-007', 'IF-M5-013']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Switching organizations shows that organization’s accessible projects.
- Allow one user to belong to several organizations and switch between them.
- Restrict resource visibility to organizations the user belongs to.

Figma: ['5266:41305', '5266:41335', '5266:46303', '5266:46304']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-007, TEST-FR-M5-036, TEST-FR-M5-037. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.3.F03 — [M5] Manage organization details and integration shell

Purpose: Maintain organization identity and expose owned integrations.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-008', 'IF-M1-GITHUB']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Organization Owner/Admin can update details.
- Permit organization Owner/Admin to update organization details.
- Keep Integrations page under M5 and GitHub card under M1.

Figma: ['5266:41413', '5266:45347']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-008, TEST-FR-M5-038, TEST-FR-M5-039. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.4.F01 — [M5] Create project through five-step setup

Purpose: Compose repository, pipeline and membership setup into one project.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-009', 'IF-M1-REPOSITORY', 'IF-M1-PIPELINE', 'IF-M1-FIRST-RUN']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Only authorized organization creators can create projects.
- Permit project creation by organization Owner or Admin.
- Use Details, Repository, Pipeline, Invite members, Review steps.
- Capture name, description and Hardhat framework in project details.
- Use M1-owned repository picker and pipeline settings.
- Invite project members with PM or Developer role.
- After project creation open its dashboard and start the first M1 run.

Figma: ['5266:41305', '5266:41335', '5266:41447', '5266:41488', '5266:41537', '5266:42006', '5266:42048', '5266:46303']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-009, TEST-FR-M5-040, TEST-FR-M5-041, TEST-FR-M5-042, TEST-FR-M5-043, TEST-FR-M5-044, TEST-FR-M5-045. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.4.F02 — [M5] Manage project settings and governance controls

Purpose: Maintain project identity and governance configuration.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-010', 'IF-M5-013']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Self-approval is a per-project option, PM-only, off by default. (Updated Dec 2026 — RC-01, E-0156; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))
- Provide General, Integrations, Governance and Danger zone project settings.
- Governance: run-approver list and self-approval option, PM-only, audited.
- With the option off, the run initiator cannot approve their own run. (Updated Dec 2026 — RC-02, E-0157; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Figma: ['5266:45371', '5266:45450']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-010, TEST-FR-M5-046, TEST-FR-M5-047, TEST-FR-M5-048. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.4.F03 — [M5] Delete project with confirmation

Purpose: Remove project access/configuration through a confirmed operation.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-011']. Readiness: **BLOCKED BY DECISION**.

Acceptance:

- A project is not deleted without confirmation.
- Require confirmation for project deletion.
- Record project deleted in shared audit.

Figma: ['5266:45549', '5266:46308']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-011, TEST-FR-M5-049, TEST-FR-M5-050. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.5.F01 — [M5] Fixed roles and shared backend authorization

Purpose: Provide consistent fixed role and membership checks to every module.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-013']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Custom roles and per-person permissions are not accepted.
- Support only Owner, Admin and Member organization roles.
- Support only PM and Developer project roles.
- Do not provide custom or per-person permissions.
- Do not automatically grant PM rights to organization Owner/Admin.
- Check every permission on the backend.
- Provide roles and membership checks as shared M5 capability to all modules.

Figma: ['5266:41361']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-012, TEST-FR-M5-051, TEST-FR-M5-052, TEST-FR-M5-053, TEST-FR-M5-054, TEST-FR-M5-055, TEST-FR-M5-056. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.5.F02 — [M5] Invite and accept memberships

Purpose: Offer and accept a specific membership grant.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-014']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Pending invitations confer no access.
- Tie each invitation to one email and one role.
- Existing users sign in and accept; new users create an account first.
- Grant access only after invitation acceptance.
- List pending invitations in Team Info.

Figma: ['5266:41361', '5266:41488', '5266:41537', '5266:45295']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-013, TEST-FR-M5-057, TEST-FR-M5-058, TEST-FR-M5-059, TEST-FR-M5-060. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.5.F03 — [M5] Manage members and fixed role assignments

Purpose: Maintain scoped organization and project role assignments.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-015', 'IF-M5-013']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Organization and project role vocabularies remain separate.
- Permit Owner/Admin organization member and role management.
- Permit Owner/Admin/PM project invites and project role assignment per §3 matrix.
- Record member invited and role changed audit events.

Figma: ['5266:41361', '5266:45295']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-014, TEST-FR-M5-061, TEST-FR-M5-062, TEST-FR-M5-063. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.6.F01 — [M5] Aggregate authorized project dashboard

Purpose: Present an authorized current view across module sources.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-016']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All specified dashboard fields are sourced from appropriate owners.
- Display repository, framework, branch and latest release for selected project.
- Display separate build, scan, approval and deploy status.
- Display pending reviews, recent runs with status/duration/date, latest deployment and recent activity.
- Fetch dashboard data from source modules and show only authorized information.

Figma: ['5266:41580']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-015, TEST-FR-M5-064, TEST-FR-M5-065, TEST-FR-M5-066, TEST-FR-M5-067. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.7.F01 — [M5] Route module events to in-app notifications

Purpose: Deliver each specified domain event to its defined recipients.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-017']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each six event categories reaches specified recipients.
- M5 determines recipients of module notification events.
- Use M1 shared PostgreSQL job queue for background notification work.
- Notify pusher/starter when a run fails.
- Notify project PMs of low deployer balance and runs waiting for approval.
- Notify run author of approval/rejection.
- Notify deployer plus PMs of confirmed/failed deployment.
- Notify rule-named members of alerts; default PMs and Developers.
- General notification email is a later phase when a provider is configured.

Figma: []. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-016, TEST-FR-M5-068, TEST-FR-M5-069, TEST-FR-M5-070, TEST-FR-M5-071, TEST-FR-M5-072, TEST-FR-M5-073, TEST-FR-M5-074, TEST-FR-M5-075. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.7.F02 — [M5] Notification bell, popup and inbox

Purpose: Expose unread notifications and authorized resource links.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-018']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Recipient sees only their own inbox records.
- Provide bell unread dot/count, latest-items popup and full notification inbox.
- Provide All and Unread inbox filters and Mark all read.
- Store recipient-specific read/unread status and link each notification to its related page.

Figma: ['5266:41784', '5266:46307']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-017, TEST-FR-M5-076, TEST-FR-M5-077, TEST-FR-M5-078. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.8.F01 — [M5] Record shared cross-module audit events

Purpose: Record cross-module actions through one attributable audit capability.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-019']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- All listed event categories use the same audit storage.
- Provide recordAudit(actor, action, resource, project, details) to every module.
- Use one audit_events table; no separate per-module audit tables.
- Store all §10.3 audit action categories.

Figma: []. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-018, TEST-FR-M5-079, TEST-FR-M5-080, TEST-FR-M5-081. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.8.F02 — [M5] Search audit trail and follow evidence

Purpose: Find authorized audit evidence by actor, action, project and date.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-020']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Developer cannot read audit by directly calling backend.
- Provide audit search and actor/event/project/date filters.
- Link audit records to their related resources.
- Restrict audit reading to roles granted by §3.

Figma: ['5266:43356']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-019, TEST-FR-M5-082, TEST-FR-M5-083, TEST-FR-M5-084. Labels: m5, feature, needs-contract-review.

## ISSUE-M5.9.F01 — [M5] Compose and export release evidence report

Purpose: Assemble and export one release’s evidence chain.

Scope: Implement the source-confirmed feature behavior, data/authorization/evidence contracts and observed UI where consistent; resolve linked decisions before blocked behavior

Dependencies/contracts: ['IF-M5-021']. Readiness: **PARTIALLY DEFINED**.

Acceptance:

- Each specified lifecycle step links to its actual evidence.
- Provide one report per release linking commit, build, tests, scan, policy, approval, transaction, Registry and monitoring health.
- Link report steps to underlying evidence.
- Allow report export.
- Make report reachable from audit trail, deployment record and contract page.

Figma: ['5266:43404', '5993:618']. Documentation: `02-Modules/M5-Platform-and-Access`. Tests: TEST-FR-M5-020, TEST-FR-M5-085, TEST-FR-M5-086, TEST-FR-M5-087, TEST-FR-M5-088. Labels: m5, feature, needs-contract-review.
