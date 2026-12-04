# ADR-028 — Audit and notification event catalogue additions

## Status
Accepted (owner, 2026-12-03, Gate 1), with PROPOSED (default) parts for Gate 2:
- N1. "Run waiting for approval" is not sent to the person who started the run unless self-approval is on (rule 7.2).
- N2. Extra audit events not named at Gate 1: `m3.alert.reopened`, `m5.invitation.accepted`, `m4.finding.unacknowledged` (rule 4, marked †).
- N3. "Transaction signed" is written in its own transaction by the signer, before the signed bytes are returned (rule 3.3).
The full catalogue tables (payload fields per event) are Phase 3 work: `04-Contracts/Jobs-and-Events.md`. This ADR fixes the rules and the event **names**.

## Context
Terms used here:
- **Audit event**: an append-only record of who did what, kept in M5's single `audit_events` table (BR-017, FR-M5-079/080).
- **Envelope**: the fixed fields every audit event has; **details**: the per-action fields.
- **Notification**: an in-app message to a user. Producers publish; M5 decides recipients and stores read/unread state (FR-M4-043, FR-M5-068/069/078).
- **Recipient hints**: user IDs a producer passes (actor, author, deployer, rule-named members) so M5 can apply its rules.

Requirements and decisions:
- Single shared audit service (BR-017); store all §10.3 categories (FR-M5-081); unauthorized approvals refused and recorded (FR-M4-035); governance events (FR-M4-032/034, FR-M5-089); auto-approval text (FR-M4-048); reevaluation (FR-M4-049); archive/org events (FR-M5-090…093).
- Notification rules §10.4 (FR-M5-070…074, FR-M4-041/042, FR-M3-059/068). Activity notifications are in-app now (invariant "Current activity notifications are In-app").
- Owner decisions: [Gate1 OQ-38, 2026-12-03] audit additions — self-approval used, governance setting changed (self-approval option, approver list, human-approval toggle), auto-approval, archive/restore, ownership transfer, signing refused, transaction signed, key replaced, invitation sent/resent/revoked; **deployment-approval events dropped** (CONFLICT-1: one run approval). [Gate1 OQ-39] balance-low once below 0.02 ETH, reset after funding; final deployment outcomes → deployer + PMs. [Gate1 OQ-23] listed Developers also get "run waiting for approval" (RCR-06). [Gate1 OQ-28] "Run failed" outcomes and pusher matching.

## Decision

### 1. Audit write is part of the business transaction (routine, [Gate1 routine, IMP-C-010])
1.1. Every audited change writes its audit row **inside the same database transaction** as the change: `recordAuditInTx(tx, event)` (M5). If the audit insert fails, the change fails. There is no unaudited change.
1.2. The spec name `recordAudit(actor, action, resource, project, details)` is the logical signature; `recordAuditInTx` is its implemented form.
1.3. Application code never updates or deletes audit rows (append-only; database enforcement in ADR-021).

### 2. Audit envelope (routine, [Gate1 routine, IMP-C-011])
2.1. Fields: `id`; `occurredAt` (UTC); `actor` = `{type: 'user', userId}` or `{type: 'system', component}`; `onBehalfOfUserId?`; `action` from a **closed catalogue** named `<module>.<resource>.<verb>`; `resource` = `{type, id}`; `organizationId`; `projectId?`; `details` (typed per action, with `schemaVersion`); `correlationId`; `operationKey?` (unique together with `action`, so a retried job can't write a duplicate).
2.2. System actor examples: auto-approval (`m4.auto-approval`), webhook-driven Disconnected (`m1.github-webhook`), archive-driven cancellations (`m5.archive`), reevaluation (`m4.reevaluation`).
2.3. **Never** in `details`: private keys, RPC URLs, tokens, build-variable values, passwords, raw webhook bodies, invitation tokens.

### 3. Refused actions (routine, [Gate1 routine, IMP-C-012])
3.1. A refusal rolls back the business transaction, so its audit row is written in **its own short transaction**: `recordAuditStandalone(event)`, then the denial is returned.
3.2. Only this fixed list is audited as refusals:
- `m4.run.approval_refused` — reasons `ROLE_INSUFFICIENT`, `NOT_ON_APPROVER_LIST`, `SELF_APPROVAL_DISABLED`, `PROJECT_ARCHIVED` (ADR-022 rule 4.1);
- `m1.signer.signing_refused` — the signer's refusal codes (ADR-017).
Other generic "forbidden" answers are logged (ADR-009), not audited, to avoid flooding.
3.3. PROPOSED (default, N3): `m1.signer.transaction_signed` is also written standalone by the signer before it returns the signed bytes, so every signature is recorded even if the M2 job crashes afterwards.

### 4. Audit event names (DECIDED [Gate1 OQ-38] + routine [IMP-C-013])
Source column: §10.3 = spec baseline; OQ-38 = Gate 1 addition; R = routine discovery list; † = PROPOSED (default, N2).

| Action | Producer | Trigger | Source |
|---|---|---|---|
| `m1.github.connected` / `m1.github.disconnected` | M1 | install callback / uninstall or repo access removed (system actor) | §10.3 |
| `m1.pipeline_config.changed` | M1 | config save; build-variable add/edit/delete (names only) | §10.3 |
| `m1.run.started_manually` | M1 | manual run, re-run, first run | §10.3 |
| `m1.run.cancelled` | M1 | user cancel, or archive (reason `project_archived`) | §10.3 |
| `m1.environment.created` / `m1.environment.changed` | M1 | environment save (never the RPC URL) | §10.3 |
| `m1.wallet.key_replaced` | M1 | Sepolia key replaced (old/new address) | §10.3, OQ-38 |
| `m1.signer.transaction_signed` | M1 | signer returned a signature | OQ-38 |
| `m1.signer.signing_refused` | M1 | signer refused (standalone) | OQ-38 |
| `m2.deployment.requested` | M2 | preflight passed, attempt created | §10.3 |
| `m2.deployment.submitted` | M2 | transaction broadcast | §10.3 |
| `m2.deployment.confirmed` / `m2.deployment.failed` | M2 | final status Confirmed / Failed | §10.3 |
| `m3.watcher.added` / `m3.watcher.removed` | M3 | manual add or handoff (system) / remove | §10.3 |
| `m3.alert_rule.changed` | M3 | create, edit, enable, disable | §10.3 |
| `m3.alert.acknowledged` / `m3.alert.resolved` | M3 | user action | §10.3 |
| `m3.alert.reopened` † | M3 | user Reopen | N2 |
| `m4.policy.changed` | M4 | policy save (new version) | §10.3 |
| `m4.policy.human_approval_changed` | M4 | "Require human approval" toggled (governance setting) | OQ-38 |
| `m4.policy.pending_reevaluated` | M4 | save with "reevaluate pending" = yes | R (FR-M4-049) |
| `m4.run.approved` / `m4.run.rejected` | M4 | human decision | §10.3 |
| `m4.run.self_approval_used` | M4 | approver is the run's starter | §10.3, OQ-38 |
| `m4.run.auto_approved` | M4 (system) | Approved + System, "automatic approval — human approval disabled by policy version N" | OQ-38 |
| `m4.run.approval_refused` | M4 | refused decision (standalone) | R (FR-M4-035) |
| `m4.finding.acknowledged` | M4 | PM acknowledges | §10.3 |
| `m4.finding.unacknowledged` † | M4 | PM removes acknowledgement | N2 |
| `m5.project.self_approval_changed` | M5 | PM changes the self-approval option (governance setting) | OQ-38 |
| `m5.project.approver_list_changed` | M5 | PM edits the list, or member removal (cause) (governance setting) | OQ-38 |
| `m5.project.created` / `m5.project.deleted` | M5 | wizard / tombstone | §10.3 |
| `m5.project.archived` / `m5.project.restored` | M5 | archive / restore | OQ-38 |
| `m5.org.ownership_transferred` | M5 | Owner transfers | OQ-38 |
| `m5.org.deleted` | M5 | Owner deletes the organization | R (FR-M5-092) |
| `m5.invitation.sent` / `m5.invitation.resent` / `m5.invitation.revoked` | M5 | invitation actions (`sent` = §10.3 "member invited") | §10.3, OQ-38 |
| `m5.invitation.accepted` † | M5 | invitee accepts (access granted) | N2 |
| `m5.member.role_changed` | M5 | role change | §10.3 |
| `m5.member.removed` / `m5.member.left` | M5 | removal / leave | R (FR-M5-093) |

4.1. **No deployment-approval events exist.** Events proposed for the rejected F5 two-stage model (Deployment Request approval, deployment self-approval, per-environment approval) are **dropped** (CONFLICT-1, 3 Dec 2026).
4.2. Self-approval option and approver list are produced by M5 because M5 stores them (ADR-020); FR-M4-034 lists them as M4 events — the name prefix follows the data owner, the meaning is unchanged.
4.3. Not audited in MVP (no requirement): alert notes, watcher pause/resume (LATER-M3-009), Unknown/reconciliation steps (LATER-M2-014), login and password reset (security logging per ADR-019).

### 5. Notification API (routine, [Gate1 routine, IMP-C-014])
5.1. Producers call `publishNotificationInTx(tx, {eventId, type, organizationId, projectId, resource: {type, id}, hints: {actorUserId?, authorUserId?, deployerUserId?, namedRecipientUserIds?}, display: {title, body}, link})` **inside their business transaction**. It enqueues the pg-boss job `m5.deliver-notification` (singletonKey = `eventId`; name style per ADR-008).
5.2. The M5 handler applies the rule for `type` (rule 7), keeps **only current project members**, de-duplicates (one row per `(eventId, recipientUserId)`) and inserts `notifications`.
5.3. Producers never pass arbitrary user lists, except M3 rule-named members, which M5 re-validates.
5.4. `display` text contains no secrets. Retries: pg-boss defaults, then dead-letter queue `m5.deliver-notification.dead` (ADR-008).
5.5. Channel: in-app only in MVP. E-mail for activity notifications is a later phase (password reset and invitations use `EmailSender`, ADR-019).

### 6. "Run waiting for approval" recipients (DECIDED [Gate1 OQ-23], RCR-06)
6.1. Project PMs **and** Developers on the run-approver list (FR-M4-041, FR-M5-071 reworded by RCR-06).

### 7. Notification catalogue (DECIDED [Gate1 OQ-28, OQ-39, OQ-23] + routine [IMP-C-015])

| Type | Producer | Trigger point | Recipients (M5 rule) |
|---|---|---|---|
| `run.failed` | M1 | outcome written as Compile failed, Test failed, Execution error or Policy blocked (not Cancelled) | the matched pusher or the manual starter, if a current project member (ADR-026 rule 12) |
| `run.awaiting_approval` | M4 | approval entry created as **Pending Approval** (not for auto-approval, not again after reevaluation) | PMs + listed Developers (rule 6) |
| `run.approved` / `run.rejected` | M4 | human decision committed | the run's author (`triggered_by_user_id`) |
| `wallet.balance_low` | M1 | a Sepolia balance read is **below 0.02 ETH** and the wallet is not already flagged → send once and set the flag; a later read **≥ 0.02 ETH** clears the flag | project PMs |
| `deployment.confirmed` / `deployment.failed` | M2 | attempt status becomes **Confirmed** or **Failed** (final outcomes; Unknown is not final) | the deployer (requester) + project PMs, de-duplicated |
| `alert.triggered` | M3 | new alert created, or alert Reopened (never per occurrence) | rule-named members, else project PMs + Developers |

7.1. Balance reads happen when the environment page is refreshed, at the wizard funding step and after a confirmed Sepolia deployment. There is **no timer poller** for balances (keeps RPC and database quiet). The "already flagged" marker lives on M1's wallet record.
7.2. PROPOSED (default, N1): `run.awaiting_approval` excludes the person who started the run unless the project's self-approval option is on (they could not approve it).
7.3. No notification for: auto-approval, a run newly blocked by reevaluation, archive/restore, Unknown deployments, invitations (the invite itself is delivered by link/e-mail, ADR-027).

## Accepts
IMP-C-010, IMP-C-011, IMP-C-012, IMP-C-013, IMP-C-014, IMP-C-015, IMP-M4-008

## Options considered
- Audit through a later job or after commit: adds latency, or can lose evidence. Not chosen.
- Free-form `details` with only the five spec arguments: modules could put secrets in it; no search or redaction tests. Not chosen.
- Audit refusals inside the business transaction (lost on rollback) or only in application logs (not the audit trail). Not chosen.
- Producers compute recipient lists: spreads §10.4 rules across modules; M5 must decide (§9.7). M5 polling module tables: couples M5 to every table. Not chosen.
- Notify PMs only for waiting runs: runs may wait when PMs are busy. Rejected (OQ-23).
- Balance-low on every low read, or a timed poller: floods PMs, or costs RPC calls and database wake-ups. Not chosen (OQ-39).
- Notify on Cancelled runs: the person who cancelled already knows. Not chosen (OQ-28).
- **Rejected alternative — F5 deployment-approval events** (see 4.1).

## Consequences
- Positive: every audited change is atomic with its record; refusals survive rollback; one place (M5) owns recipient rules; catalogue names are fixed for all five modules.
- Negative: a broken audit insert blocks business actions (intended); producers must keep `details` schemas versioned.
- Requirement wording: RCR-06 applied (FR-M4-041, FR-M5-071). FR-M5-081 "all §10.3 categories" is extended by this list.
- Follow-ups: Phase 3 writes payload fields per event in `04-Contracts/Jobs-and-Events.md`; LATER-M5-008 inbox UI; LATER-M5-011 audit retention; LATER-M5-012 audit explorer.

## Security notes
- Redaction rule 2.3 is tested (no secret patterns in `details`).
- Append-only enforcement and the system actor are in ADR-021.
- Notification links are re-authorized when opened; removed members can't follow old links (ADR-020).
- Residual risk: standalone refusal audits can be used to fill the audit table by repeated refused attempts; mitigated by API rate limits (ADR-007).

## Verification
- Integration test: an action whose audit insert fails rolls back completely.
- Test: refused approval → no decision, but one `m4.run.approval_refused` row.
- Test: retried job with the same `operationKey` → one audit row.
- Test: `run.awaiting_approval` reaches PMs and listed Developers; not the starter when self-approval is off.
- Test: balance drops below 0.02 ETH twice without funding → one notification; after funding and a new drop → a second one.
- Test: deployment Failed → deployer and PMs, one row each even if the deployer is a PM.
- Contract test: every action name used in code exists in the closed catalogue.

## Sources
- pg-boss dead-letter queues and retry defaults: https://pgboss.io/api/queues and https://pgboss.io/api/jobs (12.x docs, checked 2026-12-02).
- Discovery: `discovery/P1-Contracts.md` IMP-C-010…015; `discovery/P1-Modules.md` IMP-M4-008.
