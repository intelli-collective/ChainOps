# Shared Tables

Purpose: define every table that more than one module reads or writes, or that another module's foreign key points at, so the five module owners (and their AI agents) build matching sides without guessing.
Scope: owner module, purpose, who reads/writes through which public interface, key fields with types in words, foreign keys, unique keys used for idempotency, status fields (codes from `Shared-Enums-and-States.md`), immutability/archive/tombstone rules, requirement IDs. **No SQL, no indexes, no migrations** (master prompt §2.2). Exact column types and indexes are written in the owning module's migration during development.
Read with: ADR-004 (ORM, schemas, naming), ADR-005 (IDs, time, numbers, archive), ADR-006 (roles), ADR-016/017 (encrypted fields, signer journal), ADR-020 (authorization), ADR-022 (approval tables), ADR-023 (watchers), ADR-024 (archive/tombstone), ADR-025 (attempts, Registry), ADR-026 (runs, artifacts), ADR-027 (findings, invitations), ADR-028 (audit, notifications), `02-Platform/Database-Conventions.md`, `Shared-Enums-and-States.md`, `ERD.mmd`.
Accepts (Phase 3, per Gate-1 brief §4): IMP-D-001…IMP-D-025 except IMP-D-018 (already accepted in ADR-022). Changes made by later ADRs are noted where they apply.

Status labels: **DECIDED** (cites an owner answer, ADR or accepted IMP item) · **PROPOSED** (a default chosen here, confirm at Gate 2) · **ASSUMPTION** (what changes if wrong) · **OPEN** (linked question).

---

## Terms

- **Shared table**: a table read or written by more than one module, or the target of a foreign key from another module's table. Only the owner module touches it directly; others use the owner's public interface (ADR-002 rule 5, DB-12).
- **Owner module**: the one module that defines the table in its PostgreSQL schema, writes its migrations and reads/writes it.
- **Public interface**: a function exported from the owner's `public/` folder (in-process call) or a pg-boss job the owner handles. Exact TypeScript signatures are in `04-Contracts/contracts.d.ts`; names here match the ADRs.
- **Evidence table**: a table whose rows prove what happened and are never deleted (ADR-004 rule 7, NFR-012).
- **Idempotency key**: the unique key that makes a repeated write (double click, job retry, webhook redelivery) return the first result instead of writing twice.
- **Tombstone**: a `deleted_at` marker on one row (only `projects` and `organizations`); the row and all history stay; normal reads hide it (ADR-024).
- **Code**: the stored `snake_case` value of a status or enum (e.g. `pending_approval`). Display labels are in `Shared-Enums-and-States.md`.

### Type words used in field tables
| Word | Meaning (ADR-005, DB-1…DB-10) |
|---|---|
| UUID | `uuid`, UUID v7, default `uuidv7()` |
| text | `text` |
| integer | 32-bit integer (counts, versions, run numbers) |
| bigint | 64-bit integer: block numbers, gas, nonces, log index, chain ID, GitHub numeric IDs |
| wei | `numeric(78,0)`; JSON = decimal string; field name ends in `_wei` |
| timestamp | `timestamptz` (UTC), named `<event>_at` |
| boolean | `boolean`, named `is_` / `has_` / `allow_` |
| JSON | `jsonb`, opaque evidence only; never filtered or joined on (DB-20) |
| address | lowercase `0x` + 40 hex, `text` + CHECK |
| hash32 | lowercase `0x` + 64 hex (tx hash, block hash), `text` + CHECK |
| sha256 | 64 lowercase hex, no `0x` (OQ-30) |
| code(E) | `text` + CHECK with the codes of enum E in `Shared-Enums-and-States.md` (no PostgreSQL ENUM, DB-19) |
| ciphertext | AES-256-GCM envelope `v1.<kid>.<iv>.<ct>.<tag>` as `text`, AAD = table, column, row ID, purpose (ADR-016 rule 2). Never leaves the owner module |
| storage key | relative path inside `ArtifactStore` (ADR-012 rule 12), never an absolute host path |

---

## 1. Common conventions (apply to every shared table)

**SC-1. Schema = owner module** (DECIDED, ADR-004 rule 10). `platform` = M5, `pipeline` = M1, `governance` = M4, `deploy` = M2, `monitor` = M3, `pgboss` = pg-boss, `drizzle` = migration history. Table names below are written `schema.table`.

**SC-2. Tenant scope columns** (DECIDED, IMP-D-002 option A, accepted at Gate 1 routine). Every project-scoped table carries `project_id` (UUID, not null) even when it could be derived through a join. Org-scoped tables carry `organization_id`. Every query filters by them from `ctx` (DB-27, ADR-020 rule 7).
- Inside one module, a reference that must stay in the same project uses a composite foreign key `(project_id, x_id)` → `(project_id, id)` where practical (PROPOSED).
- Across modules, foreign keys point **only at the other module's primary key** (ADR-004 rule 11), so "same project" across modules is checked by the application: linked IDs are verified to belong to the same project, mismatch = not found (ADR-020 rule 7.2). Example: M2 checks `run.projectId == artifact.projectId == environment.projectId == ctx.projectId` through M1 reads before creating an attempt.

**SC-3. Actor columns** (DECIDED pattern, IMP-D-002; naming DB-18). A user who did something is stored as `<verb>_by_user_id` (UUID → `platform.users.id`, nullable when a system can act). **Null means "the system"**; the exact system component is in the matching audit event (`actor.component`, ADR-028 rule 2.1). Only `platform.audit_events` stores an explicit actor type. Users are never hard-deleted, so these references stay valid (IMP-D-003, FR-M5-093).

**SC-4. Record time** (DECIDED, ADR-005 rules 5–10). Every table has `created_at` (timestamp, set by the database). Mutable state tables also have `updated_at`. **Evidence tables have no `updated_at`** and no update path in their repository: `pipeline_configs`, `artifacts`, `policy_versions`, `policy_evaluations`, `run_approvals`, `audit_events`, `transactions` (after receipt), and the immutable columns listed per table. Chain time (`block_time`) is separate from record time.

**SC-5. Tables with lifecycle columns but kept forever** (DECIDED, ADR-004 rule 7, ADR-005 rule 23): `pipeline_runs`, `pipeline_stages`, `security_scans`, `run_governance`, `deployments`, `registry_entries`, `watchers`. Their state columns change only along the transitions in `Shared-Enums-and-States.md`, using compare-and-set updates; rows are never deleted.

**SC-6. No soft delete; archive and tombstone only on the project/org row** (DECIDED, ADR-005 rules 21–24, ADR-024). Other modules learn the lifecycle only through M5 (`can()`, `assertProjectActiveInTx`, `projects.getLifecycle`), never by joining `platform.projects`. No other table copies `archived_at` or `deleted_at`.

**SC-7. Rows that may be deleted** (DECIDED unless marked): `sessions` (sign-out, expiry), `password_reset_tokens` and other token rows after expiry (PROPOSED: purge job), `idempotency_keys` after 24 h (ADR-007 rule 12), `webhook_deliveries` after 30 days (ADR-018 rule 3.4), membership and approver-list rows on removal (ADR-005 rule 25 — see Conflict C-1), and encrypted key material on crypto-shred (column cleared, row kept; ADR-024 rule 3.4). Nothing else is deleted.

**SC-8. Cross-module foreign keys** (DECIDED, ADR-004 rule 11, DB-14/15): `ON DELETE RESTRICT`, declared by the **consumer** in a hand-written `--custom` migration. All cross-module foreign keys are listed in §2.

**SC-9. Encrypted fields** (DECIDED, ADR-016): stored as ciphertext; only the owner module's named code may decrypt; never returned by any interface, log, audit detail or job payload. Shared tables with encrypted columns: `environments.rpc_url_ciphertext`, `deployer_wallets.private_key_ciphertext` (both M1). They are marked **M1-only column** below.

**SC-10. Status codes** are `snake_case` codes from `Shared-Enums-and-States.md` (DB-19). Never store a display label. Never invent a value not in that file; adding one needs the owner's migration and a contract change (ADR-011 contract rule).

**SC-11. Access from other modules** is only through the public interface named in each table's "Access" line. "Reads (API)" = in-process call; "Writes (hook)" = an owner-provided `…InTx(tx, …)` function called inside the caller's transaction; "job" = pg-boss queue handled by the owner. No cross-schema selects, joins, views or triggers (DB-12).

---

## 2. Cross-module foreign keys (one list for migration authors)

| Consumer table (owner) | Column | → Target table (owner) | Declared by |
|---|---|---|---|
| every table with an actor column (all modules) | `*_by_user_id`, `recipient_user_id`, `reviewer_user_id`, `actor_user_id` | `platform.users` (M5) | consumer |
| every project-scoped table (M1–M4) | `project_id` | `platform.projects` (M5) | consumer |
| `pipeline.github_installations` (M1) | `organization_id` | `platform.organizations` (M5) | M1 |
| `governance.security_scans`, `governance.policy_evaluations`, `governance.run_governance`, `governance.run_approvals` (M4) | `run_id` | `pipeline.pipeline_runs` (M1) | M4 |
| `governance.findings` (M4) | `first_seen_run_id`, `last_seen_run_id`, `fixed_in_run_id` | `pipeline.pipeline_runs` (M1) | M4 |
| `deploy.deployments` (M2) | `run_id` / `artifact_id` / `environment_id` / `wallet_id` | `pipeline.pipeline_runs` / `pipeline.artifacts` / `pipeline.environments` / `pipeline.deployer_wallets` (M1) | M2 |
| `deploy.transactions` (M2) | `environment_id` | `pipeline.environments` (M1) | M2 |
| `deploy.registry_entries` (M2) | `run_id`, `artifact_id`, `environment_id` | M1 tables | M2 |
| `monitor.watchers` (M3) | `registry_entry_id` | `deploy.registry_entries` (M2) | M3 |
| `monitor.watchers` (M3) | `environment_id` | `pipeline.environments` (M1) | M3 |
| `monitor.alert_rules` (M3, private) | `registry_entry_id` | `deploy.registry_entries` (M2) | M3 |

Not foreign keys on purpose: `audit_events.resource_id` (polymorphic), `notifications.resource_id` (polymorphic), `idempotency_keys` (no business FK). Organization-scoped M1 rows (`github_installations`) are the only M1→M5 org FK.

---

## 3. Idempotency keys (summary)

| Operation | Unique key that makes it idempotent | Table | Source |
|---|---|---|---|
| Any listed POST from the web client | `(actor_user_id, key)` + request fingerprint | `platform.idempotency_keys` | ADR-007 rule 12, IMP-D-024 |
| GitHub webhook delivery | `delivery_id` (X-GitHub-Delivery) | `pipeline.webhook_deliveries` | ADR-018 rule 3, FR-M1-023/027, NFR-009 |
| Run number | `(project_id, run_number)` | `pipeline.pipeline_runs` | ADR-005 rule 3 |
| Pipeline config version | `(project_id, version)` | `pipeline.pipeline_configs` | ADR-026 rule 4.3 |
| Artifact per run | `(run_id, source_file, contract_name)` | `pipeline.artifacts` | IMP-D-012 |
| Wallet generation | `(environment_id, generation)`; one `active` per environment | `pipeline.deployer_wallets` | ADR-025 rule 9.3 |
| Slither scan per run | `run_id` | `governance.security_scans` | ADR-026 rule 13.5 |
| Stage policy evaluation per run | `run_id` where `trigger = stage` | `governance.policy_evaluations` | ADR-026 rule 13.5 |
| Approval entry per run | `run_id` (primary key) | `governance.run_governance` | ADR-022 rule 1.3 |
| One human / one system decision per run | partial unique `(run_id)` per `source` | `governance.run_approvals` | ADR-022 rule 1.3, IMP-D-018 |
| Policy version | `(project_id, version)` | `governance.policy_versions` | IMP-D-016 |
| Finding identity | `(project_id, identity_hash)` | `governance.findings` | ADR-027 rule 1.1 |
| Deployment attempt | created only after preflight + Idempotency-Key; job `singletonKey = deployment id` | `deploy.deployments` | ADR-025 rule 2, ADR-008 rule 23 |
| One unresolved attempt per wallet | partial unique `(chain_id, wallet_address)` where status in (`pending`, `unknown`) | `deploy.deployments` | BR-019, ADR-025 rule 2.1 (PROPOSED backstop) |
| Chain transaction | `(environment_id, tx_hash)`; `deployment_id` | `deploy.transactions` | ADR-005 rule 20, DB-11 |
| Registry entry | `deployment_id` | `deploy.registry_entries` | ADR-025 rule 6.2, BR-011 |
| Registry version | `(project_id, environment_id, contract_name, version)` | `deploy.registry_entries` | ADR-025 rule 7, OQ-26 |
| Watcher per Registry entry | `registry_entry_id`; handoff `singletonKey = registryEntryId` | `monitor.watchers` | ADR-023 rules 3.1, 9.3 |
| Audit event from a retried job | `(action, operation_key)` when `operation_key` is set | `platform.audit_events` | ADR-028 rule 2.1 |
| Notification row | `(source_event_id, recipient_user_id)` | `platform.notifications` | ADR-028 rule 5.2, IMP-D-023 |
| Notification job | `singletonKey = eventId` | pg-boss | ADR-028 rule 5.1 |
| Invitation | one `pending` per (scope, normalized email) | `platform.invitations` | ADR-027 rule 2.5 |

---

## 4. M5 tables — schema `platform`

### T-01 `platform.users` — account identity
Owner: M5 · DECIDED (IMP-D-003; ADR-019) · Serves: FR-M5-002, FR-M5-023…029, ENT-001, DEC-M5-004, DEC-M5-005, FR-M5-093
Purpose: one row per person; the target of every actor column in the system.
Access: Writes: M5 only (sign-up, profile, password change/reset, verification). Reads: all modules through M5's user read (display names/emails in batch; name fixed in `04-Contracts`) and `m5.members.findProjectMemberByEmail(projectId, email)` (M1 pusher matching, ADR-026 rule 12.2). No module reads the table.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `full_name` | text | display name |
| `email` | text | **unique**; normalized = trimmed + lowercased before storage and compare (PROPOSED in IMP-D-003, accepted) |
| `password_hash` | text | argon2id PHC string (ADR-019 rule 4). **M5-only column**: never in any interface |
| `terms_accepted_at` | timestamp | FR-M5-002 |
| `email_verified_at` | timestamp, nullable | ADR-019 rule 9.3 |
| `failed_login_count` | integer | ADR-019 rule 5.2. **M5-only column** |
| `locked_until` | timestamp, nullable | backoff lock, never permanent. **M5-only column** |
| `created_at`, `updated_at` | timestamp | |

Keys: unique `email`. Lifecycle: **no hard delete** in MVP (actor FKs must stay valid); account deletion is LATER (M5 backlog).

### T-02 `platform.sessions` — server-side sessions (M5-only; listed because §3.2 names it)
Owner: M5 · DECIDED (ADR-019 rule 1) · Serves: FR-M5-023…029, DEC-M5-004, NFR-005
Access: M5 only. Other modules get the signed-in user through the request context (ADR-002), never this table.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `token_hash` | text | **unique**; SHA-256 of the 32-byte cookie token; the token itself is never stored |
| `user_id` | UUID → `users` | |
| `created_at`, `last_seen_at` | timestamp | `last_seen_at` written at most every 10 min |
| `idle_expires_at` | timestamp | 7 days after last seen |
| `absolute_expires_at` | timestamp | 30 days after creation |
| `user_agent_summary`, `created_ip` | text | |

Roles are never stored here (ADR-019 rule 1.4). Rows are deleted on sign-out, expiry, password reset (all sessions) or password change (other sessions).

### T-03 `platform.password_reset_tokens` (M5-only; listed because §3.2 names it)
Owner: M5 · DECIDED (ADR-019 rule 6) · Serves: FR-M5-027…029, ENT-002, DEC-M5-005

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key (S-REQ lists none; added, IMP-D-003) |
| `user_id` | UUID → `users` | |
| `token_hash` | text | **unique**, SHA-256 |
| `created_at` | timestamp | |
| `expires_at` | timestamp | 30 minutes (PROPOSED in ADR-019) |
| `used_at` | timestamp, nullable | single use |
| `invalidated_at` | timestamp, nullable | a newer request or a job retry invalidates older tokens (ADR-019 rules 6.1, 7.2) |

Created by the M5 email job (the job generates the token; payload carries IDs only).

### T-04 `platform.organizations` — tenant
Owner: M5 · DECIDED (IMP-D-004 option B; ADR-024 rule 4) · Serves: FR-M5-006, FR-M5-033…038, FR-M5-051, FR-M5-092, BR-024, ENT-003, DEC-M5-014
Access: Writes: M5. Reads: all modules through `can()` / request context. FK target of `pipeline.github_installations`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `name` | text | |
| `slug` | text | unique among organizations **not deleted** (PROPOSED) |
| `team_size` | text | wizard choice; free value set owned by M5 UI (LATER) |
| `created_by_user_id` | UUID → `users` | |
| `created_at`, `updated_at` | timestamp | |
| `deleted_at`, `deleted_by_user_id` | timestamp / UUID, nullable | **tombstone** (ADR-024 rule 4.3) |

No `owner_id` column: the Owner is the single `organization_members` row with role `owner` (IMP-D-004 B; one-Owner backstop ADR-020 rule 4.5). APIs expose `ownerUserId` derived from it. Lifecycle: `active` → `deleted` (only by the Owner, refused while any attempt in the org is Pending/Unknown; all projects auto-archived first). Nothing leaves `deleted`.

### T-05 `platform.organization_members`
Owner: M5 · DECIDED (IMP-D-004; ADR-020 rule 4) · Serves: FR-M5-033…038, FR-M5-093, BR-024, ENT-004

| Field | Type | Notes |
|---|---|---|
| `organization_id` | UUID → `organizations` | composite primary key part |
| `user_id` | UUID → `users` | composite primary key part |
| `role` | code(OrgRole) | `owner` / `admin` / `member` |
| `added_by_user_id` | UUID, nullable | null = creator at org creation |
| `created_at`, `updated_at` | timestamp | `updated_at` changes on role change |

Keys: primary key `(organization_id, user_id)`; **at most one `owner` row per organization** (partial unique, ADR-020 rule 4.5). Lifecycle: role change and ownership transfer in one M5 transaction (ADR-024 rule 4.7). Removal deletes the row (ADR-005 rule 25) — org delete behaviour see **Conflict C-1**.

### T-06 `platform.invitations`
Owner: M5 · DECIDED (ADR-027 rule 2; ADR-019 rule 9.4) · Serves: FR-M5-013, FR-M5-044, FR-M5-057…063, ENT-007, DEC-M5-006
Shared because it references `projects` and its state is shown in the project wizard (ADR-024 rule 6.2). No other module reads it.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `organization_id` | UUID → `organizations` | always set |
| `project_id` | UUID → `projects`, nullable | null = organization invitation; set = project invitation |
| `email` | text | normalized like `users.email` |
| `role` | code(OrgRole) for org scope (`admin`/`member` only), code(ProjectRole) for project scope | CHECK ties role set to scope (IMP-D-005 A) |
| `status` | code(InvitationStatus) stored: `pending` / `accepted` / `revoked` | `expired` is **derived** when read (`pending` and `expires_at` < now), never stored (ADR-027 rule 2.2) |
| `invited_by_user_id` | UUID → `users` | |
| `created_at` | timestamp | |
| `expires_at` | timestamp | 7 days; "Resend" sets a new value (PROPOSED P1) |
| `accepted_at`, `accepted_by_user_id` | timestamp / UUID, nullable | acceptor's email must equal `email` |
| `revoked_at`, `revoked_by_user_id` | timestamp / UUID, nullable | null user = system (org delete, re-invite) |
| `updated_at` | timestamp | |

Keys: at most one `pending` invitation per (organization, project-or-none, email) (partial unique) — a re-invite revokes the old one in the same transaction (ADR-027 rule 2.5). Token hashes live in the M5-private table `invitation_tokens` (two tokens possible: copyable link + email job; ADR-019 rule 9.4). ASSUMPTION: accepting a **project** invitation also creates an org `member` row when the person is not yet in the organization (FR-M5-062 wording); if wrong, project invitations require prior org membership.

### T-07 `platform.projects`
Owner: M5 · DECIDED (IMP-D-006 A; ADR-020 rule 3.2; ADR-024) · Serves: FR-M5-010, FR-M5-040, FR-M5-089…091, FR-M4-031, BR-021, BR-023, ENT-005, DEC-M4-009, DEC-M5-003, DEC-M5-013
Access: Writes: M5 only (wizard `createProject`, settings, archive/restore/delete). Reads: every module through `can()`, `assertProjectActiveInTx(tx, projectId)` (shared row lock) and `projects.getLifecycle(projectId)`; settings through M5 project reads. FK target of almost every project-scoped table.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `organization_id` | UUID → `organizations` | |
| `name` | text | unique per organization among non-deleted projects (PROPOSED) |
| `description` | text, nullable | |
| `framework` | code(Framework) | `hardhat` only in MVP |
| `allow_self_approval` | boolean, default false | governance setting, **PM only** (ADR-020 rule 3.1; FR-M5-089) |
| `created_by_user_id` | UUID → `users` | becomes PM (DEC-M5-002/007) |
| `created_at`, `updated_at` | timestamp | |
| `archived_at`, `archived_by_user_id` | timestamp / UUID, nullable | archive state; both null when active; cleared on restore (ADR-005 rule 22) |
| `deleted_at`, `deleted_by_user_id` | timestamp / UUID, nullable | **tombstone**; only when archived (ADR-024 rule 3) |

Not columns (DECIDED): `required_approvals` (MVP fixed = one decision; constant, IMP-D-006); "Require human approval" (lives in `governance.policy_versions`, ADR-022 rule 5.4); repository link (on `pipeline.repositories.project_id`, IMP-D-008). Lifecycle `active` ↔ `archived` → `deleted` (see enum ProjectLifecycle). Deleted projects return `PROJECT_NOT_FOUND` everywhere.

### T-08 `platform.project_members`
Owner: M5 · DECIDED (IMP-D-007; ADR-027 rule 4) · Serves: FR-M5-053, FR-M5-093, ENT-006, BR-024
Access: Writes: M5. Reads: all through `can()` (roles read live, never cached; ADR-020 rule 1.5) and M5 member reads (M3 rule recipients, M5 notifications).

| Field | Type | Notes |
|---|---|---|
| `project_id` | UUID → `projects` | composite primary key part |
| `user_id` | UUID → `users` | composite primary key part |
| `role` | code(ProjectRole) | `pm` / `developer` |
| `added_by_user_id` | UUID, nullable | null = creator at project creation |
| `created_at`, `updated_at` | timestamp | |

Rules: the sole PM can't be removed (`SOLE_PM`, checked inside the M5 transaction). Removal deletes the row and, in the same transaction, the user's `project_run_approvers` row and M3 rule recipients (`m3.rules.removeRecipientInTx`, ADR-027 rule 4.2).

### T-09 `platform.project_run_approvers` — run-approver list
Owner: M5 · DECIDED (ADR-020 rule 3.2, table name; IMP-D-007 A) · Serves: FR-M4-047, FR-M5-089, BR-002, BR-006, BR-021, DEC-M4-010, DEC-M4-012
Access: Writes: M5 only, **PM only** (`project.approverList.edit`). Reads: `can(…, 'run.approve', …)` (M5) for M4's decision; M5 notification rule for `run.awaiting_approval` (ADR-028 rule 6).

| Field | Type | Notes |
|---|---|---|
| `project_id` | UUID → `projects` | composite primary key part |
| `user_id` | UUID → `users` | composite primary key part; must be a `developer` member (service check) |
| `added_by_user_id` | UUID → `users` | the PM |
| `created_at` | timestamp | |

Changes are audited `m5.project.approver_list_changed`. Developer → PM role change removes the row (ADR-027 rule 4.4).

### T-10 `platform.audit_events` — single append-only audit log
Owner: M5 · DECIDED (IMP-D-022 A; ADR-021 rule 1; ADR-028 rules 1–2) · Serves: FR-M5-018, FR-M5-079…082, FR-M4-032…035, FR-M4-048, FR-M2-042, FR-M1-077, FR-M1-081, NFR-018, BR-017, ENT-009, DEC-M5-009, DEC-M5-011
Access: Writes: all modules only through `recordAuditInTx(tx, event)` (same transaction as the change) or `recordAuditStandalone(event)` (refusals, signer). Reads: M5 audit search, release report, dashboard activity.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `occurred_at` | timestamp | set by the database |
| `actor_type` | code(ActorType) | `user` / `system` |
| `actor_user_id` | UUID → `users`, nullable | set when `actor_type = user` |
| `actor_component` | text, nullable | set when `actor_type = system`, e.g. `m4.auto-approval`, `m1.github-webhook` |
| `on_behalf_of_user_id` | UUID, nullable | e.g. the requester of a deployment signed by the worker |
| `action` | code(AuditAction) | closed catalogue `<module>.<resource>.<verb>` (ADR-028 rule 4) |
| `resource_type` | code(AuditResourceType) | |
| `resource_id` | UUID | polymorphic, **no FK** |
| `organization_id` | UUID → `organizations` | |
| `project_id` | UUID → `projects`, nullable | null for org-level events |
| `details` | JSON | typed per action with `schemaVersion`; never secrets (ADR-028 rule 2.3) |
| `correlation_id` | text | request/job correlation |
| `operation_key` | text, nullable | unique together with `action` (retried jobs) |

Immutability: **append-only** — app role has INSERT/SELECT only, trigger blocks UPDATE/DELETE (ADR-021). No `updated_at`. Kept after project/org tombstone.

### T-11 `platform.notifications` — in-app inbox
Owner: M5 · DECIDED (IMP-D-023 A; ADR-028 rule 5) · Serves: FR-M5-016, FR-M5-017, FR-M5-068…078, FR-M4-041…043, FR-M3-059, FR-M3-068, FR-M2-040, ENT-008, DEC-M4-012, DEC-M1-017
Access: Producers (M1–M4) call `publishNotificationInTx(tx, …)`, which enqueues `m5.deliver-notification`; **only that M5 handler inserts rows**. Reads/updates: the recipient through M5's inbox API.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `recipient_user_id` | UUID → `users` | resolved by M5 at delivery; current project members only |
| `organization_id` | UUID → `organizations` | |
| `project_id` | UUID → `projects`, nullable | |
| `type` | code(NotificationType) | ADR-028 rule 7 |
| `resource_type`, `resource_id` | code(AuditResourceType) / UUID | polymorphic, no FK |
| `title`, `body` | text | no secrets |
| `link` | text | app-relative path; access re-checked on open |
| `source_event_id` | UUID | producer's `eventId` |
| `created_at` | timestamp | |
| `read_at` | timestamp, nullable | only mutable field |

Keys: unique `(source_event_id, recipient_user_id)`.

### T-12 `platform.idempotency_keys`
Owner: M5 · DECIDED (ADR-007 rule 12; IMP-D-024 A; schema per ADR-004 rule 2 ASSUMPTION resolved here: `platform`) · Serves: NFR-008, FR-M2-039, FR-M4-029, BR-011, DEC-M2-003, DEC-M5-009
Access: written and read only by M5: the global idempotency interceptor, and C-039 `IdempotencyStore` (`claimInTx` / `completeInTx`, inside the caller's transaction) for a command that owns its key (C-012, #208). Modules never touch the table. Business uniqueness still comes from each module's own keys (§3). A C-039 row has `method = COMMAND`, `path` = the operation name, and a fingerprint of operation, organization, project, resource and payload (canonical JSON); `response_status` is 200.

| Field | Type | Notes |
|---|---|---|
| `actor_user_id` | UUID → `users` | composite primary key part |
| `key` | text | client UUID from `Idempotency-Key`; composite primary key part |
| `request_fingerprint` | text | SHA-256 of method + path + body |
| `method`, `path` | text | |
| `state` | code(IdempotencyState) | `in_progress` / `completed` |
| `response_status` | integer, nullable | |
| `response_body` | JSON, nullable | size-capped; never contains secrets (secrets are write-only) |
| `created_at`, `expires_at` | timestamp | `expires_at` = +24 h; purged by a periodic job (`QueueService.every`) |

---

## 5. M1 tables — schema `pipeline`

### T-13 `pipeline.github_installations`
Owner: M1 · DECIDED (IMP-D-008; ADR-018 rule 1; ADR-026 rule 11) · Serves: FR-M1-005, FR-M1-006, FR-M1-012, FR-M1-077, FR-M5-008, ENT-010
Access: Writes: M1 (install callback, `installation` webhooks, org-delete hook in M5's transaction). Reads: M5 through `m1.github.getOrgInstallation(ctx, orgId)`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `organization_id` | UUID → `platform.organizations` | cross-module FK |
| `github_installation_id` | bigint | GitHub's installation ID |
| `github_account_login` | text | |
| `repo_access` | code(GithubRepoAccess) | `all` / `selected` (PROPOSED codes) |
| `status` | code(ConnectionStatus) | `connected` / `disconnected` |
| `connected_by_user_id` | UUID → `users` | |
| `created_at`, `updated_at` | timestamp | |
| `disconnected_at` | timestamp, nullable | |
| `unlinked_at` | timestamp, nullable | set by org delete (ADR-024 rule 4.4, PROPOSED field name) |

Keys: `github_installation_id` unique among rows with `unlinked_at` null — an installation can't be linked to two organizations (ADR-018 rule 1.3). App secrets are not here (M1-private `github_app_credentials`).

### T-14 `pipeline.repositories`
Owner: M1 · DECIDED (IMP-D-008; ADR-026 rules 7, 11) · Serves: FR-M1-008…012, FR-M5-008, ENT-011, DEC-M1-009, DEC-M1-019
Access: Writes: M1 (`m1.repositories.linkInTx` inside M5's createProject transaction; webhooks). Reads: M5 through `m1.repositories.listGranted` (wizard) and `m1.github.getProjectSourceStatus(ctx, projectId)`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | **unique**: one repository per project, never changed (DEC-M1-019) |
| `installation_id` | UUID → `github_installations` | |
| `github_repo_id` | bigint | stable across renames |
| `full_name` | text | `owner/name`, refreshed on rename |
| `default_branch` | text | information only; release branch is always `main` (OQ-27) |
| `status` | code(ConnectionStatus) | `connected` / `disconnected` |
| `last_error` | text, nullable | safe message, no tokens |
| `created_at`, `updated_at` | timestamp | |

Keys: `project_id` is unique. `github_repo_id` is unique among rows with `status = 'connected'`, so a GitHub repository backs at most one connected ChainOps project (M1 owner decision, 2026-12-06). A disconnected row does not reserve the GitHub repository. The `(project_id, github_repo_id)` binding cannot be changed after insert (DEC-M1-019).

### T-15 `pipeline.webhook_deliveries`
Owner: M1 · DECIDED (ADR-018 rule 3; IMP-D-008) · Serves: FR-M1-023, FR-M1-027, NFR-009, ENT-013, DEC-M1-016
Shared only through its FK to `pipeline_runs` (same module) and the "Project archived/deleted" results that depend on M5 C-002 `assertProjectActiveInTx`. Otherwise M1-private; field details beyond the dedup key are LATER (M1 backlog, IMP-D-008).

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `delivery_id` | text, nullable | **unique when not null** — `X-GitHub-Delivery` of a **verified** delivery; the dedup key and replay window. Null on `invalid_signature` rows |
| `claimed_delivery_id` | text, nullable | `invalid_signature` rows only; validated `^[0-9a-f-]{1,64}$`; **not unique** (ADR-018 r3.7) |
| `event` | text | GitHub event name (`push`, `installation`, …) |
| `repository_id` | UUID → `repositories`, nullable | null for unknown repositories |
| `branch`, `commit_sha` | text, nullable | commit = 40 lowercase hex |
| `result` | code(WebhookDeliveryResult) | DECIDED (G2-01 = B); never `duplicate_ignored` (display only) |
| `duplicate_count` | integer, default 0 | incremented on the original row for each duplicate delivery (ADR-018 r3.3) |
| `last_duplicate_at` | timestamp, nullable | |
| `run_id` | UUID → `pipeline_runs`, nullable | set when a run was created |
| `received_at` | timestamp | |

Lifecycle: insert, plus the duplicate counter update; rows older than 30 days are deleted (ADR-018 rule 3.4). **No payload is ever stored.** Invalid-signature rows hold metadata only, capped at 100 per hour per install (ADR-018 rule 3.7, G2-01 = B).

### T-16 `pipeline.pipeline_configs` — versioned pipeline configuration
Owner: M1 · DECIDED (IMP-D-009 A; ADR-026 rule 4) · Serves: FR-M1-013…018, ENT-012, BR-003, NFR-003, DEC-M1-012
Access: Writes: M1 (save; `m1.pipelineConfigs.createInitialInTx` inside createProject). Reads: M5 wizard via `m1.pipelineConfigs.validate`; M4/M5 via `RunEvidence.configVersionId` (`m1.runs.getEvidence`).

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `version` | integer | next = max + 1; **unique `(project_id, version)`** |
| `root_directory` | text | |
| `node_version` | code(RunnerNodeVersion) | `22` / `24` / `26`, default `24` (OQ-14) |
| `install_command`, `build_command`, `test_command` | text | |
| `trigger_branch` | text | always `main` (OQ-27) |
| `created_by_user_id` | UUID → `users` | |
| `created_at` | timestamp | |

Immutable once saved (evidence; no `updated_at`). Build-variable values are not versioned (OQ-31).

### T-17 `pipeline.pipeline_runs`
Owner: M1 · DECIDED (IMP-D-010 option A; ADR-022 rule 1.2; ADR-026 rules 1–4, 8, 12) · Serves: FR-M1-028…051, FR-M1-073, FR-M4-022, BR-003, BR-007, NFR-003, NFR-012, ENT-014, DEC-M1-003, DEC-M1-012, DEC-M1-014, DEC-M1-017
Access: Writes: M1 only (webhook ingress, manual run, rerun, `m1.runs.createFirstRunInTx`, run job, `m1.runs.cancelQueuedForArchiveInTx`). Reads: M4 via `m1.runs.getEvidence(ctx, runId)` and the stage-time `RunEvidence`; M2 via M1 run summaries (`m1.runs.getRunSummaries`) for deploy selection and preflight; M5 dashboard via `getDashboardSummary`; release report via `getEvidence`. FK target for M4 and M2 tables.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `run_number` | integer | **unique `(project_id, run_number)`** |
| `trigger` | code(RunTrigger) | `push` / `manual` / `rerun` (first run = `manual`, ADR-024 rule 6.2; Conflict C-7) |
| `rerun_of_run_id` | UUID → `pipeline_runs`, nullable | set when `trigger = rerun` |
| `triggered_by_user_id` | UUID → `users`, nullable | manual starter, or pusher matched by email; null = no match ("run's author", ADR-026 rule 12) |
| `github_pusher_login` | text, nullable | shown when no user matched |
| `commit_sha` | text, nullable | 40 lowercase hex; null only until checkout for the first run (ADR-024 rule 6.3, PROPOSED L4) |
| `branch` | text | `main` for anything that can be approved |
| `config_version_id` | UUID → `pipeline_configs` | bound at creation, never changes |
| `status` | code(RunStatus) | `queued` / `running` / `finished` |
| `outcome` | code(RunOutcome), nullable | **written once** (compare-and-set where null) |
| `outcome_reason` | text, nullable | short code, e.g. `worker_interrupted`, `project_archived`, `limit_exceeded:<limit>`, `dependency_install_failed` |
| `tests_passed`, `tests_failed` | integer, nullable | |
| `tool_versions` | JSON | node, hardhat, solc[], slither (evidence) |
| `build_variable_names` | text list | names only, never values (OQ-31) |
| `correlation_id` | text | |
| `created_at` | timestamp | = queued at |
| `started_at`, `outcome_at`, `finished_at` | timestamp, nullable | |
| `cancel_requested_by_user_id`, `cancel_requested_at` | UUID / timestamp, nullable | null user + reason = archive cancel |
| `updated_at` | timestamp | progress only; frozen after `finished` |

Not columns (DECIDED, ADR-022 rule 1.2): `approval_status`, `approval_source`, `policy_result`. Lifecycle: never deleted or edited after `finished`; outcome never rewritten (BR-003). Other modules decide on `outcome` only, never `status` (ADR-026 rule 1.7).

### T-18 `pipeline.pipeline_stages`
Owner: M1 · DECIDED (IMP-D-011 A; ADR-026 rules 1.2, 13.4) · Serves: FR-M1-032…046, FR-M4-005, ENT-015, DEC-M1-004
Access: Writes: M1 only — M4 returns stage results (`runSlither`, `evaluatePolicy` results) and M1 persists them. Reads: M4/M5 through `m1.runs.getEvidence` / run detail reads.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `run_id` | UUID → `pipeline_runs` | |
| `project_id` | UUID → `platform.projects` | |
| `name` | code(StageName) | six fixed stages; **unique `(run_id, name)`** |
| `position` | integer | 1–6 in the fixed order |
| `status` | code(StageStatus) | all six rows created `pending` with the run (PROPOSED) |
| `started_at`, `finished_at` | timestamp, nullable | |
| `duration_ms` | integer, nullable | |
| `log_storage_key` | storage key, nullable | `logs/<projectId>/<runId>/<stage>.log` (ADR-012) |
| `is_log_truncated` | boolean | 5 MB/stage cap (OQ-13) |
| `summary` | text, nullable | masked short text (e.g. "dependency install failed") |
| `updated_at` | timestamp | frozen after the run is `finished` |

### T-19 `pipeline.artifacts`
Owner: M1 · DECIDED (IMP-D-012 A; ADR-026 rules 6, 9; OQ-30) · Serves: FR-M1-052…058, BR-004, NFR-007, ENT-016, DEC-M1-013
Access: Writes: M1 run job only. Reads: `m1.artifacts.listForRun`, `m1.artifacts.get` (ABI for M3/M4/M5, constructor form for M2), `m1.artifacts.getDeployableArtifact` (M2 preflight and signer; re-hashes bytes). FK target of `deploy.deployments`, `deploy.registry_entries`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `run_id` | UUID → `pipeline_runs` | |
| `project_id` | UUID → `platform.projects` | |
| `contract_name` | text | |
| `source_file` | text | repo-relative path |
| `kind` | code(ArtifactKind) | `deployable` / `test_only` (path rule, OQ-30) |
| `storage_key` | storage key | `artifacts/<projectId>/<sha256>` (content-addressed) |
| `sha256` | sha256 | of the exact stored file bytes |
| `size_bytes` | integer | |
| `compiler_version` | text | solc version |
| `compiler_settings` | JSON | optimizer, runs, EVM version (evidence) |
| `created_at` | timestamp | |

Keys: **unique `(run_id, source_file, contract_name)`**. Immutable (no `updated_at`). Empty-bytecode contracts are not stored. Files kept for the life of the project, including after tombstone.

### T-20 `pipeline.environments`
Owner: M1 · DECIDED (IMP-D-013 A; ADR-016 rule 5; ADR-026 rule 11; ADR-023 rule 3.7) · Serves: FR-M1-059…066, FR-M1-070, BR-008, BR-010, NFR-010, ENT-017, DEC-M1-006, DEC-M1-007, DEC-M1-018, DEC-M1-020
Access: Writes: M1 only. Reads: `m1.environments.getDescriptor(ctx, environmentId)` / `listForProject` (M2, M3, M5) — **no RPC URL, no key** in any read; RPC access only through `m1.rpc.clientFor(ctx, environmentId, 'deploy' | 'monitor')`. FK target of `deploy.*`, `monitor.watchers`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `name` | text | unique per project (PROPOSED) |
| `network` | code(Network) | `local_hardhat` / `sepolia` |
| `chain_id` | bigint | 31337 / 11155111 (CHECK matches `network`) |
| `rpc_url_ciphertext` | ciphertext, nullable | **M1-only column**, purpose `rpc-url`; null for Local (fixed `http://hardhat-node:8545`) |
| `explorer_url` | text, nullable | validated `https:` (or `http:` local) |
| `confirmations` | integer | Local 1, Sepolia 2 (BR-008) |
| `deploy_rule_summary` | text | target-eligibility description only, never an approval bypass (DEC-M1-020) |
| `is_watcher_auto_start` | boolean, default true | "Start a watcher for contracts deployed here" (C-04) |
| `connection_status` | code(EnvironmentConnectionStatus) | default `not_checked` |
| `connection_checked_at` | timestamp, nullable | |
| `created_by_user_id` | UUID → `users` | |
| `created_at`, `updated_at` | timestamp | |

Changes audited `m1.environment.changed` (never the URL). Deletion: none in MVP (FKs RESTRICT; LATER M1 backlog).

### T-21 `pipeline.deployer_wallets`
Owner: M1 · DECIDED (IMP-D-013 A; ADR-016 rules 1, 4; ADR-025 rule 9; ADR-017 rule 3; ADR-028 rule 7) · Serves: FR-M1-064…071, BR-010, NFR-010, ENT-018, DEC-M1-011, DEC-M1-018
Access: Writes: M1 (wallet-generation job, key replacement, crypto-shred hook `m1.wallets.destroyKeysForProjectInTx`, balance-low flag). Reads: M2 through the environment descriptor (`walletAddress`, `walletGeneration`) and `m1.wallets.getBalance`; the signer (M1) only. FK target of `deploy.deployments.wallet_id`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `environment_id` | UUID → `environments` | |
| `project_id` | UUID → `platform.projects` | |
| `address` | address | kept forever |
| `generation` | integer | 1, 2, … per environment; **unique `(environment_id, generation)`** |
| `key_source` | code(WalletKeySource) | `builtin` (Local account #0, no stored key) / `generated` |
| `private_key_ciphertext` | ciphertext, nullable | **M1-only column**, purpose `deployer-key`, wallet root key, worker only; null for `builtin`; cleared by crypto-shred |
| `status` | code(WalletStatus) | `active` / `retired`; **at most one `active` per environment** (partial unique) |
| `key_destroyed_at` | timestamp, nullable | project/org delete (ADR-024 rules 3.4, 4.5) |
| `balance_low_flagged_at` | timestamp, nullable | set when a read < 0.02 ETH sends `wallet.balance_low`; cleared by a read ≥ 0.02 ETH (OQ-39) |
| `created_at` | timestamp | |
| `replaced_at` | timestamp, nullable | set when retired |
| `updated_at` | timestamp | |

Rules: a Sepolia environment with no `active` row is shown as "generating" (ADR-016). Replacement refused while `m2.attempts.hasUnresolvedForWallet(chainId, address)` is true. Retired keys never sign again (signer checks `generation`).

---

## 6. M4 tables — schema `governance`

Table names follow ADR-022 rule 1.2 (DECIDED): S-REQ `release_policies` (ENT-023) = `policy_versions`; S-REQ `policy_results` (ENT-024) = `policy_evaluations`; S-REQ `approvals` (ENT-025) = `run_approvals` + `run_governance`.

### T-22 `governance.security_scans`
Owner: M4 · DECIDED (IMP-D-015 A; ADR-022 rule 6.3; ADR-026 rule 13) · Serves: FR-M4-001…006, ENT-021, NFR-020
Access: Writes: M4 inside `m4.stages.runSlither` (called by M1's run job). Reads: M1 gets the result object (never the table); M5 via `m4.scans.getForRun(runId)` and `getDashboardSummary`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key (`scanId`) |
| `run_id` | UUID → `pipeline.pipeline_runs` | **unique** (one scan per run) |
| `project_id` | UUID → `platform.projects` | |
| `commit_sha` | text | must equal the run's commit |
| `branch` | text | presence is computed only for `main` scans |
| `tool` | code(ScanTool) | `slither` |
| `tool_version` | text | |
| `status` | code(ScanStatus) | `running` / `succeeded` / `failed` |
| `failure_reason` | code(ScanFailureReason), nullable | `timeout` / `tool_error` / `unreadable_output`; set only when `failed` |
| `finding_counts` | JSON | counts per severity (evidence copy) |
| `started_at`, `finished_at` | timestamp | |
| `created_at`, `updated_at` | timestamp | frozen once `succeeded`/`failed` |

A run that stopped before Slither has no row.

### T-23 `governance.findings`
Owner: M4 · DECIDED (IMP-D-015 A; ADR-027 rule 1; OQ-35) · Serves: FR-M4-007…015, BR-005, ENT-022, DEC-M4-002, DEC-M4-003
Access: Writes: M4 only. Reads: M5 dashboard (counts), release report, M4 UI. Field details beyond identity/presence/acknowledgement are LATER (M4 backlog).

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `identity_hash` | text | the observation fingerprint: hash of (detector, file, contract, code evidence), no line numbers (#222); **unique `(project_id, identity_hash)`** |
| `detector` | text | Slither check name (S-REQ "code") |
| `severity` | code(FindingSeverity) | |
| `confidence` | code(FindingConfidence) | stored separately (ADR-022 rule 6.1) |
| `title` | text | rendered as text only |
| `file`, `line`, `contract` | text / integer / text, nullable | repo-relative; null when Slither gives no location (PROPOSED, #222) |
| `presence` | code(FindingPresence) | from complete `main` scans only |
| `first_seen_run_id`, `last_seen_run_id` | UUID → `pipeline.pipeline_runs` | first seen = first run recorded; immutable |
| `fixed_in_run_id` | UUID → `pipeline.pipeline_runs`, nullable | |
| `acknowledged_at`, `acknowledged_by_user_id`, `acknowledgement_note` | timestamp / UUID / text, nullable | PM only, reversible, cleared when `fixed` |
| `created_at`, `updated_at` | timestamp | |

Per-scan observations and history ("reappeared") are M4-private tables.

### T-24 `governance.policy_versions` (S-REQ `release_policies`)
Owner: M4 · DECIDED (IMP-D-016 A; ADR-022 rules 5, 7) · Serves: FR-M4-016…021, FR-M4-048, FR-M4-049, BR-022, ENT-023, DEC-M4-004, DEC-M4-011
Access: Writes: M4 (policy save, PM; `m4.policies.createDefaultInTx` inside createProject). Reads: M4 evaluator; others via `getRunGovernance` (`policyVersion`) and the report.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `version` | integer | **unique `(project_id, version)`**; current = highest |
| `rules` | JSON | rule bodies (grammar LATER, M4 backlog); default v1 = block High, review Medium |
| `require_human_approval` | boolean, default true | governance setting, PM only; Local only effect |
| `reevaluate_pending_requested` | boolean | the "Reevaluate pending runs?" answer saved with the version |
| `created_by_user_id` | UUID → `users` | the PM; the project creator for v1 |
| `created_at` | timestamp | |

Immutable (insert-only); a toggle change saves a new version.

### T-25 `governance.policy_evaluations` (S-REQ `policy_results`)
Owner: M4 · DECIDED (IMP-D-017 A; ADR-022 rules 5.1, 7; ADR-026 rule 13) · Serves: FR-M4-018…021, FR-M4-049, BR-005, ENT-024, DEC-M4-004
Access: Writes: M4 (`m4.stages.evaluatePolicy`, reevaluation). Reads: via `getRunGovernance`, `m4.gate.checkRunForTarget`, report.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key (`policyEvaluationId`) |
| `run_id` | UUID → `pipeline.pipeline_runs` | |
| `project_id` | UUID → `platform.projects` | |
| `policy_version_id` | UUID → `policy_versions` | bound at Policy-stage start |
| `scan_id` | UUID → `security_scans`, nullable | |
| `decision` | code(PolicyDecision) | |
| `reasons` | JSON | matched rules, Review-required reasons |
| `trigger` | code(PolicyEvaluationTrigger) | `stage` / `reevaluation`; **unique `(run_id)` where `trigger = stage`** |
| `supersedes_evaluation_id` | UUID → `policy_evaluations`, nullable | set on reevaluation |
| `evaluated_at` | timestamp | = `created_at` |

Immutable; reevaluation inserts a new row (never updates).

### T-26 `governance.run_governance` — current approval entry per run
Owner: M4 · DECIDED (ADR-022 rules 1–4, 7; IMP-D-018) · Serves: FR-M4-022…031, FR-M4-048, FR-M4-049, BR-002, BR-006, BR-007, BR-022, ENT-025, DEC-M4-006, DEC-M4-008, DEC-M4-011
Access: Writes: M4 only (`m4.governance.onRunFinalizedInTx` called by M1 in the outcome transaction; `m4.approvals.decideRun`; reevaluation). Reads: `m4.governance.getRunGovernance(ctx, runIds[])` (M1, M2, M5), `m4.gate.checkRunForTarget` (M2 preflight, M2 submit job, M1 signer). The signer trusts only this persisted row (ADR-017).

| Field | Type | Notes |
|---|---|---|
| `run_id` | UUID → `pipeline.pipeline_runs` | **primary key** (one entry per run) |
| `project_id` | UUID → `platform.projects` | |
| `approval_status` | code(ApprovalStatus) | `pending_approval` / `approved` / `rejected` |
| `approval_source` | code(ApprovalSource), nullable | `human` / `system`; set when `approved` or `rejected` |
| `current_policy_evaluation_id` | UUID → `policy_evaluations` | |
| `closed_by_reevaluation_at` | timestamp, nullable | PROPOSED (D1): run left the queue because reevaluation returned Blocked |
| `closed_by_evaluation_id` | UUID → `policy_evaluations`, nullable | PROPOSED (D1) |
| `decided_at` | timestamp, nullable | last decision |
| `row_version` | integer | optimistic check; row is also locked `FOR UPDATE` |
| `created_at`, `updated_at` | timestamp | |

Runs that never enter approval have **no row** (shown "—"). Rows are never deleted; final states never change (ADR-022 rule 4.4).

### T-27 `governance.run_approvals` — decision log
Owner: M4 · DECIDED (ADR-022 rule 1.3; IMP-D-018) · Serves: FR-M4-028…035, FR-M4-048, BR-021, NFR-020, ENT-025, AC-M4.4.F02-01…05, DEC-M4-009
Access: Writes: M4 only. Reads: via `getRunGovernance` / `checkRunForTarget` (`approverUserId`, `approvedAt`), report, M4 UI.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `run_id` | UUID → `pipeline.pipeline_runs` | |
| `project_id` | UUID → `platform.projects` | |
| `decision` | code(ApprovalDecision) | `approved` / `rejected` |
| `source` | code(ApprovalSource) | `human` / `system`; `system` only with `approved` |
| `reviewer_user_id` | UUID → `users`, nullable | null exactly when `source = system` |
| `is_self_approval` | boolean | from `can()` `isSelfApproval` |
| `note` | text, nullable | optional on approve |
| `reason` | text, nullable | **required** when `rejected` |
| `policy_version_id` | UUID → `policy_versions` | version at decision time |
| `created_at` | timestamp | |

Keys: at most one `human` row per run and at most one `system` row per run (partial uniques). Insert-only.

---

## 7. M2 tables — schema `deploy`

### T-28 `deploy.deployments` — deployment attempts (+ signing journal + Registry sync)
Owner: M2 · DECIDED (IMP-D-019 A; ADR-025 rules 2–6, 8; ADR-017 rule 4) · Serves: FR-M2-031…047, BR-009, BR-011, BR-019, BR-020, BR-023, NFR-013, NFR-014, ENT-026, DEC-M2-001, DEC-M2-003, DEC-M2-004, DEC-M2-009, DEC-M2-012
Access: Writes: M2 only ("Deploy now" command after preflight; `m2.submit-deployment`, confirm and reconcile jobs; Registry sync). Reads: M5 archive/org delete via `m2.deployments.hasPendingOrUnknownAttempts(tx, projectId)`; M1 key replacement via `m2.attempts.hasUnresolvedForWallet(chainId, address)`; M1 signer via `m2.attempts.isAwaitingSignature(id)`; M5/report via `m2.registry.getReleaseEvidence` and `getDashboardSummary`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key (= attempt ID, idempotency anchor, job `singletonKey`) |
| `project_id` | UUID → `platform.projects` | |
| `run_id` | UUID → `pipeline.pipeline_runs` | |
| `artifact_id` | UUID → `pipeline.artifacts` | Kind `deployable` |
| `artifact_sha256` | sha256 | fingerprint at request time (frozen) |
| `environment_id` | UUID → `pipeline.environments` | |
| `network` | code(Network) | frozen copy for history |
| `chain_id` | bigint | frozen |
| `wallet_id` | UUID → `pipeline.deployer_wallets` | |
| `wallet_address` | address | frozen; serialization key `<chainId>:<address>` |
| `wallet_generation` | integer | frozen; signer refuses stale |
| `contract_name` | text | frozen |
| `constructor_args` | JSON | **immutable** (BR-009) |
| `value_wei` | wei | 0 unless payable |
| `gas_limit` | bigint | estimate × 1.2 |
| `max_fee_per_gas_wei`, `max_priority_fee_per_gas_wei`, `max_cost_wei` | wei | ADR-025 rule 8 |
| `requested_by_user_id` | UUID → `users` | the deployer |
| `status` | code(DeploymentStatus) | `pending` / `confirmed` / `failed` / `unknown` |
| `stage` | code(DeploymentStage), nullable | `queued` / `submitted` / `confirming`; set only while `pending` |
| `failure_reason` | code(DeploymentFailureReason), nullable | set only when `failed` |
| `failure_detail_code` | text, nullable | e.g. `APPROVAL_REJECTED`, `PERMISSION_REVOKED` |
| `error_message` | text, nullable | safe text |
| `nonce` | bigint, nullable | journaled before signing |
| `raw_signed_tx` | text, nullable | hex; **stored before broadcast**; never re-signed (BR-019) |
| `tx_hash` | hash32, nullable | |
| `signed_at`, `submitted_at`, `confirmed_at`, `failed_at`, `unknown_at` | timestamp, nullable | |
| `registry_sync_status` | code(RegistrySyncStatus), nullable | empty until `confirmed` |
| `registry_sync_error` | text, nullable | |
| `correlation_id` | text | |
| `created_at`, `updated_at` | timestamp | |

Keys: primary key; PROPOSED backstop: at most one row with status `pending` or `unknown` per `(chain_id, wallet_address)` (BR-019; the preflight check is the main guard). Not unique on `(chain_id, wallet_address, nonce)` because a Local reset reuses nonces. Lifecycle: no edit, no cancel (OQ-32); every attempt kept; frozen columns never change; state columns follow the DeploymentStatus machine.

### T-29 `deploy.transactions` — chain evidence for one attempt
Owner: M2 · PROPOSED shape (IMP-D-019 accepted the table; 1:1 is new, see note) · Serves: FR-M2-035…041, BR-011, ENT-027, DEC-M2-003
Access: Writes: M2 only. Reads: M5 report via `getReleaseEvidence`; M2 UI. M3 never uses it (M3 has its own `contract_transactions`, ADR-023 rule 6.3).

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `deployment_id` | UUID → `deployments` | **unique** (PROPOSED: one transaction per attempt, because an attempt is never re-signed — ADR-017 rule 4.5) |
| `project_id` | UUID → `platform.projects` | |
| `environment_id` | UUID → `pipeline.environments` | |
| `chain_id` | bigint | |
| `tx_hash` | hash32 | **unique `(environment_id, tx_hash)`** (DB-11) |
| `signer_address` | address | |
| `nonce` | bigint | |
| `block_number` | bigint, nullable | |
| `block_hash` | hash32, nullable | used for Local reset detection |
| `confirmations` | bigint, nullable | last computed (c = head − b + 1) |
| `receipt_status` | code(ReceiptStatus), nullable | `success` / `reverted` |
| `gas_used` | bigint, nullable | |
| `effective_gas_price_wei`, `fee_wei` | wei, nullable | |
| `receipt` | JSON, nullable | raw receipt (evidence) |
| `created_at` | timestamp | row written with the signed bytes |
| `receipt_at` | timestamp, nullable | |
| `updated_at` | timestamp | frozen after the attempt is final |

### T-30 `deploy.registry_entries` — Contract Registry
Owner: M2 · DECIDED (IMP-D-020 A; ADR-025 rules 5–7; OQ-26; ADR-027 rule 3) · Serves: FR-M2-047…059, BR-011, BR-012, BR-018, ENT-028, DEC-M2-005, DEC-M2-006
Access: Writes: M2 only (registration in the sync transaction; supersession; reset marking). Reads: M3 via the handoff payload and M2 Registry reads; M5 via `m2.registry.getReleaseEvidence(ctx, registryEntryId)` and `getDashboardSummary` (latest release = newest `active` per environment). FK target of `monitor.watchers`, `monitor.alert_rules`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key (= release ID, report key) |
| `project_id` | UUID → `platform.projects` | |
| `deployment_id` | UUID → `deployments` | **unique** (one entry per confirmed attempt; replay returns the existing row) |
| `run_id` | UUID → `pipeline.pipeline_runs` | evidence chain |
| `artifact_id` | UUID → `pipeline.artifacts` | ABI source for M3 |
| `environment_id` | UUID → `pipeline.environments` | |
| `network` | code(Network) | |
| `chain_id` | bigint | |
| `contract_name` | text | family part |
| `version` | integer | v1, v2… per family; **unique `(project_id, environment_id, contract_name, version)`** |
| `address` | address | not unique (Local reset reuses addresses) |
| `tx_hash` | hash32 | |
| `deploy_block_number` | bigint | watcher start block |
| `deploy_block_hash` | hash32 | reset detection |
| `status` | code(RegistryStatus) | `active` / `superseded` / `local_network_reset`; at most one `active` per family (partial unique) |
| `superseded_by_entry_id` | UUID → `registry_entries`, nullable | |
| `superseded_at`, `reset_detected_at` | timestamp, nullable | |
| `registered_at` | timestamp | = `created_at` |
| `updated_at` | timestamp | only status columns change |

Identity columns never change; versions never reused (BR-012). Registry sync status is on `deployments`, not here (ADR-025 rule 6.1).

---

## 8. M3 shared parts — schema `monitor`

### T-31 `monitor.watchers` — monitored-contract link and watcher status
Owner: M3 · DECIDED (IMP-D-021 A; ADR-023 rules 1–3, 9, 10) · Serves: FR-M3-001…012, FR-M3-026, FR-M3-033, FR-M3-044, FR-M5-090, FR-M5-091, BR-013, BR-018, BR-023, ENT-029, DEC-M1-007, DEC-M2-013, DEC-M3-001
Access: Writes: M3 only (`m3.init-watcher` handoff from M2, manual Add Contract, loops, `m3.pause-watchers-for-archive`, `m3.resume-watchers-for-restore`, reconcile). Reads by others **only** through the read model `m3.watchers.getStatusForRegistryEntries(ctx, registryEntryIds[])` → per entry `{watcherId, state | null, pauseReason?, lastIndexedBlock?, lagBlocks?, updatedAt}`; `null` is shown as the label "Not monitored". Dashboard counts via M3 `getDashboardSummary`.

| Field | Type | Notes |
|---|---|---|
| `id` | UUID | primary key |
| `project_id` | UUID → `platform.projects` | |
| `registry_entry_id` | UUID → `deploy.registry_entries` | **unique** — the monitored-contract link; handoff idempotency key |
| `environment_id` | UUID → `pipeline.environments` | RPC through `m1.rpc.clientFor(…, 'monitor')` |
| `chain_id` | bigint | |
| `contract_address` | address | |
| `state` | code(WatcherState) | six states |
| `pause_reason` | code(WatcherPauseReason), nullable | set only when `paused` |
| `start_block` | bigint | = entry's deployment block |
| `last_indexed_block` | bigint, nullable | checkpoint |
| `last_indexed_block_hash` | hash32, nullable | reorg check |
| `checkpoint_saved_at` | timestamp, nullable | ≤ every 30 min when idle |
| `confirmations` | integer | ≥ environment value |
| `poll_interval_ms` | integer | 2000 Local / 12000 Sepolia |
| `lag_threshold_blocks` | integer | 5 Local / 10 Sepolia |
| `last_error_code` | text, nullable | |
| `state_changed_at` | timestamp | |
| `created_by_user_id` | UUID, nullable | null = automatic handoff |
| `created_at`, `updated_at` | timestamp | |

Lifecycle: kept forever (removal is LATER-M3-020). Archive pauses with `project_archived`; restore resumes only those.

---

## 9. pg-boss schema note

- Schema `pgboss` is created and upgraded **only by the migrate step** as `chainops_migrator` (`migrate: true`), never by `api`/`worker` (`migrate: false`, `createSchema: false`) (DECIDED, ADR-006 rule 8, ADR-008 rule 3). This supersedes IMP-D-025's "migrated by pg-boss in the worker".
- Drizzle never defines or diffs it (ADR-004 rule 1). Mechanism owner: M1 (`QueueService`); each module owns its queues' handlers and payload schemas (ADR-008 rule 5).
- No module queries `pgboss.*` tables. There is **no separate outbox table**: pg-boss jobs inserted in the business transaction (`sendInTx`, `fromDrizzle(tx, sql)`) are the outbox (ADR-008 rule 20).
- Job payloads carry IDs only, never secrets or tokens (ADR-016 rule 3.4, ADR-019 rule 7.2). Backups include the schema. Queue list: `04-Contracts/Jobs-and-Events.md`.

---

## 10. Not shared — LATER in the module backlog

These tables are private to one module: no other module reads or writes them and no other module's foreign key points at them. Their fields are designed during development (Phase 4 Deferred-Decisions backlogs).

| Module | Private tables (not shared — LATER in Mx backlog) |
|---|---|
| M5 | `email_verification_tokens`, `invitation_tokens` (link + email token hashes, ADR-019 rule 9.4) |
| M1 | `environment_variables` (build variables; IMP-D-014 LATER), `github_app_credentials` (encrypted App ID/PEM/webhook/client secret, ADR-016 rule 6), run lease/claim data if not on `pipeline_runs` |
| M4 | `finding_observations` (per-scan occurrences), `finding_history` ("reappeared", acknowledgement changes) |
| M2 | none in MVP |
| M3 | `watcher_subscriptions`, `contract_events`, `contract_transactions` (OQ-34), `watcher_failures`, `alert_rules`, `alert_rule_recipients`, `alerts`, `alert_status_history`, `alert_notes` |

Notes: `monitor.alert_rules` references `deploy.registry_entries` and `platform.users` (recipients) — an outgoing cross-module FK only; M5 changes recipients through `m3.rules.removeRecipientInTx`, never the table. M3 alert/event tables use M3's own enums (AlertState, AlertSeverity, AlertRuleType, WatcherFailureStatus) listed in the enums file because the dashboard and notifications display them.

---

## 11. Conflicts for the lead

Contradictions found between ADRs (or between an ADR and S-REQ). Not fixed in the ADRs; the default used in Phase 3 files is stated.

| ID | Conflict | Default used here |
|---|---|---|
| C-1 | ADR-005 rule 25 says removing a membership **deletes the row**; ADR-024 rule 4.3 says org delete "end[s] all org and project memberships (**marked removed; rows kept**)". There is no "removed" column in any ADR. | Memberships have no `removed_at`. Normal removal deletes the row (ADR-005). On org delete the rows are left unchanged; the org tombstone makes them unusable (`can()` treats a deleted org as not found). Lead to confirm or add `removed_at` to both membership tables. |
| C-2 | Network code spelling: ADR-005 rule 20 = `local_hardhat`; ADR-016 rule 5.1 and ADR-022 rule 8.1 TypeScript = `'local-hardhat'`. | Stored code and JSON value `local_hardhat` everywhere (DB-19, enums file). The contracts writer should use `local_hardhat` in `getDescriptor` and `checkRunForTarget`. |
| C-3 | ADR-017 rule 4.4(d) names an attempt state **"signed"**; ADR-025 rule 3.2 stage list is only Queued / Submitted / Confirming. | No stored `signed` stage. "Signed, not yet broadcast" = status `pending`, stage `queued`, `raw_signed_tx` not null. `isAwaitingSignature` = `pending` + `queued` + `raw_signed_tx` null. |
| C-4 | ADR-016 rule 3.1 lists "M3 alternative RPC URLs" as encrypted data; ADR-023 rule 8 says no alternative RPC in MVP and, if added, it is an M1 environment field, **never in M3**. | Follow ADR-023: no alternative-RPC column in MVP; none in M3. |
| C-5 | ADR-018 rules 2.4/3.3: invalid-signature and duplicate deliveries are **not stored**; S-REQ FR-M1-027 "every webhook delivery is listed" and the Figma results "Duplicate ignored", "Invalid signature". | Follow ADR-018 (security). Result codes exclude those two; the UI cannot show them. Errata/RCR candidate for FR-M1-027 wording. **Resolved at Gate 2 (G2-01 = B, 4 Dec):** metadata-only rows, see T-15. |
| C-6 | Actor shape differs: ADR-020 `Actor = {kind:'user'|'system'; job}`, ADR-002/ADR-008 `{kind, component}`, ADR-028 `{type:'user'|'system', component}`. | Stored column `actor_type` (`user`/`system`) + `actor_component`. Contracts writer to pick one TypeScript shape (recommend `kind` + `component`). |
| C-7 | First run trigger: ADR-024 rule 6.2 = "trigger Manual"; S-REQ ENT-014 "Automatic first"; IMP-D-010 proposed an `initial` code. | `manual` (ADR-024), first run recognisable as `run_number = 1`. |
| C-8 | ADR-005 rule 21 forbids `deleted_at` as a generic soft-delete column; ADR-024 uses `deleted_at` as the tombstone column name on projects/organizations. Consistent with ADR-005 rule 23, but a lint rule banning `deleted_at` would hit it. | Keep `deleted_at` on exactly `platform.projects` and `platform.organizations`; any lint rule allow-lists those two. |
| C-9 | IMP-D-025 (pg-boss migrates its own schema in the worker) vs ADR-006 rule 8 (migrate step only). | ADR-006 (later, accepted). IMP-D-025 text superseded. |
| C-10 | ADR-007 rule 7: every error code carries an owner prefix (`M2_…`, `PLATFORM_…`); ADR-020 `DenyReason`, ADR-022 rule 8.2 gate denial reasons and ADR-017 signer codes have **no prefix** (`POLICY_BLOCKED`, `SELF_APPROVAL_DISABLED`). | `Shared-Enums-and-States.md` lists the reason codes exactly as the ADRs spell them (values inside results, not HTTP `code`). The Error-Codes writer decides whether HTTP `code` adds the prefix (e.g. `M4_POLICY_BLOCKED`) or the reason is passed through. |
