# M5 data responsibilities

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

The §11 p.20 fields are a **preliminary logical baseline**, not final SQL columns/types/indexes or cascade rules. No fields below are invented. Constraints are explicit only where the specification provides them.

## users

- Purpose: Individual identity.
- Baseline fields: `id, full_name, email (unique), password_hash, terms_accepted_at`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created at registration; own details/password may change; account deletion policy unspecified.
- Security: Credentials and private account data; password_hash is not UI output.
- Consumers/UI: Create account; Sign in; Recover password; Profile, own account settings and sign out.

## password_reset_tokens

- Purpose: Account recovery authorization.
- Baseline fields: `user_id, token_hash, expires_at, used_at`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created for reset request; invalidated after use; expiry duration/retention unspecified.
- Security: Secret token proof; raw-token transport and storage handling not fully defined.
- Consumers/UI: Recover password.

## organizations

- Purpose: Tenant and team identity.
- Baseline fields: `id, name, slug (unique), team_size, owner_id`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created with Owner membership; details editable by Owner/Admin; deletion/ownership-transfer unspecified.
- Security: Organization metadata restricted to appropriate membership.
- Consumers/UI: Create organization; Select organizations and isolate resources; Manage organization details and integration shell; Fixed roles and shared backend authorization.

## organization_members

- Purpose: Organization role assignment.
- Baseline fields: `organization_id, user_id, role (owner / admin / member)`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Membership exists after acceptance or creator assignment; change permission fixed by §3.
- Security: Access-control data; no custom role schema.
- Consumers/UI: Create organization; Select organizations and isolate resources; Fixed roles and shared backend authorization; Invite and accept memberships; Manage members and fixed role assignments.

## projects

- Purpose: Project scope and governance settings.
- Baseline fields: `id, organization_id, name, description, framework, required_approvals (MVP: one decision), allow_self_approval (PM-controlled, default false)`; plus a project run-approver list and archived state (fields PROPOSED). (Updated Dec 2026 — RC-01, E-0109; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created through wizard; settings update; deletion confirmed but retention relation unresolved.
- Security: Organization/project-scoped metadata and access-sensitive governance configuration.
- Consumers/UI: Select organizations and isolate resources; Create project through five-step setup; Manage project settings and governance controls; Delete project with confirmation; Fixed roles and shared backend authorization; Aggregate authorized project dashboard.

## project_members

- Purpose: Per-project role assignment.
- Baseline fields: `project_id, user_id, role (pm / developer)`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Granted after applicable acceptance; role updates by permitted administrators; removal policy undefined.
- Security: Access-control data; role applies only to this project.
- Consumers/UI: Select organizations and isolate resources; Create project through five-step setup; Fixed roles and shared backend authorization; Invite and accept memberships; Manage members and fixed role assignments.

## invitations

- Purpose: Pending grant proposal.
- Baseline fields: `id, organization_id, project_id, email, role, status, expires_at`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created by authorized inviter; access begins only after acceptance; complete status vocabulary and token fields not specified.
- Security: Email and access-grant metadata; token scheme unresolved.
- Consumers/UI: Create project through five-step setup; Invite and accept memberships.

## notifications

- Purpose: Recipient-specific inbox record.
- Baseline fields: `id, recipient_id, organization_id, project_id, type, title, body, link, read_at`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created from module event; read_at updates with read action; retention/deletion unspecified.
- Security: Recipient-private content; links do not confer resource access.
- Consumers/UI: Route module events to in-app notifications; Notification bell, popup and inbox.

## audit_events

- Purpose: Shared attributable action evidence.
- Baseline fields: `id, actor_id, action, resource_type, resource_id, project_id, details, created_at`.
- Owner/writer: M5; readers use authorized M5 contracts.
- Lifecycle: Created through recordAudit; mutation/deletion/retention controls not specified by baseline.
- Security: Sensitive governance and activity evidence; exact detail redaction unresolved.
- Consumers/UI: Delete project with confirmation; Record shared cross-module audit events; Search audit trail and follow evidence.

## Relationships and traceability

`organizations.owner_id → users`; membership connects a user to organization and project roles; `projects.organization_id → organizations`; invitation context associates email/role with organization/project; notifications associate recipient and resource link with context; audit records associate actor/action/resource/project. These arrows express the logical meaning of the named baseline fields, not approved SQL foreign-key actions.

The release report traverses existing run, scan, approval, deployment, Registry and watcher references. No release/report table or snapshot schema is confirmed. Notifications need a link to a resource but a route/link format is not confirmed. Audit details cannot be used as a second module-owned database.

Project deletion and immutable pipeline runs are both required. The documentation does not choose physical cascade deletion. Resolve archived/deleted project access and retention before database constraints are finalized.
