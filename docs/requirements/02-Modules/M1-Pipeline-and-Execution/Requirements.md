# M1 requirements ledger

**SPEC-CONFIRMED.** IDs refer to explicit obligations; detailed executable contracts and numerical limits remain unresolved. The consolidated CSV/JSON records acceptance implications and source pages.

| Requirement | Feature | Statement | Source |
|---|---|---|---|
| FR-M1-001 | M1.1.F01 | GitHub App connection is once per organization and managed by Org Owner/Admin. | §2; 5.1, pp. 2, 5 |
| FR-M1-002 | M1.1.F01 | Project repository step shows Install GitHub App when no organization connection exists. | §2; 5.1, pp. 2, 5 |
| FR-M1-003 | M1.1.F01 | GitHub selects account/organization and all or selected repositories; installation ID is stored against ChainOps organization. | §2; 5.1, pp. 2, 5 |
| FR-M1-004 | M1.1.F01 | Do not store GitHub passwords or personal access tokens. | §2; 5.1, pp. 2, 5 |
| FR-M1-005 | M1.1.F01 | Each ChainOps install has its own GitHub App using manifest setup; localhost webhooks use smee.io or ngrok. | §2; 5.1, pp. 2, 5 |
| FR-M1-006 | M1.1.F01 | All repositories receive pushes through the single App webhook, not per-repository webhook setup. | §2; 5.1, pp. 2, 5 |
| FR-M1-007 | M1.1.F01 | Configure on GitHub/Manage GitHub connection grants missing repository access and returns with repository listed. | §2; 5.1, pp. 2, 5 |
| FR-M1-008 | M1.1.F02 | Project repository picker lists accessible repositories and does not offer a creation-time branch picker. | §5.1; 9.4; 12, pp. 5, 17, 23 |
| FR-M1-009 | M1.1.F02 | Repository default branch comes from GitHub. | §5.1; 9.4; 12, pp. 5, 17, 23 |
| FR-M1-010 | M1.1.F02 | Persist repository metadata only: GitHub ID, owner/name/default branch, never a retained source-code copy. | §5.1; 9.4; 12, pp. 5, 17, 23 |
| FR-M1-011 | M1.1.F02 | Repository tracking by GitHub ID survives a rename. | §5.1; 9.4; 12, pp. 5, 17, 23 |
| FR-M1-012 | M1.1.F02 | App uninstall or repository removal makes project Disconnected, shows Reconnect and stops push-triggered runs. | §5.1; 9.4; 12, pp. 5, 17, 23 |
| FR-M1-013 | M1.2.F01 | Expose root directory, Node version, install/build/test commands and triggers in creation Pipeline step and Build Configuration. | §5.2, pp. 5, 6 |
| FR-M1-014 | M1.2.F01 | Defaults are ./, 20 LTS, npm ci, npx hardhat compile, npx hardhat test, push to main and manual runs allowed. | §5.2, pp. 5, 6 |
| FR-M1-015 | M1.2.F01 | Every configuration save creates a new version. | §5.2, pp. 5, 6 |
| FR-M1-016 | M1.2.F01 | Each run records the config version used; a running run retains its version. | §5.2, pp. 5, 6 |
| FR-M1-017 | M1.2.F02 | Build secrets are injected into run container and masked in logs. | §5.2; 5.6; 11, pp. 6, 7, 21 |
| FR-M1-018 | M1.2.F02 | Deployer keys are never given to a pipeline run. | §5.2; 5.6; 11, pp. 6, 7, 21 |
| FR-M1-019 | M1.2.F02 | Environment Variables contains build-only variables with masked values; RPC URLs and keys belong to environments. | §5.2; 5.6; 11, pp. 6, 7, 21 |
| FR-M1-020 | M1.2.F02 | Secret environment variable values are encrypted in the preliminary logical model. | §5.2; 5.6; 11, pp. 6, 7, 21 |
| FR-M1-021 | M1.3.F01 | Project creation immediately starts first run on latest commit of main. | §4; 5.3; 9.4, pp. 4, 6, 17 |
| FR-M1-022 | M1.3.F01 | First run is recorded as Manual by the creator. | §4; 5.3; 9.4, pp. 4, 6, 17 |
| FR-M1-023 | M1.3.F02 | Verify webhook signature with webhook secret; invalid signature rejects delivery and creates no run. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-024 | M1.3.F02 | Ignore repeated delivery IDs. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-025 | M1.3.F02 | Ignore branches not configured as triggers. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-026 | M1.3.F02 | Valid relevant push creates run for exact head commit and answers GitHub in seconds. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-027 | M1.3.F02 | Every webhook delivery is listed in Recent webhook events. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-028 | M1.3.F02 | Several pushes produce one run each, waiting one at a time per project. | §5.1; 5.3, pp. 5, 6 |
| FR-M1-029 | M1.3.F03 | PM/Developer can start manual runs by choosing branch and commit then Start run. | §3; 5.3, pp. 3, 6 |
| FR-M1-030 | M1.3.F03 | Manual runs are marked Manual with starter identity. | §3; 5.3, pp. 3, 6 |
| FR-M1-031 | M1.3.F03 | Backend checks all project permissions rather than relying on hidden controls. | §3; 5.3, pp. 3, 6 |
| FR-M1-032 | M1.4.F01 | Worker changes Queued to Running and uses fresh container preinstalled with Node, Hardhat and Slither. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-033 | M1.4.F01 | Nothing is kept between pipeline runs. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-034 | M1.4.F01 | Checkout fetches exact commit using short-lived GitHub App token. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-035 | M1.4.F01 | Build installs dependencies, compiles with Hardhat and records compiler/tool versions and artifacts. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-036 | M1.4.F01 | Tests record passed and failed counts. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-037 | M1.4.F01 | M4 Slither runs against exact commit inside same run container. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-038 | M1.4.F01 | M4 policy returns Allowed, Review required or Blocked. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-039 | M1.4.F01 | Cleanup deletes container on pass, fail, cancel or timeout. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-040 | M1.4.F01 | Failed stage skips subsequent ordinary stages while Cleanup still runs. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-041 | M1.4.F01 | Time, CPU and memory limits apply; exceeding them ends Execution error. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-042 | M1.4.F01 | Slither failure/timeout is scan failure and run Execution error, never an empty clean finding result. | §5.4; 8.1, pp. 6, 7, 15 |
| FR-M1-043 | M1.4.F02 | Run detail updates live with stage status, secret-masked log and elapsed time. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-044 | M1.4.F02 | Run outcomes are Passed, Policy blocked, Compile failed, Test failed, Cancelled and Execution error. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-045 | M1.4.F02 | Outcome is set once and never changed. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-046 | M1.4.F02 | No run can remain Running forever. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-047 | M1.4.F02 | Persist commit, branch, author, trigger, config version, each stage status/timing/log, test counts, tool versions, artifacts and total duration. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-048 | M1.4.F02 | Runs are never edited or deleted. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-049 | M1.4.F02 | Execution outcome, policy result and run approval remain independent attributes. | §5.4; 10.1; 11, pp. 7, 18, 21 |
| FR-M1-050 | M1.4.F03 | PM/Developer can cancel a Queued or Running run. | §3; 5.4, pp. 3, 7 |
| FR-M1-051 | M1.4.F03 | Re-run creates new run/new number on same commit. | §3; 5.4, pp. 3, 7 |
| FR-M1-052 | M1.5.F01 | One artifact per contract per run contains name/source/ABI/creation bytecode/deployed bytecode/compiler metadata/size/SHA-256. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-053 | M1.5.F01 | Copy artifacts to ChainOps file storage before Cleanup; DB retains details and fingerprint. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-054 | M1.5.F01 | Saved artifacts never change. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-055 | M1.5.F01 | Classify artifacts Deployable or Test only; Test only mocks never deploy. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-056 | M1.5.F01 | M4 reviews artifacts; M2 deploys and rechecks fingerprints; Registry retains them; M3 decodes with their ABI. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-057 | M1.5.F01 | Approval/deployability belong to run; no Release Candidate or artifact lifecycle is introduced. | §5.5; 10.1; 11, pp. 7, 19, 21 |
| FR-M1-058 | M1.5.F02 | Show artifacts in run Artifacts tab and Build Artifacts Overview, All artifacts and Artifact detail. | §5.5, pp. 7 |
| FR-M1-059 | M1.6.F01 | Environment fields include name, Local Hardhat/Sepolia network, filled chain ID, secret RPC URL, explorer, confirmations, deploy rule and the monitoring options "Start a watcher for contracts deployed here" (default on) and "Also watch contracts added manually" (default off). (Updated Dec 2026 — RC-10/RC-11, E-0230; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §2; 5.6; 10.1; 11, pp. 2, 7, 19, 21 |
| FR-M1-060 | M1.6.F01 | Local Hardhat requires 1 confirmation and Sepolia requires 2 confirmations. Run approval is a Pipeline Run-level requirement common to both targets (automatic approval allowed for Local only, BR-022); the environment deploy rule is separate target eligibility and is shown as a read-only Deployment rules summary (DEC-M1-020). (Updated Dec 2026 — RC-10/RC-04, E-0229; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) | §2; 5.6; 10.1; 11, pp. 2, 7, 19, 21 |
| FR-M1-061 | M1.6.F01 | Local Hardhat is stack node at http://hardhat-node:8545 in both installation models. | §2; 5.6; 10.1; 11, pp. 2, 7, 19, 21 |
| FR-M1-062 | M1.6.F01 | Environment RPC URL is encrypted in preliminary data model. | §2; 5.6; 10.1; 11, pp. 2, 7, 19, 21 |
| FR-M1-063 | M1.6.F01 | Expose Test connection for environments. | §2; 5.6; 10.1; 11, pp. 2, 7, 19, 21 |
| FR-M1-064 | M1.6.F02 | Generate new environment wallet without private-key import; Local Hardhat uses built-in test account. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-065 | M1.6.F02 | Encrypt private key and never show it; show address/balance only. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-066 | M1.6.F02 | Users fund their environment wallets with test ETH now or later; zero balance is allowed. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-067 | M1.6.F02 | Display low-balance warning below 0.02 ETH. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-068 | M1.6.F02 | Expose Replace key action. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-069 | M1.6.F02 | Deployer-balance-low notification is delivered through M5 to project PMs. | §2; 5.6; 10.4; 12, pp. 2, 7, 20, 22, 23 |
| FR-M1-070 | M1.6.F03 | signTransaction(environmentId, tx) may be called only by M2 deployment worker. | §5.6; 6.3; 10.2, pp. 7, 8, 9, 19 |
| FR-M1-071 | M1.6.F03 | Private key never leaves M1 and is decrypted only inside signer. | §5.6; 6.3; 10.2, pp. 7, 8, 9, 19 |
| FR-M1-072 | M1.7.F01 | Long background work uses PostgreSQL queue without an extra queue service. | §2; 5.7; 10.2; 11; 12, pp. 2, 8, 19, 21, 22 |
| FR-M1-073 | M1.7.F01 | Use pg-boss if backend Node.js, otherwise a jobs table and worker loop. | §2; 5.7; 10.2; 11; 12, pp. 2, 8, 19, 21, 22 |
| FR-M1-074 | M1.7.F01 | Queue supports pipelines, orphan cleanup, M2 deploy submit/confirm, M3 watcher polling/alert checks and M5 notifications. | §2; 5.7; 10.2; 11; 12, pp. 2, 8, 19, 21, 22 |
| FR-M1-075 | M1.7.F01 | Retry temporary failures, use leases to reclaim crashed jobs and unique job keys to prevent duplicate runs/deployments. | §2; 5.7; 10.2; 11; 12, pp. 2, 8, 19, 21, 22 |
| FR-M1-076 | M1.7.F02 | Orphan-container cleanup is supported through shared job queue and run lifetime remains bounded. | §5.4; 5.7, pp. 7, 8 |
| FR-M1-077 | M1.1.F01 | Write GitHub connected or disconnected audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-078 | M1.2.F01 | Write Pipeline config changed audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-079 | M1.3.F03 | Write Run started manually audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-080 | M1.4.F03 | Write Run cancelled audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-081 | M1.6.F01 | Write Environment created or changed audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-082 | M1.6.F02 | Write Key replaced audit event through M5 shared recordAudit. | §10.3, pp. 19 |
| FR-M1-083 | M1.4.F02 | Send Run failed notification event to M5 for person who pushed or started run. | §10.4, pp. 20 |
