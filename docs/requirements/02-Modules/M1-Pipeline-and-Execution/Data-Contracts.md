# M1 data contracts

**SPEC-CONFIRMED logical fields:** finalized specification §11, pp.20–22. This is a starting logical model, not final SQL. SQL types, nullability, foreign-key actions, indexes, storage provider and deletion transactions are UNRESOLVED unless explicitly constrained below.

## Owned entities and lifecycle

| Entity | Confirmed key fields / content | Creation and updates | Relationships and readers | Protection / retention |
|---|---|---|---|---|
| github_installations | id, organization_id, github_installation_id, github_account, repo_access, status | Connection redirect; update grant/status on connection change | M5 organization; repositories; M1 integration UI | Metadata only; no GitHub password/PAT. Exact retention unspecified |
| repositories | id, project_id, installation_id, github_repo_id, full_name, default_branch, status, last_error | Source selection; rename/grant/status updates | M5 project, GitHub installation; runs and webhook routing | GitHub ID preserves identity across rename; no retained source-code copy |
| pipeline_configs | id, project_id, version, root_directory, node_version, install/build/test commands, trigger_branch | New version on every save | Project; pipeline_runs.config_id | Running run keeps recorded version; config deletion/retention unspecified |
| webhook_deliveries | id, delivery_id unique, repository_id, branch, commit_sha, result, run_id | Every webhook delivery is listed; exact rejected/replayed delivery storage representation unresolved | Repository; resulting run if one exists | Unique delivery identity; full raw payload retention not required by baseline |
| pipeline_runs | id, project_id, run_number, trigger, triggered_by, commit_sha, branch, config_id, status, outcome, policy_result, approval_status, tests_passed, tests_failed, tool versions, times | Trigger creates record; execution persists progress; outcome set once | Project, config, stages, artifacts; M4 scan/policy/approval; M2 deployment; M5 dashboard/report | Never edited/deleted as history; progress fields necessarily change before settlement (DERIVED). No terminal outcome rewriting |
| pipeline_stages | id, run_id, name, order, status, started_at, finished_at, log_path, summary | Stage execution persists status/timing/log references | Run; M4 Slither/Policy stage evidence | Logs mask secrets; exact state enum, log size and retention open |
| artifacts | id, run_id, contract_name, source_file, kind, file_path, sha256, size, compiler metadata; file content ABI, creation/deployed bytecode | One contract artifact per run; persist before Cleanup | Run; M2 deployment/Registry; M3 ABI; M4 review; M5 report | Immutable once saved; kind Deployable/Test only; retention explicitly open |
| environments | id, project_id, name, network, chain_id, rpc_url encrypted, explorer_url, confirmations, deploy_rule | Environment create/change | Project; wallets; M2 deploy; M3 monitoring | Local Hardhat/Sepolia only; RPC secret; exact version/snapshot semantics open. `deploy_rule` = target eligibility (network, reachability, funding), never an approval bypass and not a per-environment "who can deploy" choice (DEC-M1-020). Watcher settings `watch_deployed_contracts` (default true) and `watch_manually_added` (default false) — names PROPOSED (C-04) (Updated Dec 2026 — RC-10, E-0228; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| deployer_wallets | id, environment_id, address, encrypted_private_key, created_at, replaced_at | Generate on environment creation; Replace key updates/replaces material; Local built-in account exception | Environment; M1 signer; M2 sees address/balance, not raw key | Key encrypted and never displayed/exported to modules or run container; rotation history handling open |
| environment_variables | id, project_id, name, value encrypted if secret, is_secret | Authorized build variable save; execution reads | Project; pipeline container | Build-only; masked values; schema naming/CRUD rules and versioning unspecified |
| jobs (if not pg-boss) | id, type, key unique, payload, status, attempts, last_error, locked_until | Enqueue/claim/retry/lease recovery | M1 infrastructure; M2/M3/M5 own handlers | PostgreSQL durable queue; library tables replace this candidate table if pg-boss chosen. Exact job terminal states/retention open |

## Ownership versus shared fields

M1 owns run persistence and execution outcome. M4 remains the source of truth for policy_result and approval_status even though those attributes are shown in the preliminary pipeline_runs table. They must not become separately computed decisions in M1. Synchronization/atomicity between M4 decision records and any run projection remains UNRESOLVED (§§10.1–10.2, pp.18–19).

M1 owns artifact bytes and metadata. M2 deployment uses the saved creation bytecode and constructor ABI, rechecks the fingerprint, and records references. M2 Registry retains artifact/run references; M3 uses corresponding ABI to decode events. None of those consumers changes the saved artifact (§5.5 p.7; §6.5 p.9).

## Traceability chain

GitHub repository ID → run.commit_sha + branch → run.config_id/version → stage/tool/test evidence → artifact.run_id + sha256 → M4 policy/approval on run → M2 deployment.artifact_id/run_id/environment_id → transaction receipt → Registry entry → M3 watcher/event. A deployment must not silently recompile or substitute a newer branch head. This chain is DERIVED from exact-commit execution, immutable artifact consumption and §10.1 signing rechecks.

## Files and secrets

Pipeline logs and artifact JSON live outside PostgreSQL and are referenced by path (§11 p.22). Provider, path format, backup and access route are not fixed. Immutable logical records do not settle the open physical artifact-retention decision. Key import and real production-fund custody are outside current scope; encryption choice/master-key handling remains an open decision (§12 p.22).

## Proposed transaction design questions

The following are PROPOSED review requirements, not finalized schema constraints: make valid delivery/run/job creation recoverable as one logical operation; prevent duplicate logical active project execution across lease reclaim; persist artifact file and metadata without exposing half-written output; coordinate key replacement with signing/pending submissions. The final schema and recovery design must demonstrate these supported invariants before the related feature is marked READY.
