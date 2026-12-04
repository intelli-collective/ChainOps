# Domain entity catalog

**SPEC-CONFIRMED baseline:** PDF §11 pp20–22 lists 35 table/entity entries, including a conditional custom `jobs` table. This is a logical starting point, not a finalized SQL schema. Field labels below preserve the PDF, including grouped labels such as “tool versions” and “install / build / test commands”. Identifiers do not imply UUIDs, integers, nullability or physical constraints.

**DERIVED:** relationship arrows interpret the listed reference fields and functional workflows; the PDF does not define SQL foreign keys or deletion actions. Creation/update descriptions combine the cited behavior with §11 storage responsibilities. Sensitivity classifications are PROPOSED guidance. “Unspecified” is a design decision still needed, not permission to discard evidence.

[Data dictionary](Data-Dictionary.md) · [Ownership](Data-Ownership.md) · [Domain model](Domain-Model.md) · [Database decisions](Database-Design.md)

## ENT-001 — users

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Authenticated account identity and accepted terms evidence |
| Confirmed field labels | id, full_name, email (unique), password_hash, terms_accepted_at |
| Identifiers / reference labels | id, email (unique) |
| Logical relationships (DERIVED) | organizations.owner_id; organization_members.user_id; project_members.user_id; reset token user_id; invitations accepted by matching email |
| Creation event | Account registration after required validation (§9.2 p17) |
| Update conditions | Own profile edits; password reset changes stored hash |
| Deletion / immutability | Account deletion/retention unspecified |
| Consumers | M5, M1–M4 via authorized actor/membership context |
| Relevant UI | Sign up; sign in; profile/account settings |
| Workflows | Account onboarding; password reset; every authenticated action |
| Security classification | PROPOSED: restricted authentication/secret material |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-002 — password_reset_tokens

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — One-time password-reset capability evidence |
| Confirmed field labels | user_id, token_hash, expires_at, used_at |
| Identifiers / reference labels | user_id |
| Logical relationships (DERIVED) | user_id → users; standalone token identifier not listed |
| Creation event | Reset email request (§9.2 p17) |
| Update conditions | Mark used after successful reset; reject expired/used token |
| Deletion / immutability | Expiry enforced; deletion/retention unspecified |
| Consumers | M5 |
| Relevant UI | Request reset; reset form |
| Workflows | Password reset |
| Security classification | PROPOSED: restricted authentication/secret material |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-003 — organizations

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Tenant workspace and owner identity |
| Confirmed field labels | id, name, slug (unique), team_size, owner_id |
| Identifiers / reference labels | id, slug (unique), owner_id |
| Logical relationships (DERIVED) | owner_id → users; project and membership scope |
| Creation event | Organization creation; creator becomes Owner (§9.3 p17) |
| Update conditions | Owner/Admin update details |
| Deletion / immutability | Organization deletion policy unspecified |
| Consumers | M5, M1 organization integration |
| Relevant UI | Organization setup/switcher/settings |
| Workflows | Organization onboarding; project creation |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-004 — organization_members

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Fixed organization-role membership |
| Confirmed field labels | organization_id, user_id, role (owner / admin / member) |
| Identifiers / reference labels | organization_id, user_id |
| Logical relationships (DERIVED) | organization_id → organizations; user_id → users |
| Creation event | Organization creation or accepted organization invitation (DERIVED from §§9.3–9.5) |
| Update conditions | Authorized role/member management |
| Deletion / immutability | Removal semantics/history unspecified |
| Consumers | M5, all through membership checks |
| Relevant UI | Organization people; organization settings |
| Workflows | Invitation acceptance; protected operation |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-005 — projects

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Product project scope and governance configuration |
| Confirmed field labels | id, organization_id, name, description, framework, required_approvals (MVP: one decision), allow_self_approval (per-project, PM-controlled, default false; storage/audit details OPEN, DEC-M4-009); project run-approver list (logical record, fields PROPOSED, DEC-M4-010); archived state (OD-01, fields PROPOSED) (Updated Dec 2026 — RC-01/RC-03, E-0106; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Identifiers / reference labels | id, organization_id |
| Logical relationships (DERIVED) | organization_id → organizations; referenced by owner-module records |
| Creation event | Owner/Admin completes five-step project wizard (§9.4 p17) |
| Update conditions | Authorized project settings; only the PM changes the self-approval option and the run-approver list; archive/restore by PM, Org Owner or Org Admin (BR-023) (Updated Dec 2026 — RC-01, E-0107; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Deletion / immutability | Delete confirmation required; physical deletion versus immutable evidence unresolved |
| Consumers | M1, M2, M3, M4, M5 |
| Relevant UI | Project cards/wizard/settings/dashboard |
| Workflows | Project creation; permission/governance checks |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-006 — project_members

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Fixed project-role grants |
| Confirmed field labels | project_id, user_id, role (pm / developer) |
| Identifiers / reference labels | project_id, user_id |
| Logical relationships (DERIVED) | project_id → projects; user_id → users |
| Creation event | Accepted invitation or authorized membership addition; access starts on acceptance (§9.5 p17) |
| Update conditions | Authorized PM/Developer role management |
| Deletion / immutability | Removal effects on queued work and evidence unspecified |
| Consumers | all via M5 |
| Relevant UI | Team Info; invite members; project settings |
| Workflows | Invitation; authorization; approval |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-007 — invitations

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Pending invitation bound to one email and one role |
| Confirmed field labels | id, organization_id, project_id, email, role, status, expires_at |
| Identifiers / reference labels | id, organization_id, project_id |
| Logical relationships (DERIVED) | Organization/project scope; project_id optionality not finalized; matching user identity at acceptance |
| Creation event | Authorized member invitation (§9.5 p17) |
| Update conditions | Accept after sign-in/account creation; pending list in Team Info |
| Deletion / immutability | Expired invitation behavior/retention unspecified; access absent until accepted |
| Consumers | M5 |
| Relevant UI | Invite flow; Team Info pending invitations |
| Workflows | Organization/project joining |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-008 — notifications

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — Recipient-specific in-app item and read state |
| Confirmed field labels | id, recipient_id, organization_id, project_id, type, title, body, link, read_at |
| Identifiers / reference labels | id, recipient_id, organization_id, project_id |
| Logical relationships (DERIVED) | recipient_id → users; scoped organization/project; link to related resource |
| Creation event | Module event routed by M5 according to §10.4 p20 |
| Update conditions | Read/unread state and Mark all read (§9.7 p18) |
| Deletion / immutability | Retention/deletion unspecified |
| Consumers | M5, recipient only via authorized UI |
| Relevant UI | Bell popup; All/Unread inbox |
| Workflows | Domain event notification delivery |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-009 — audit_events

| Concern | Specification |
| --- | --- |
| Owner / purpose | M5 — One shared cross-module audit log |
| Confirmed field labels | id, actor_id, action, resource_type, resource_id, project_id, details, created_at |
| Identifiers / reference labels | id, actor_id, resource_id, project_id |
| Logical relationships (DERIVED) | actor_id → users where applicable; resource polymorphic reference; project scope; worker/system actor shape open |
| Creation event | recordAudit invoked for §10.3 events (§9.8 p18) |
| Update conditions | No edit operation specified; append-only storage enforcement proposed |
| Deletion / immutability | Retention, deletion and tamper-resistance mechanism unspecified |
| Consumers | M5, Owner/Admin/PM authorized viewers |
| Relevant UI | Audit search/filters/details; release report |
| Workflows | All listed audited operations |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-010 — github_installations

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Organization GitHub App installation metadata |
| Confirmed field labels | id, organization_id, github_installation_id, github_account, repo_access, status |
| Identifiers / reference labels | id, organization_id, github_installation_id |
| Logical relationships (DERIVED) | organization_id → organizations; repositories.installation_id |
| Creation event | GitHub App installation callback (§5.1 p5) |
| Update conditions | Connection/repository access changes and uninstall/disconnect |
| Deletion / immutability | Deletion/retention unspecified |
| Consumers | M1, M5 integration shell |
| Relevant UI | Organization Integrations GitHub card |
| Workflows | GitHub connect/manage/reconnect |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-011 — repositories

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Project repository identity without persisted source mirror |
| Confirmed field labels | id, project_id, installation_id, github_repo_id, full_name, default_branch, status, last_error |
| Identifiers / reference labels | id, project_id, installation_id, github_repo_id |
| Logical relationships (DERIVED) | project_id → projects; installation_id → github_installations; stable GitHub repo ID survives rename |
| Creation event | Repository selected from installation-granted list (§5.1 p5) |
| Update conditions | Metadata refresh/rename/access loss/disconnection |
| Deletion / immutability | Metadata retention unspecified; source copy not retained |
| Consumers | M1, M5 wizard/dashboard |
| Relevant UI | Repository picker; integration status |
| Workflows | Project setup; webhook mapping; exact checkout |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p20; behavior sources embedded above |

## ENT-012 — pipeline_configs

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Versioned run configuration |
| Confirmed field labels | id, project_id, version, root_directory, node_version, install / build / test commands, trigger_branch |
| Additional logical fields (DERIVED) | `created_by` identifies who saved the version; `created_at` records when it was saved. Both support version history (Nov-19 dialog 32b); exact SQL types are not finalized. |
| Identifiers / reference labels | id, project_id |
| Logical relationships (DERIVED) | project_id → projects; pipeline_runs.config_id points at used version |
| Creation event | Every configuration save creates version (§5.2 pp5–6) |
| Update conditions | New version on save; running run retains referenced version |
| Deletion / immutability | Historical version removal unspecified; references must remain explainable (DERIVED) |
| Consumers | M1, M5 wizard |
| Relevant UI | Pipeline creation/configuration form |
| Workflows | Project setup; config change; run execution |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-013 — webhook_deliveries

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Webhook receipt outcome and delivery dedup evidence |
| Confirmed field labels | id, delivery_id (unique), repository_id, branch, commit_sha, result, run_id |
| Identifiers / reference labels | id, delivery_id (unique), repository_id, run_id |
| Logical relationships (DERIVED) | repository_id → repositories; run_id → pipeline_runs where created |
| Creation event | Every GitHub delivery is listed (§5.3 p6) |
| Update conditions | Record validation/ignored/created outcome; exact result enum undefined |
| Deletion / immutability | Retention unspecified |
| Consumers | M1 |
| Relevant UI | Recent webhook events |
| Workflows | Webhook ingest |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-014 — pipeline_runs

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Exact-revision CI record with separate execution/policy/approval dimensions |
| Confirmed field labels | id, project_id, run_number, trigger, triggered_by, commit_sha, branch, config_id, status, outcome, policy_result, approval_status, tests_passed, tests_failed, tool versions, times |
| Identifiers / reference labels | id, project_id, config_id |
| Logical relationships (DERIVED) | project_id → projects; config_id → pipeline_configs; stages/artifacts/scans/policy_results/approvals/deployments reference run |
| Creation event | Automatic first, accepted webhook, manual or rerun (§5.3 p6) |
| Update conditions | Execution records progress then sets outcome once; policy_result and approval_status are logically M4-owned decisions (§10.1 p18) |
| Deletion / immutability | Runs never edited/deleted; progress writes during execution are required and final outcome immutable (§5.4 p7) |
| Consumers | M1, M2, M3 through Registry, M4, M5 |
| Relevant UI | Runs/live/logs/artifacts; review; deploy selection; report |
| Workflows | CI lifecycle; approval; deployment |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-015 — pipeline_stages

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Per-stage execution evidence |
| Confirmed field labels | id, run_id, name, order, status, started_at, finished_at, log_path, summary |
| Identifiers / reference labels | id, run_id |
| Logical relationships (DERIVED) | run_id → pipeline_runs; log_path → external file |
| Creation event | Run stages Checkout,Build,Test,Slither,Policy,Cleanup (§5.4 p6) |
| Update conditions | Stage status/time/log/summary during run; exact enum unspecified |
| Deletion / immutability | Part of retained run evidence; independent deletion not specified |
| Consumers | M1, M4, M5 |
| Relevant UI | Live stages; logs; approval evidence |
| Workflows | CI execution/failure cleanup |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-016 — artifacts

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — One compiled contract artifact per contract per run |
| Confirmed field labels | id, run_id, contract_name, source_file, kind, file_path, sha256, size, compiler metadata |
| Identifiers / reference labels | id, run_id |
| Logical relationships (DERIVED) | run_id → pipeline_runs; file_path → artifact JSON holding ABI/bytecode; M2 deployments reference artifact |
| Creation event | Build copies output out before Cleanup (§5.5 p7) |
| Update conditions | Never changes after saved; fingerprint checked by M2 |
| Deletion / immutability | Retention open in §12 p22; immutability does not define retention |
| Consumers | M1, M2, M3, M4, M5 report |
| Relevant UI | Run Artifacts; overview/all/detail; review; wizard; Registry ABI |
| Workflows | Build/save; review; deploy; decode |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-017 — environments

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Deployment target and protected RPC configuration |
| Confirmed field labels | id, project_id, name, network, chain_id, rpc_url (encrypted), explorer_url, confirmations, deploy_rule |
| Identifiers / reference labels | id, project_id, chain_id |
| Logical relationships (DERIVED) | project_id → projects; wallet.environment_id; deployments.environment_id; watcher accesses RPC through Registry deployment |
| Creation event | Add Local Hardhat or Sepolia (§5.6 p7) |
| Update conditions | Authorized environment change/Test connection; chain ID filled; network/deploy rules constrained |
| Deletion / immutability | Deletion/retention and references during changes unspecified |
| Consumers | M1, M2, M3, M5 authorized summaries |
| Relevant UI | Environment list/add/edit; deploy target selection |
| Workflows | Environment setup; signing; polling |
| Security classification | PROPOSED: restricted authentication/secret material |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-018 — deployer_wallets

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Environment signer with M1-only secret custody |
| Confirmed field labels | id, environment_id, address, encrypted_private_key, created_at, replaced_at |
| Identifiers / reference labels | id, environment_id |
| Logical relationships (DERIVED) | environment_id → environments; transaction signer address retained by M2 |
| Creation event | Generated wallet per environment, except Local uses built-in test account (§5.6 p7) |
| Update conditions | Replace key supported; private key never displayed; balance obtained from chain |
| Deletion / immutability | Old-key retention/replacement/decryption policy unresolved |
| Consumers | M1 secret owner, M2 address/balance and signing only |
| Relevant UI | Wallet address/balance/top-up/Replace key |
| Workflows | Environment funding; internal signing |
| Security classification | PROPOSED: restricted authentication/secret material |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-019 — environment_variables

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Build-only pipeline variables |
| Confirmed field labels | id, project_id, name, value (encrypted if secret), is_secret |
| Additional logical field (DERIVED) | `note` — optional display text from Nov-19 screen 17 / dialog 17a; not injected into the run and must not contain secrets. |
| Identifiers / reference labels | id, project_id |
| Logical relationships (DERIVED) | project_id → projects; injected into run container; not RPC/key storage |
| Creation event | Authorized build-variable entry (§5.6 p7) |
| Update conditions | Value masking; encryption when secret; injection at run |
| Deletion / immutability | Variable versioning/deletion and historical reproducibility unspecified |
| Consumers | M1, run container with masking |
| Relevant UI | Environment Variables page |
| Workflows | Configure/build execution |
| Security classification | PROPOSED: restricted authentication/secret material |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-020 — jobs (if not pg-boss)

| Concern | Specification |
| --- | --- |
| Owner / purpose | M1 — Conditional custom PostgreSQL queue table |
| Confirmed field labels | id, type, key (unique), payload, status, attempts, last_error, locked_until |
| Identifiers / reference labels | id, key (unique) |
| Logical relationships (DERIVED) | Owner IDs in payload contract undecided; pg-boss alternative when API backend Node.js |
| Creation event | Enqueue pipeline/cleanup/deploy/confirm/watcher/alert/notification work (§5.7 p8) |
| Update conditions | Lease/attempt/error/state changes; retry temporary failures |
| Deletion / immutability | Completed/dead-job retention unspecified |
| Consumers | M1 shared queue, M2, M3, M5 workers |
| Relevant UI | No required public queue UI |
| Workflows | All asynchronous work/recovery |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-021 — security_scans

| Concern | Specification |
| --- | --- |
| Owner / purpose | M4 — Scan execution status separate from findings |
| Confirmed field labels | id, run_id, commit_sha, tool, status, started_at, finished_at |
| Identifiers / reference labels | id, run_id |
| Logical relationships (DERIVED) | run_id → pipeline_runs; commit_sha must match exact run |
| Creation event | Slither stage in run container (§8.1 p15) |
| Update conditions | Execution status/times; failure/timeout produces Execution error, not clean result |
| Deletion / immutability | Historical scan evidence retained through run; explicit deletion unspecified |
| Consumers | M4, M1 stage, M5 report |
| Relevant UI | Security Scans list/detail/overview |
| Workflows | Security stage and governance review |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-022 — findings

| Concern | Specification |
| --- | --- |
| Owner / purpose | M4 — Normalized vulnerability findings with cross-scan history |
| Confirmed field labels | id, project_id, code (SLT-001), severity, title, file, line, contract, status, first_seen_run, last_seen_run, fixed_in_run |
| Identifiers / reference labels | id, project_id |
| Logical relationships (DERIVED) | project_id → projects; first/last/fixed run references; scan occurrence/matching model not finalized |
| Creation event | Slither result normalization (§8.1 p15) |
| Update conditions | New/Still present/Fixed across scans; PM Acknowledged does not change policy (§8.2 p15) |
| Deletion / immutability | Deletion/retention unspecified; matching algorithm unresolved |
| Consumers | M4, M1 outcome evidence, M2 governance gate reference, M5 report |
| Relevant UI | Findings filters/detail/history; approval evidence |
| Workflows | Scan normalization; acknowledge risk |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-023 — release_policies

| Concern | Specification |
| --- | --- |
| Owner / purpose | M4 — Versioned project governance rules |
| Confirmed field labels | id, project_id, version, rules, created_by |
| Identifiers / reference labels | id, project_id |
| Logical relationships (DERIVED) | project_id → projects; created_by → users; policy_results records policy version |
| Creation event | Project policy save (§8.3 p16) |
| Update conditions | Versioned rules; exact rule grammar/defaults undefined |
| Deletion / immutability | Historical policy retention needed for evidence (DERIVED); deletion unspecified |
| Consumers | M4, M1 evaluation integration, M2 evidence, M5 report |
| Relevant UI | Release policy settings |
| Workflows | Policy configure/evaluate |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-024 — policy_results

| Concern | Specification |
| --- | --- |
| Owner / purpose | M4 — Exact-run policy decision separated from raw findings |
| Confirmed field labels | id, run_id, policy_version, decision, evidence, evaluated_at |
| Identifiers / reference labels | id, run_id |
| Logical relationships (DERIVED) | run_id → pipeline_runs; policy_version binds evaluated rules |
| Creation event | Policy stage evaluates run results (§8.3 p16) |
| Update conditions | Records decision/time/version/evidence; re-evaluation policy unspecified |
| Deletion / immutability | Historical evidence preserved; mutation/deletion rules not independently stated |
| Consumers | M4, M1, M2, M5 |
| Relevant UI | Policy decision; approvals; report |
| Workflows | Policy evaluation; deploy eligibility |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-025 — approvals

| Concern | Specification |
| --- | --- |
| Owner / purpose | M4 — Run-level human approval/rejection evidence |
| Confirmed field labels | id, run_id, reviewer_id, decision, note, created_at; self-approval marker and approval source (human / system for automatic Local approval) PROPOSED, DEC-M4-009/DEC-M4-011 (Updated Dec 2026 — RC-01, E-0108; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Identifiers / reference labels | id, run_id, reviewer_id |
| Logical relationships (DERIVED) | run_id → pipeline_runs; reviewer_id → users; not artifact or deployment approval |
| Creation event | PM Approve or Reject (§8.4 p16) |
| Update conditions | Rejection reason required; optional approve note; same approval not counted twice; revocation unspecified |
| Deletion / immutability | Decision retention; deletion/change semantics unspecified |
| Consumers | M4, M2, M5 |
| Relevant UI | Approvals list/review/approved/rejected; report |
| Workflows | Run approval and separation of duties |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-026 — deployments

| Concern | Specification |
| --- | --- |
| Owner / purpose | M2 — Every deployment attempt and immutable constructor selection |
| Confirmed field labels | id, project_id, run_id, artifact_id, environment_id, constructor_args, requested_by, status, tx_hash, error |
| Identifiers / reference labels | id, project_id, run_id, artifact_id, environment_id |
| Logical relationships (DERIVED) | project_id → projects; run/artifact/environment refs; requested_by → users; transactions refer attempt |
| Creation event | New deployment request after wizard (§6.2 pp8–9) |
| Update conditions | Submission/confirmation/failure/reconciliation status; constructor values cannot change after deployment |
| Deletion / immutability | Every attempt remains in history; failed attempt creates no Registry entry (§§6.4,6.6 p9) |
| Consumers | M2, M3 through Registry, M5 |
| Relevant UI | Release CD history/wizard/result/transaction/report |
| Workflows | Deploy/reconcile/confirm |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-027 — transactions

| Concern | Specification |
| --- | --- |
| Owner / purpose | M2 — Deployment transaction and on-chain confirmation evidence |
| Confirmed field labels | id, deployment_id, hash, signer, chain_id, status, block_number, confirmations, gas_used, fee, receipt |
| Identifiers / reference labels | id, deployment_id, chain_id |
| Logical relationships (DERIVED) | deployment_id → deployments; signer address; does not itself define M3 activity transaction store |
| Creation event | M2 contract-creation broadcast/tracking (§6.3 p9) |
| Update conditions | Receipt/confirmation/gas/fee/status updates; exact Submitted/Pending vocabulary open |
| Deletion / immutability | Retained with deployment history; deletion unspecified |
| Consumers | M2, M5 report, M3 release context |
| Relevant UI | Transaction detail; deployment result/history |
| Workflows | Submission/confirmation/reconciliation |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p21; behavior sources embedded above |

## ENT-028 — registry_entries

| Concern | Specification |
| --- | --- |
| Owner / purpose | M2 — Versioned catalog of successfully deployed contracts |
| Confirmed field labels | id, project_id, deployment_id, contract_name, version, address, network, status (active / superseded / reset) |
| Identifiers / reference labels | id, project_id, deployment_id |
| Logical relationships (DERIVED) | project_id → projects; deployment_id → deployments; artifact/run/commit/ABI/bytecode resolved through deployment |
| Creation event | One entry for each confirmed deployment (§6.5 p9) |
| Update conditions | New confirmed version supersedes older; Local reset marks affected entries |
| Deletion / immutability | History never overwritten; grouping key/version allocation/reset detection unresolved |
| Consumers | M2, M3, M5 |
| Relevant UI | Registry list; contract detail/activity/versions; report |
| Workflows | Confirm/register; monitor; Local reset |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-029 — watchers

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — One logical contract/network monitor and durable cursor |
| Confirmed field labels | id, registry_entry_id, status, last_indexed_block, poll_interval, confirmations |
| Identifiers / reference labels | id, registry_entry_id |
| Logical relationships (DERIVED) | registry_entry_id → registry_entries; subscriptions/events/failures reference watcher |
| Creation event | Optional environment auto-start or manual Add Contract (§7.1 pp9–10) |
| Update conditions | Status/settings/progress; current status separate from health and incident status |
| Deletion / immutability | Watcher removal audited (§10.3 p19); historical event/failure retention unspecified |
| Consumers | M3, M2 contract health, M5 dashboard/report |
| Relevant UI | Monitoring overview; Watchers/config tabs |
| Workflows | Start/pause/resume/poll/recover |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-030 — watcher_subscriptions

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Selected ABI events monitored by a watcher |
| Confirmed field labels | id, watcher_id, event_signature, enabled |
| Identifiers / reference labels | id, watcher_id |
| Logical relationships (DERIVED) | watcher_id → watchers; event signature tied to ABI |
| Creation event | Select events on watcher creation/Add Event (§7.1 p10) |
| Update conditions | Enable/Disable/Remove subscription |
| Deletion / immutability | Removal supported; historical event relationship semantics unspecified |
| Consumers | M3 |
| Relevant UI | Watcher event subscriptions |
| Workflows | Configure monitored events |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-031 — contract_events

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Indexed valid decoded blockchain event with raw evidence |
| Confirmed field labels | id, watcher_id, event_name, tx_hash, block_number, log_index, block_time, decoded_data, raw_log |
| Identifiers / reference labels | id, watcher_id |
| Logical relationships (DERIVED) | watcher_id → watchers → Registry/deployment/artifact; expanded behavior also requires network/block hash/tx index |
| Creation event | Confirmation-aware RPC log decode (§7.1 p10) |
| Update conditions | Dedup retries; reconcile invalidated reorg records and reprocess; stats/alerts updated |
| Deletion / immutability | Retention undefined; reorg validity representation unresolved |
| Consumers | M3, M2 contract activity, M5 report |
| Relevant UI | Events/search/filter/CSV/detail decoded/raw/ABI/context |
| Workflows | Index/decode/reorg; event rule evaluation |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-032 — watcher_failures

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Specific monitoring incident and recovery evidence |
| Confirmed field labels | id, watcher_id, type, status, last_seen_at, details |
| Identifiers / reference labels | id, watcher_id |
| Logical relationships (DERIVED) | watcher_id → watchers; failure status distinct from current watcher status |
| Creation event | RPC/decode/reorg/rate/database/processing problem (§7.4 pp12–13) |
| Update conditions | Error/Retrying/Recovered; retryable recovery catches up missed data |
| Deletion / immutability | History provided; retention/removal unspecified |
| Consumers | M3, M5/Registry health views |
| Relevant UI | Recent failures/history/detail |
| Workflows | Monitoring operational recovery |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-033 — alert_rules

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Enabled Event/Transaction conditions and alert policy inputs |
| Confirmed field labels | id, project_id, registry_entry_id, type, severity, name, condition_type, params, window, channels, enabled |
| Identifiers / reference labels | id, project_id, registry_entry_id |
| Logical relationships (DERIVED) | project_id → projects; registry_entry_id → Registry; source of alerts |
| Creation event | Authorized create rule (§7.5 pp13–14) |
| Update conditions | View/edit/enable/disable with contract/ABI/condition/threshold validation |
| Deletion / immutability | Delete operation/retention unspecified |
| Consumers | M3, M5 recipient routing input |
| Relevant UI | Rules list/create/view/edit |
| Workflows | Configure/evaluate rules |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-034 — alerts

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Grouped rule-triggered incident requiring attention |
| Confirmed field labels | id, rule_id, severity, reason, occurrences, status, first_triggered, last_triggered |
| Identifiers / reference labels | id, rule_id |
| Logical relationships (DERIVED) | rule_id → alert_rules; contract/target via rule; alert_notes.alert_id; associated event/transaction linkage model open |
| Creation event | Background enabled-rule evaluation matches (§7.6 p14) |
| Update conditions | Group occurrences; Open/Acknowledged/Resolved; reopen returns to Open per policy; history required |
| Deletion / immutability | History and event/transaction associations required; retention not finalized |
| Consumers | M3, M5 notification delivery |
| Relevant UI | All/Open/Acknowledged/Resolved inbox/detail |
| Workflows | Rule match; acknowledge/resolve/reopen |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |

## ENT-035 — alert_notes

| Concern | Specification |
| --- | --- |
| Owner / purpose | M3 — Investigation note on alert |
| Confirmed field labels | id, alert_id, author_id, note, created_at |
| Identifiers / reference labels | id, alert_id, author_id |
| Logical relationships (DERIVED) | alert_id → alerts; author_id → users |
| Creation event | Authorized user adds note (§7.6 p15) |
| Update conditions | Edit/delete note behavior unspecified |
| Deletion / immutability | Retention/deletion unspecified |
| Consumers | M3, authorized alert viewers |
| Relevant UI | Alert detail notes/history |
| Workflows | Alert investigation |
| Security classification | PROPOSED: organization/project-internal operational or personal data |
| Evidence | SPEC-CONFIRMED fields/owner: §11 p22; behavior sources embedded above |
