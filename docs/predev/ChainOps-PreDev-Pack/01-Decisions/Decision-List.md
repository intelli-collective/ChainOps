# Decision List — all IMP items

Generated 2 Dec 2026 from the four Phase 1 discovery files. Status values: **Proposed** (recommendation, awaiting Gate 1) · **Owner** (in the Gate 1 questions) · **Deferred** (LATER backlog). After Gate 1, accepted items get `Accepted (ADR-…)`.

| Totals | Count |
|---|---|
| NOW, needs owner (merged into OQ-01…OQ-40) | 51 |
| NOW, routine (proceeding unless the owner objects) | 164 |
| LATER (module backlogs) | 90 |
| **Total** | **305** |

## Platform (IMP-X)

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-X-001 | Monorepo layout: which apps and packages, and where does each module's code live? | NOW | Proposed | routine |
| IMP-X-002 | Package manager, workspace tool and dependency pinning | NOW | Proposed | routine |
| IMP-X-003 | Node.js version for web, api and worker | NOW | Proposed | routine |
| IMP-X-004 | TypeScript version, strictness and module format | NOW | Proposed | routine |
| IMP-X-005 | Lint, format and module-boundary enforcement | NOW | Proposed | routine |
| IMP-X-006 | Commit hooks and PR-title check | NOW | Proposed | routine |
| IMP-X-007 | Shared-contract change rule and CODEOWNERS | NOW | Proposed | routine |
| IMP-X-008 | Configuration of the run-sandbox image inside the repo (location only) | NOW | Proposed | routine |
| IMP-X-009 | Backend framework ADR: confirm NestJS? | NOW | Owner | OQ-01 |
| IMP-X-010 | How M1–M5 map to Nest modules, and the folder convention inside a module | NOW | Proposed | routine |
| IMP-X-011 | Cross-module calls: exported service interfaces only | NOW | Proposed | routine |
| IMP-X-012 | Standard request pipeline: guards, pipes, filters, interceptors; default deny | NOW | Proposed | routine |
| IMP-X-013 | DTO validation library | NOW | Proposed | routine |
| IMP-X-014 | The worker process: same codebase, separate entry point | NOW | Proposed | routine |
| IMP-X-015 | Frontend framework ADR: confirm Next.js? | NOW | Owner | OQ-02 |
| IMP-X-016 | App Router route layout (from the Finalized sidebar) | NOW | Proposed | routine |
| IMP-X-017 | How the browser calls the API (same origin vs CORS) and cookie implications | NOW | Proposed | routine |
| IMP-X-018 | Live-update transport convention (polling first) and its database cost | NOW | Proposed | routine |
| IMP-X-019 | ORM and migration tool | NOW | Owner | OQ-03 |
| IMP-X-020 | Migration ownership, ordering and naming across modules | NOW | Proposed | routine |
| IMP-X-021 | PostgreSQL schemas per module, and database naming conventions | NOW | Proposed | routine |
| IMP-X-022 | ID format | NOW | Proposed | routine |
| IMP-X-023 | Timestamps and time handling | NOW | Proposed | routine |
| IMP-X-024 | Archive flag versus soft delete | NOW | Proposed | routine |
| IMP-X-025 | Chain numbers: wei, gas, fees, block numbers in DB, code and JSON | NOW | Proposed | routine |
| IMP-X-026 | Chain identifiers: chain IDs, addresses, hashes, bytes | NOW | Proposed | routine |
| IMP-X-027 | Hosted database placement versus the Neon Free compute budget | NOW | Owner | OQ-04 |
| IMP-X-028 | Neon connection endpoints, pool sizes and cold-start tolerance | NOW | Proposed | routine |
| IMP-X-029 | Local development, CI and self-host database | NOW | Proposed | routine |
| IMP-X-030 | API URL prefix and versioning (gap G-13) | NOW | Proposed | routine |
| IMP-X-031 | Resource naming, org/project scoping in paths, JSON casing | NOW | Proposed | routine |
| IMP-X-032 | Error format and shared error-code catalogue | NOW | Proposed | routine |
| IMP-X-033 | Pagination, filtering and sorting | NOW | Proposed | routine |
| IMP-X-034 | Idempotency-Key header semantics | NOW | Proposed | routine |
| IMP-X-035 | Rate limiting | NOW | Proposed | routine |
| IMP-X-036 | OpenAPI generation and a typed client shared with the frontend | NOW | Proposed | routine |
| IMP-X-037 | pg-boss setup: schema, instances per process, startup and graceful shutdown | NOW | Proposed | routine |
| IMP-X-038 | pg-boss polling and maintenance values (deliberate, per DB profile) | NOW | Proposed | routine |
| IMP-X-039 | Queue naming and job payload convention | NOW | Proposed | routine |
| IMP-X-040 | Retry, backoff, expiry, retention and dead-letter defaults | NOW | Proposed | routine |
| IMP-X-041 | Job-level authorization re-checks | NOW | Proposed | routine |
| IMP-X-042 | Transactional outbox for audit, notifications and cross-module events | NOW | Proposed | routine |
| IMP-X-043 | Correlation IDs end to end | NOW | Proposed | routine |
| IMP-X-044 | Configuration: env var naming, validation, local vs hosted differences | NOW | Proposed | routine |
| IMP-X-045 | Structured logging and secret masking | NOW | Proposed | routine |
| IMP-X-046 | Health, readiness and basic metrics without keeping Neon awake | NOW | Proposed | routine |
| IMP-X-047 | Test tools (unit, integration, E2E, chain) | NOW | Proposed | routine |
| IMP-X-048 | Seed data and test fixtures | NOW | Proposed | routine |
| IMP-X-049 | Acceptance criteria → tests, and coverage expectations | NOW | Proposed | routine |
| IMP-X-050 | CI on GitHub Actions and required checks | NOW | Proposed | routine |
| IMP-X-051 | Branch protection settings (detail of the DECIDED workflow) | NOW | Proposed | routine |
| IMP-X-052 | Image registry, multi-arch builds and the unknown VPS CPU architecture | NOW | Proposed | routine |
| IMP-X-053 | Compose files for development and hosting | NOW | Proposed | routine |
| IMP-X-054 | Oracle Always Free idle-instance reclaim: does it affect ChainOps? | NOW | Owner | OQ-06 |
| IMP-X-055 | Reverse proxy, TLS and domain on the VPS | NOW | Proposed | routine |
| IMP-X-056 | Backups and restore (database, artifacts/logs, encryption key) | NOW | Proposed | routine |
| IMP-X-057 | Artifact and log storage backend, and retention | NOW | Owner | OQ-09 |
| IMP-X-058 | Open-source licence (DEC-SYS-001) | NOW | Owner | OQ-07 |

## Shared data (IMP-D)

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-D-001 | Shared enums and state names: one catalogue with exact S-REQ names | NOW | Proposed | routine |
| IMP-D-002 | Common conventions for shared tables (tenant scope, actors, immutability) | NOW | Proposed | routine |
| IMP-D-003 | users, credentials/sessions, password_reset_tokens | NOW | Proposed | routine |
| IMP-D-004 | organizations and organization_members | NOW | Proposed | routine |
| IMP-D-005 | invitations | NOW | Proposed | routine |
| IMP-D-006 | projects (self-approval flag, archive state, approval-count meaning) | NOW | Proposed | routine |
| IMP-D-007 | project_members and the project run-approver list | NOW | Proposed | routine |
| IMP-D-008 | github_installations, repositories (and webhook_deliveries) | NOW | Proposed | routine |
| IMP-D-009 | pipeline_configs (versioned configuration) | NOW | Proposed | routine |
| IMP-D-010 | pipeline_runs (identity, outcome and governance dimensions) | NOW | Proposed | routine |
| IMP-D-011 | pipeline_stages | NOW | Proposed | routine |
| IMP-D-012 | artifacts | NOW | Proposed | routine |
| IMP-D-013 | environments and deployer_wallets (public part) | NOW | Proposed | routine |
| IMP-D-014 | environment_variables (build variables) | LATER | Deferred | backlog |
| IMP-D-015 | security_scans and findings (shared reads) | NOW | Proposed | routine |
| IMP-D-016 | release_policies (policy versions) | NOW | Proposed | routine |
| IMP-D-017 | policy_results (policy evaluations) | NOW | Proposed | routine |
| IMP-D-018 | run approvals (decision log) and the run governance state | NOW | Owner | OQ-20 |
| IMP-D-019 | deployments (attempts) and transactions | NOW | Proposed | routine |
| IMP-D-020 | registry_entries (Contract Registry) | NOW | Proposed | routine |
| IMP-D-021 | Monitoring shared parts: monitored-contract link, watcher status read model, alerts → notifications | NOW | Proposed | routine |
| IMP-D-022 | audit_events | NOW | Proposed | routine |
| IMP-D-023 | notifications | NOW | Proposed | routine |
| IMP-D-024 | Outbox and idempotency records | NOW | Proposed | routine |
| IMP-D-025 | pg-boss's own schema | NOW | Proposed | routine |

## Contracts (IMP-C)

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-C-001 | What is the default way one module talks to another: in-process call, pg-boss job, or domain event? | NOW | Proposed | routine |
| IMP-C-002 | How is one database transaction shared across module boundaries? | NOW | Proposed | routine |
| IMP-C-003 | What do in-process cross-module calls return on failure: thrown typed errors or result objects? | NOW | Proposed | routine |
| IMP-C-004 | How does the current user / org / project context and the actor travel through calls and jobs? | NOW | Proposed | routine |
| IMP-C-005 | What is the shape of the M5 permission service, and where do domain conditions live? | NOW | Proposed | routine |
| IMP-C-006 | Who stores and who evaluates the run-approver list, self-approval option and "Require human approval"? | NOW | Proposed | routine |
| IMP-C-007 | How is "archived project = read-only" enforced in every module without five copies of the check? | NOW | Proposed | routine |
| IMP-C-008 | Where are the organization rules (BR-024) and the Owner/Admin "Yes*" scope enforced? | NOW | Owner | OQ-19 |
| IMP-C-009 | When must a background job re-check permission, and against which actor? | NOW | Proposed | routine |
| IMP-C-010 | Is the audit write part of the business transaction? | NOW | Proposed | routine |
| IMP-C-011 | What is the audit event envelope? | NOW | Proposed | routine |
| IMP-C-012 | How are refused actions audited (unauthorized approval, self-approval denied)? | NOW | Proposed | routine |
| IMP-C-013 | Audit event catalogue (producer, trigger, payload) and gaps | NOW | Owner | OQ-38 |
| IMP-C-014 | Notification API: how do producers publish, and who resolves recipients? | NOW | Proposed | routine |
| IMP-C-015 | Notification event catalogue (producer, trigger, recipients, payload) and gaps | NOW | Owner | OQ-39 |
| IMP-C-016 | How is "the person who pushed" / "the run's author" mapped to a ChainOps user? | NOW | Owner | OQ-28 |
| IMP-C-017 | DEC-M1-004: is the M4 Slither/Policy stage a direct call or an awaited job? | NOW | Proposed | routine |
| IMP-C-018 | How does M4 code get Slither executed inside the run's container without M4 controlling Docker? | NOW | Proposed | routine |
| IMP-C-019 | What run evidence does M1 give M4 for the Slither and Policy stages, and how does M4 read it later? | NOW | Proposed | routine |
| IMP-C-020 | What do the stages return to M1, how does M1 map them to run outcomes, and what happens if a stage is called twice? | NOW | Proposed | routine |
| IMP-C-021 | Does M1's run record store `policy_result` and `approval_status` copies? | NOW | Proposed | routine |
| IMP-C-022 | When and by whom is the run's approval entry created, including automatic Local approval? | NOW | Owner | OQ-20 |
| IMP-C-023 | Approval decision command: rules, concurrency, idempotency, errors | NOW | Owner | OQ-20 |
| IMP-C-024 | Deployment-gate query: "is run R approved, by which source, deployable to environment E?" | NOW | Proposed | routine |
| IMP-C-025 | Pending-run reevaluation on policy save: sync or job, and what happens to the run outcome? | NOW | Owner | OQ-21 |
| IMP-C-026 | `signTransaction(environmentId, tx)`: exact parameters, result and errors | NOW | Proposed | routine |
| IMP-C-027 | In one codebase, how do we make sure only M2's deployment worker can call the signer? | NOW | Proposed | routine |
| IMP-C-028 | Which artifact and fingerprint checks happen in M2 and which in the M1 signer? | NOW | Proposed | routine |
| IMP-C-029 | Nonce: who allocates it, and how are submissions serialized per wallet (DEC-M2-003 boundary)? | NOW | Proposed | routine |
| IMP-C-030 | Queue ownership: who creates queues, how are cross-module jobs named, and who handles them? | NOW | Proposed | routine |
| IMP-C-031 | M2 → M3 registered-deployment handoff: payload, idempotency, environment setting | NOW | Proposed | routine |
| IMP-C-032 | Watcher-state reads for M2 screens, dashboard and release report | NOW | Proposed | routine |
| IMP-C-033 | Environment and wallet reads for M2/M3 (never secrets to the browser) | NOW | Proposed | routine |
| IMP-C-034 | Who decrypts the RPC URL when M2/M3 make RPC calls? | NOW | Proposed | routine |
| IMP-C-035 | Artifact read API for M2, M3, M4, M5 | NOW | Proposed | routine |
| IMP-C-036 | Archive and restore orchestration, and which module enforces what | NOW | Proposed | routine |
| IMP-C-037 | Organization deletion and ownership transfer: cross-module effects | NOW | Owner | OQ-25 |
| IMP-C-038 | Member removal, role change and the run-approver list | NOW | Proposed | routine |
| IMP-C-039 | Project creation wizard atomicity (M5 shell → M1 repo link/pipeline config → first run) | NOW | Proposed | routine |
| IMP-C-040 | GitHub installation/repository status (Disconnected) for M5 settings and dashboard | NOW | Proposed | routine |
| IMP-C-041 | Dashboard (M5.6) aggregate reads | NOW | Proposed | routine |
| IMP-C-042 | Release report (M5.9) evidence reads and release identity | NOW | Proposed | routine |
| IMP-C-043 | Frontend ↔ backend: shared API client, types and error display contract | NOW | Proposed | routine |
| IMP-C-044 | Contract package and the "both owners approve" change rule | NOW | Owner | OQ-40 |
| IMP-C-045 | S-REQ proposed contracts that conflict with the 30 Nov–2 Dec decisions (must be marked superseded before agents read them) | NOW | Proposed | routine |

## Security (IMP-S)

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-S-001 | Runner image: base image, pinned toolchain, and which Node versions a run can choose | NOW | Owner | OQ-14 |
| IMP-S-002 | solc handling: no run-time compiler downloads where possible, and arm64 | NOW | Proposed | routine |
| IMP-S-003 | Runner image build, multi-arch and update policy | NOW | Proposed | routine |
| IMP-S-004 | How the worker controls Docker on a laptop (Docker Desktop / Docker Engine) | NOW | Proposed | routine |
| IMP-S-005 | How the worker controls Docker on the hosted VPS without becoming a host-root hole | NOW | Owner | OQ-11 |
| IMP-S-006 | Run container hardening baseline (the container spec) | NOW | Proposed | routine |
| IMP-S-007 | Resource and time limits: starting values for the spike (DEC-M1-002) | NOW | Owner | OQ-13 |
| IMP-S-008 | Stage execution model inside "one run container" | NOW | Proposed | routine |
| IMP-S-009 | Network policy per stage | NOW | Owner | OQ-12 |
| IMP-S-010 | Blocked destinations: platform services, hardhat-node, private ranges, cloud metadata | NOW | Proposed | routine |
| IMP-S-011 | Checkout mechanics: token scope, lifetime, exact SHA, keeping the token out of the container | NOW | Proposed | routine |
| IMP-S-012 | Build-secret injection and log masking | NOW | Proposed | routine |
| IMP-S-013 | Log capture, ANSI handling, labels, cancel/timeout kill sequence and orphan sweeper | NOW | Proposed | routine |
| IMP-S-014 | Artifact extraction: timing, size and path safety | NOW | Proposed | routine |
| IMP-S-015 | Hosted public instance: who can sign up and abuse limits | NOW | Owner | OQ-10 |
| IMP-S-016 | Key hierarchy and who can decrypt where (DEC-M1-006) | NOW | Owner | OQ-15 |
| IMP-S-017 | Encryption algorithm, format, AAD, versioning and rotation | NOW | Proposed | routine |
| IMP-S-018 | What is encrypted, and the plaintext rules | NOW | Proposed | routine |
| IMP-S-019 | Deployer key generation, plaintext lifetime, and the blockchain-library dependency | NOW | Owner | OQ-08 |
| IMP-S-020 | Key replacement while deployments are in flight (DEC-M1-018) | NOW | Owner | OQ-29 |
| IMP-S-021 | Signer boundary: making "only the M2 deployment worker" real inside one codebase | NOW | Proposed | routine |
| IMP-S-022 | Checks inside the signer right before signing, refusal cases and audit | NOW | Proposed | routine |
| IMP-S-023 | Persist the signed transaction before broadcast (tie to DEC-M2-003) | NOW | Proposed | routine |
| IMP-S-024 | Setup and the manifest flow: who may run it, and where the App secrets live | NOW | Owner | OQ-16 |
| IMP-S-025 | Verifying the installation callback (spoofed `installation_id`) | NOW | Proposed | routine |
| IMP-S-026 | Webhook signature verification on the raw body | NOW | Proposed | routine |
| IMP-S-027 | Delivery dedup, replay window and retention | NOW | Proposed | routine |
| IMP-S-028 | Installation token caching | NOW | Proposed | routine |
| IMP-S-029 | Session model (DEC-M5-004) | NOW | Owner | OQ-17 |
| IMP-S-030 | Cookie flags and same-origin topology | NOW | Proposed | routine |
| IMP-S-031 | CSRF protection | NOW | Proposed | routine |
| IMP-S-032 | Password hashing parameters and library | NOW | Proposed | routine |
| IMP-S-033 | Login rate limiting and lockout without Redis | NOW | Proposed | routine |
| IMP-S-034 | Password-reset tokens | NOW | Proposed | routine |
| IMP-S-035 | Email transport on free resources (DEC-M5-005) | NOW | Owner | OQ-18 |
| IMP-S-036 | Session revocation, email verification and invitation acceptance | NOW | Owner | OQ-10 |
| IMP-S-037 | One permission service and guard for API and workers, default-deny | NOW | Proposed | routine |
| IMP-S-038 | Project scoping on every query | NOW | Proposed | routine |
| IMP-S-039 | Org Owner/Admin "Yes*" scope (DEC-M5-001) | NOW | Owner | OQ-19 |
| IMP-S-040 | Append-only audit enforcement | NOW | Proposed | routine |
| IMP-S-041 | What is never logged, and redaction | NOW | Proposed | routine |
| IMP-S-042 | ABIs, artifacts and constructor arguments | NOW | Proposed | routine |
| IMP-S-043 | Repository files and Slither output | NOW | Proposed | routine |
| IMP-S-044 | CSV export, Markdown/HTML, logs and link rendering, security headers | NOW | Proposed | routine |
| IMP-S-045 | SSRF through user-supplied RPC URLs | NOW | Proposed | routine |
| IMP-S-046 | ChainOps's own dependency supply chain | NOW | Proposed | routine |

## M1

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-M1-001 | What are the run execution status and stage status values? | NOW | Proposed | routine |
| IMP-M1-002 | How do policy results and stage failures map to the run outcome? | NOW | Proposed | routine |
| IMP-M1-003 | What outcome does a dependency install failure get? (DEC-M1-003) | NOW | Proposed | routine |
| IMP-M1-004 | When does a queued run bind to its pipeline configuration version? (DEC-M1-012) | NOW | Proposed | routine |
| IMP-M1-005 | What are the run limits, log budget, retry count and artifact retention? (DEC-M1-002) | NOW | Owner | OQ-13 |
| IMP-M1-006 | What exactly does the artifact SHA-256 cover, how is Kind decided, and how long are files kept? (DEC-M1-013) | NOW | Owner | OQ-30 |
| IMP-M1-007 | What happens for repositories whose GitHub default branch isn't `main`? (DEC-M1-009) | NOW | Owner | OQ-27 |
| IMP-M1-008 | How is a run recovered after a worker crash or restart? (DEC-M1-014) | NOW | Proposed | routine |
| IMP-M1-009 | Which outcomes trigger "Run failed", and how is a GitHub pusher matched to a ChainOps user? (DEC-M1-017) | NOW | Owner | OQ-28 |
| IMP-M1-010 | Can a key be replaced while a deployment is pending, and what is kept of old wallets? (DEC-M1-018, DEC-M1-011) | NOW | Owner | OQ-29 |
| IMP-M1-011 | Who manages build variables, and when are their values read? (DEC-M1-015) | NOW | Owner | OQ-31 |
| IMP-M1-012 | What are the connection status values for the GitHub connection, repository and environment, and how is the chain ID checked? | NOW | Proposed | routine |
| LATER-M1-001 | Allowed Node versions and validation of root directory and commands | LATER | Deferred | M1.2.F01, sprint 2 |
| LATER-M1-002 | Feedback when saving a config, and the version-history view | LATER | Deferred | M1.2.F01 UI |
| LATER-M1-003 | Branch and commit lists for the manual run picker | LATER | Deferred | M1.3.F03 |
| LATER-M1-004 | Result values for webhook deliveries and the "Recent webhook events" list | LATER | Deferred | M1.3.F02 |
| LATER-M1-005 | Handling branch-delete and non-push events | LATER | Deferred | M1.3.F02 |
| LATER-M1-006 | How "one run at a time per project" is enforced | LATER | Deferred | M1.3.F02 / M1.4.F01 |
| LATER-M1-007 | Live refresh of run progress on run detail | LATER | Deferred | M1.4.F02 UI |
| LATER-M1-008 | Log storage format, file path and how truncated logs are shown | LATER | Deferred | M1.4.F01 |
| LATER-M1-009 | How often the stale-run check runs | LATER | Deferred | M1.7.F02 |
| LATER-M1-010 | Cancel versus completion race, and which runs can be re-run | LATER | Deferred | M1.4.F03 |
| LATER-M1-011 | Artifact list columns, filters, downloads (JSON, build-info, ABI) and missing-file UX | LATER | Deferred | M1.5.F02 |
| LATER-M1-012 | Where artifact and log files are stored | LATER | Deferred | M1.5.F01, sprint 2 |
| LATER-M1-013 | What "Test connection" checks, its timeout and how its result is shown | LATER | Deferred | M1.6.F01 |
| LATER-M1-014 | How often balances are read and low-balance alerts are repeated | LATER | Deferred | M1.6.F02 |
| LATER-M1-015 | Which environment fields can be edited, RPC URL validation and environment deletion | LATER | Deferred | M1.6.F01 |
| LATER-M1-016 | Run number assignment | LATER | Deferred | M1.3.F01 |
| LATER-M1-017 | GitHub install callback error and cancel screens; tunnel (smee/ngrok) setup guidance | LATER | Deferred | M1.1.F01 |
| LATER-M1-018 | Reconnect flow screens | LATER | Deferred | M1.1.F02 |
| LATER-M1-019 | First run on an empty repository or one without commits | LATER | Deferred | M1.3.F01 |
| LATER-M1-020 | Format for recording tool and compiler versions | LATER | Deferred | M1.4.F01 |
| LATER-M1-021 | Reading test pass/fail counts | LATER | Deferred | M1.4.F01 |
| LATER-M1-022 | Build variable naming and validation; Kind override list | LATER | Deferred | M1.2.F02 / M1.5.F01 |

## M2

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-M2-001 | What is the stored deployment status, and how do Submitted, Pending and Unknown relate? (DEC-M2-001) | NOW | Proposed | routine |
| IMP-M2-002 | When does a request become a deployment attempt, and can an attempt be edited or cancelled? (DEC-M2-009, DEC-M2-012) | NOW | Owner | OQ-32 |
| IMP-M2-003 | How are nonces, signing, sending and crash recovery handled without ever creating a duplicate? (DEC-M2-003) | NOW | Proposed | routine |
| IMP-M2-004 | Who assigns the Registry version, and what is the supersession "family"? (DEC-M2-005) | NOW | Owner | OQ-26 |
| IMP-M2-005 | How is a Local Hardhat reset detected, and which status wins? (DEC-M2-006) | NOW | Proposed | routine |
| IMP-M2-006 | How do M2 screens summarize the six watcher states? (DEC-M2-013) | NOW | Proposed | routine |
| IMP-M2-007 | Where do Registry sync status and Registry lifecycle status live, and when is the M3 handoff sent? | NOW | Proposed | routine |
| IMP-M2-008 | Fee model, gas cap and how "maximum cost" is calculated (DEC-M2-007) | NOW | Proposed | routine |
| LATER-M2-001 | When Pending becomes Unknown, and the reconciliation retry budget (DEC-M2-004) | LATER | Deferred | M2.2.F02 |
| LATER-M2-002 | Filter for eligible runs in the wizard; no draft storage | LATER | Deferred | M2.1.F01 |
| LATER-M2-003 | Constructor form widgets for ABI types and validation messages | LATER | Deferred | M2.1.F02 |
| LATER-M2-004 | Value field for payable constructors | LATER | Deferred | M2.1.F02 |
| LATER-M2-005 | How long an estimate stays valid, and re-estimation in the worker | LATER | Deferred | M2.1.F03 |
| LATER-M2-006 | Copy address feedback, faucet link and Refresh balance errors (GAP-M2-003) | LATER | Deferred | M2.1.F03 |
| LATER-M2-007 | Deployment history filters, sort, pagination and export | LATER | Deferred | M2.3.F01 |
| LATER-M2-008 | Status history of an attempt and display of incomplete evidence | LATER | Deferred | M2.3.F01 |
| LATER-M2-009 | Registry list sort, version labels and actions after a reset | LATER | Deferred | M2.4.F01 |
| LATER-M2-010 | Contract page: event preview size, staleness marker and no-watcher state | LATER | Deferred | M2.4.F02 |
| LATER-M2-011 | ABI copy and download on the contract page | LATER | Deferred | M2.4.F02 |
| LATER-M2-012 | A late receipt that conflicts with an Unknown/Failed attempt, and a reorg after Confirmed | LATER | Deferred | M2.2.F02 |
| LATER-M2-013 | Double-click and duplicate Deploy now requests | LATER | Deferred | M2.2.F01 |
| LATER-M2-014 | Unknown and reconciliation audit and notification | LATER | Deferred | M2.2.F02 |
| LATER-M2-015 | Deployment endpoints and wizard API shape | LATER | Deferred | sprint 2–3 |
| LATER-M2-016 | Showing per-environment eligibility of the selected run | LATER | Deferred | M2.1.F02 |

## M3

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-M3-001 | Watcher poll interval and polling design under the Neon free plan | NOW | Owner | OQ-05 |
| IMP-M3-002 | Watcher state transitions, accepted indexing delay and precedence (DEC-M3-001) | NOW | Proposed | routine |
| IMP-M3-003 | Watcher identity and lifecycle around the Registry: duplicates, start block, Superseded/reset entries, manual watching | NOW | Owner | OQ-33 |
| IMP-M3-004 | One confirmation rule for M2 and M3, and atomic event/checkpoint writes (DEC-M3-003) | NOW | Proposed | routine |
| IMP-M3-005 | How are reorgs detected and corrected? (DEC-M3-004) | NOW | Proposed | routine |
| IMP-M3-006 | Transaction-rule evidence: how transactions are collected, where they are stored and whether internal calls are covered (DEC-M3-006, M3.6.F0 | NOW | Owner | OQ-34 |
| IMP-M3-007 | Alert guards, grouping/dedup, reopen roles and notification frequency (DEC-M3-008, DEC-M3-012) | NOW | Proposed | routine |
| IMP-M3-008 | Where do alternative RPC endpoints live? | NOW | Proposed | routine |
| LATER-M3-001 | Overview metrics: network "last indexed block", 24-hour window, hourly buckets and time zone (DEC-M3-002) | LATER | Deferred | M3.3.F01/F02 |
| LATER-M3-002 | Backoff schedule, failure incident grouping, Retrying→Error and retention (DEC-M3-005) | LATER | Deferred | M3.2.F04, M3.5.F01 |
| LATER-M3-003 | Exact condition semantics: windows, amount units, field match, failed-rate denominator (DEC-M3-007) | LATER | Deferred | M3.6.F02/F03 |
| LATER-M3-004 | Module-private schema: status history, notes, alert↔evidence links, failure details (DEC-M3-009) | LATER | Deferred | M3.7.F03 |
| LATER-M3-005 | Event search, default order, page size and CSV export scope (DEC-M3-013 part) | LATER | Deferred | M3.4.F01 |
| LATER-M3-006 | Supported ABI sources and validation when the ABI is replaced | LATER | Deferred | M3.1.F02 |
| LATER-M3-007 | Effect of changing confirmations; backfill after adding or enabling a subscription | LATER | Deferred | M3.1.F02 |
| LATER-M3-008 | Advanced watcher settings (poll interval, starting block, retry policy) and how saving them works | LATER | Deferred | M3.1.F02 |
| LATER-M3-009 | Test Connection timeout and result; audit of pause/resume | LATER | Deferred | M3.1.F03 |
| LATER-M3-010 | RPC batch size, maximum catch-up range per poll, empty-block progress | LATER | Deferred | M3.2.F01 |
| LATER-M3-011 | Raw log storage, decoded number formatting, display of invalidated evidence | LATER | Deferred | M3.4.F02 |
| LATER-M3-012 | Sorting, search and pagination of the overview, watcher, failure and alert tables; alert time basis | LATER | Deferred | M3.3.F02, M3.5.F02, M3.7.F02 |
| LATER-M3-013 | How rule-named recipients are stored and validated | LATER | Deferred | M3.6.F01 |
| LATER-M3-014 | Effect of editing a rule on existing alerts | LATER | Deferred | M3.6.F01 |
| LATER-M3-015 | Evaluation cadence, watermarks and late data | LATER | Deferred | M3.7.F01 |
| LATER-M3-016 | "Delete rule" and "Create a similar rule" (GAP-M3-009) | LATER | Deferred | post-MVP or M3.6.F01 |
| LATER-M3-017 | Whether the Live toggle preference is saved | LATER | Deferred | M3.4.F01 |
| LATER-M3-018 | Design-sync list for Monitoring screens | LATER | Deferred | M3 UI sprints |
| LATER-M3-019 | Infrastructure/Policy rule categories (GAP-M3-008) | LATER | Deferred | post-MVP only |
| LATER-M3-020 | Removing a watcher: what happens to its data | LATER | Deferred | M3.1.F02 |
| LATER-M3-021 | Monitoring endpoints and the read model for M2/M5 | LATER | Deferred | sprint 3 |

## M4

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-M4-001 | Approval state names, approval source, and what rejecting an auto-approved run does (DEC-M4-011) | NOW | Owner | OQ-20 |
| IMP-M4-002 | How is "one decision per run" enforced under concurrency, reevaluation and archive? | NOW | Proposed | routine |
| IMP-M4-003 | Which policy version applies, how rules combine, and what the default policy is (DEC-M4-004) | NOW | Owner | OQ-22 |
| IMP-M4-004 | Finding severity and scan status values | NOW | Proposed | OQ-22 |
| IMP-M4-005 | Finding identity, presence vs acknowledgement, branch baseline and reappearance (DEC-M4-002, DEC-M4-003) | NOW | Owner | OQ-35 |
| IMP-M4-006 | Is there an independent "Run security scan" outside a pipeline run? (GAP-M4-003) | NOW | Owner | OQ-24 |
| IMP-M4-007 | Minimum test coverage (80%) and fork-test evidence: in scope? (GAP-M4-011) | NOW | Owner | OQ-24 |
| IMP-M4-008 | Do Developers on the run-approver list get "run waiting for approval"? (DEC-M4-012) | NOW | Owner | OQ-23 |
| LATER-M4-001 | Parsing Slither JSON, mapping detector IDs to finding codes (e.g. SLT-001), malformed output | LATER | Deferred | M4.1.F02 |
| LATER-M4-002 | Per-scan observation records (scan ↔ finding) | LATER | Deferred | M4.1.F02 |
| LATER-M4-003 | Security overview metrics: week boundary and time zone | LATER | Deferred | M4.2.F01 |
| LATER-M4-004 | Acknowledge/undo dialog, required note and display | LATER | Deferred | M4.2.F02 |
| LATER-M4-005 | "Changes since last approved run" baseline on the review screen | LATER | Deferred | M4.4.F01 |
| LATER-M4-006 | Policy rule format, operators and editor | LATER | Deferred | M4.3.F01 |
| LATER-M4-007 | Showing source lines in finding detail (no source copy is kept) | LATER | Deferred | M4.2.F02 |
| LATER-M4-008 | Concurrent policy saves and running the reevaluation | LATER | Deferred | M4.3.F01 |
| LATER-M4-009 | Approvals list columns, search, page size | LATER | Deferred | M4.4.F01 |
| LATER-M4-010 | Scan list "vs previous scan" comparison | LATER | Deferred | M4.1.F02 |
| LATER-M4-011 | Reject reason input and validation UI (GAP-M4-009); Back-to-Approvals target (GAP-M4-008) | LATER | Deferred | M4.4.F02 |
| LATER-M4-012 | Read-only Slither configuration shown in M1 settings | LATER | Deferred | M4.1.F01 |
| LATER-M4-013 | Policy endpoints and review page data assembly | LATER | Deferred | sprint 3 |
| LATER-M4-014 | Multi-approver voting after MVP (DEC-M4-006 remainder) | LATER | Deferred | post-MVP |

## M5

| ID | Question | Scope | Status | Gate 1 |
|---|---|---|---|---|
| IMP-M5-001 | Invitation states, delivery, identity matching and lifetime (DEC-M5-006) | NOW | Owner | OQ-36 |
| IMP-M5-002 | What does "Delete project" do? (DEC-M5-003, M5.4.F03 BLOCKED) | NOW | Owner | OQ-25 |
| IMP-M5-003 | What does organization deletion remove? (DEC-M5-014 cascade) | NOW | Owner | OQ-25 |
| IMP-M5-004 | What is a "release" for the report and the dashboard? (DEC-M5-010) | NOW | Owner | OQ-37 |
| IMP-M5-005 | What happens to someone's work when they are removed or their role changes? | NOW | Proposed | routine |
| IMP-M5-006 | Hide or disable actions the user can't perform? (DEC-M5-012) | NOW | Proposed | routine |
| LATER-M5-001 | Public page content, copy, routes and accessibility target | LATER | Deferred | M5.1.F01 |
| LATER-M5-002 | Terms/privacy acceptance versioning | LATER | Deferred | M5.2.F01 |
| LATER-M5-003 | Reset-token screens: new password, invalid/expired/used token (GAP-M5-004) | LATER | Deferred | M5.2.F03 |
| LATER-M5-004 | Own account editor: editable fields, e-mail change, password change (GAP-M5-007) | LATER | Deferred | M5.2.F04 |
| LATER-M5-005 | Organization slug rules, reserved names, meaning of team size | LATER | Deferred | M5.3.F01 |
| LATER-M5-006 | Remembering the selected organization and project | LATER | Deferred | M5.3.F02 |
| LATER-M5-007 | Editable organization/project fields; Integrations page errors | LATER | Deferred | M5.3.F03, M5.4.F02 |
| LATER-M5-008 | Notification inbox: mark-read on open, bulk scope, order, pagination, filters (GAP-M5-005) | LATER | Deferred | M5.7.F02 |
| LATER-M5-009 | Invitation management screens: pending list, revoke, resend | LATER | Deferred | M5.5.F02 |
| LATER-M5-010 | Dashboard refresh cadence, partial-source errors, empty states, metrics | LATER | Deferred | M5.6.F01 |
| LATER-M5-011 | Notification and audit retention periods | LATER | Deferred | before the hosted launch |
| LATER-M5-012 | Audit search: scope, dates and time zone, matching, sort, export, links to deleted resources | LATER | Deferred | M5.8.F02 |
| LATER-M5-013 | Wizard draft/cancel behaviour and partial failure of invitations at project creation | LATER | Deferred | M5.4.F01 |
| LATER-M5-014 | Archive/restore and transfer-ownership dialogs and banners | LATER | Deferred | M5.4.F03, M5.3.F03 |
| LATER-M5-015 | Governance tab UI (run-approver list, self-approval, human approval toggle) | LATER | Deferred | M5.4.F02 |
| LATER-M5-016 | Platform endpoints (auth, org, project, members, notifications, audit) | LATER | Deferred | sprint 1–3 |
