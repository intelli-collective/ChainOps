# ADR-027 — Product rules: findings identity, invitations, releases (plus scope cuts, member removal effects, hide vs disable, dashboard reads)

## Status
Accepted (owner, 2026-12-03, Gate 1), with PROPOSED (default) parts for Gate 2:
- P1. "Resend invitation" issues a new link and a new 7-day expiry; the old link stops working (rule 2.6).
- P2. Invitation tokens are stored only as a hash (rule 2.7; final token rules in ADR-019).
- P3. Invitations sent by a member who is later removed stay valid until accepted, revoked or expired (rule 4.6).
- P4. Removing a finding acknowledgement is audited as `m4.finding.unacknowledged` (rule 1.5; ADR-028).
- ASSUMPTION: Slither JSON gives enough location data for a stable finding identity (verify in the Slither spike). If not, identity falls back to (detector, contract, function) and more findings may show as New after code moves.

## Context
Terms used here:
- **Finding presence**: whether a finding is New, Still present or Fixed on `main`.
- **Acknowledgement**: a PM's note that a finding's risk is accepted. It never changes policy (BR-005).
- **Release**: what the release report and the dashboard call one released contract version.
- **Hide vs disable**: whether a button the user can't use is not shown, or shown greyed out with a reason.

Requirements and decisions:
- Findings: presence states New, Still present, Fixed; acknowledgement is separate (D-STATE-008, FR-M4-007…015, DEC-M4-002 / F7-F1, DEC-M4-003). Acknowledged findings never change policy (BR-005).
- Invitations (FR-M5-013, FR-M5-044, FR-M5-057…063, DEC-M5-006). Reset/notification e-mail transport (ADR-019; e-mail provider OPEN, safe default approved [Gate1 OQ-18]).
- Release report and dashboard (FR-M5-015, FR-M5-020, FR-M5-064, FR-M5-085…088, FR-M2-057, DEC-M5-010, GAP-M5-009).
- Member removal: removed members lose access; past runs, approvals and audit are kept; sole PM can't be removed (FR-M5-093, BR-024, FR-M4-033, DEC-M4-010).
- Hide vs disable (DEC-M5-012, FR-M5-055, FR-M1-031, FR-M4-037).
- Owner decisions: [Gate1 OQ-35] findings; [Gate1 OQ-36] invitations; [Gate1 OQ-37] release; [Gate1 OQ-24] independent rescan, 80% coverage gate and fork tests out of MVP; [Gate1 OQ-19] Yes* scope option C.

## Decision

### 1. Findings: identity, presence, acknowledgement (DECIDED [Gate1 OQ-35])
1.1. Identity = a hash of (Slither detector, contract, normalized source location / code evidence) (F7-F1). The same identity across scans is the same finding.
1.2. **Presence** = **New | Still present | Fixed**, computed **only** from successful, complete scans of **`main`** runs, by comparing with the previous successful `main` scan. Scans of other branches show their findings on the run but never change presence.
1.3. A finding that comes back after Fixed becomes **New** again under the same identity, with a history entry "reappeared".
1.4. **Acknowledgement** is a separate flag with by / at / note. Only the project **PM** can set or remove it (reversible). It stays until the finding becomes Fixed, then it is cleared. It never changes the policy result (BR-005).
1.5. Every set and removal is audited: `m4.finding.acknowledged`; removal `m4.finding.unacknowledged` (P4).
1.6. Figma's "Open" means presence ≠ Fixed (design sync).

### 2. Invitations (DECIDED [Gate1 OQ-36])
2.1. States: **Pending → Accepted | Revoked | Expired**. No "Declined" state.
2.2. Lifetime: **7 days**. Expired is derived from `expires_at` when read (no timer job needed).
2.3. Delivery: the inviter always gets a **copyable invitation link**; an **e-mail** is also sent when the install has e-mail configured (`EmailSender`, ADR-019).
2.4. Acceptance needs a **signed-in user whose normalized e-mail equals the invitation e-mail**. A forwarded link alone grants nothing.
2.5. Re-inviting the same e-mail for the same scope (organization or project) replaces the Pending invitation; the old one becomes Revoked.
2.6. PROPOSED (default, P1): "Resend" makes a new link and a new 7-day expiry; the old link stops working.
2.7. PROPOSED (default, P2): the link carries a random token; only its hash is stored.
2.8. Audit: `m5.invitation.sent`, `m5.invitation.resent`, `m5.invitation.revoked` (ADR-028). Organization delete revokes all Pending invitations (ADR-024).

### 3. Release: identity, report and dashboard (DECIDED [Gate1 OQ-37])
3.1. **One release = one Registry entry** (a confirmed, registered deployment). The report is identified by the **Registry entry ID** and shows the family version (v1, v2, …; ADR-025 rule 7).
3.2. The report is **live**: it reads current data and shows a "generated at" time. Watcher state is live.
3.3. Export: a **printable HTML** page (the browser saves it as PDF) **and JSON**.
3.4. Permission: **any project member** can view and export.
3.5. **Latest release** on the dashboard = the newest **Active** Registry entry per environment. Superseded and "Local network reset" entries are never "latest".
3.6. Evidence chain (routine, [Gate1 routine, IMP-C-042]), read through module APIs only:
`m2.registry.getReleaseEvidence(ctx, registryEntryId) → {registryEntryId, deploymentId, runId, artifactId, environmentId, txHash, address, confirmedAt, version, requestedBy}` → `m1.runs.getEvidence(runId)` + `m1.artifacts.get(artifactId)` → `m4.governance.getRunGovernance([runId])` + `m4.scans.getForRun(runId)` → `m3.watchers.getStatusForRegistryEntries([registryEntryId])`.
3.7. Missing evidence is shown as missing, never hidden.

### 4. Member removal and role change (routine, [Gate1 routine, IMP-M5-005, IMP-C-038])
4.1. One M5 transaction per removal or role change. The sole-PM check (`SOLE_PM`) and Owner rules run inside it (ADR-024 rule 5).
4.2. **Project member removed**: removed from the project's run-approver list (audit `m5.project.approver_list_changed`, cause `member_removed`) and from M3 alert-rule named recipients (M3 in-transaction hook `m3.rules.removeRecipientInTx`). Their runs, approvals, findings notes and audit records are **kept**.
4.3. **Org member removed**: the same for every project in the organization; all their project memberships end.
4.4. **Role change**: PM → Developer — the user is not on the approver list (a PM must add them). Developer → PM — their list entry is removed as redundant (a PM approves anyway).
4.5. **In-flight work**: their Queued or Running runs continue (project work, not personal). A deployment attempt they requested is refused at the pre-sign re-check → Failed "Blocked before signing" with detail `PERMISSION_REVOKED` (ADR-025 rule 2.5).
4.6. PROPOSED (default, P3): invitations they sent stay valid; any Owner/Admin (or PM for project invitations) can revoke them.
4.7. Access ends **immediately**: every request and permission-sensitive job re-checks membership; nothing is cached in the session (ADR-020).
4.8. Notifications are resolved at delivery time, so removed users get nothing new (ADR-028).
4.9. Audit `m5.member.removed`, `m5.member.left`, `m5.member.role_changed`.

### 5. Hide or disable actions (routine, [Gate1 routine, IMP-M5-006]) — platform UI convention
5.1. **Hide** an action the user's **role** can never perform in this context (for example, Approve for a Developer not on the approver list; Archive for a Developer).
5.2. **Disable with a short reason** an action that is **temporarily** not allowed because of **state**: project archived; run not eligible; self-approval off and the user started the run; deployment Unknown; key replacement blocked by a Pending/Unknown attempt; governance settings for a non-PM who can see them (Org Owner/Admin read-only).
5.3. The backend always checks anyway. The UI decision comes from the permission service's answer (`can()` reason codes, ADR-020), never from client-side role guesses.
5.4. Example ✅: a listed Developer who started the run sees "Approve" disabled with "Self-approval is off for this project." Example ❌: the same button hidden, so the user can't tell why they can't approve. Example ❌: an Org Admin sees an enabled "Edit policy" that fails on click (Admin is read-only).

### 6. Dashboard aggregate reads (routine, [Gate1 routine, IMP-C-041])
6.1. Each module exposes one read function `getDashboardSummary(ctx, projectId)`; M5 calls them in parallel. No cross-module table reads, no SQL views.
- M1: latest runs (≤ 5: run ID, number, status/outcome, branch, duration, finished at) and source status.
- M4: pending approvals count (Pending filter only), auto-approved count (own filter), latest scan status and finding counts by severity.
- M2: latest deployment and latest release per environment (rule 3.5).
- M3: watcher counts by state, open alerts count.
- M5: recent activity from audit.
6.2. Permission is checked once at the top (`can(ctx, 'project.view', …)`).
6.3. Partial failure: each section shows "unavailable" on its own; the page never fails as a whole.

### 7. Out of MVP (DECIDED [Gate1 OQ-24])
7.1. **No independent "Run security scan"** outside a pipeline run (GAP-M4-003). The only scan is a run's Slither stage. "Rescan" = start a new manual run on `main`. The Figma popup becomes a design-sync item (removed or turned into a "Run pipeline" shortcut).
7.2. **No minimum test-coverage (80%) rule and no fork-test evidence** (GAP-M4-011). They are removed from the policy UI. Network-off tests already rule out fork tests [Gate1 OQ-12].

## Accepts
IMP-M4-005, IMP-M4-006, IMP-M4-007, IMP-M5-001, IMP-M5-004, IMP-M5-005, IMP-M5-006, IMP-C-038, IMP-C-041, IMP-C-042

## Options considered
- One finding status field New / Still present / Fixed / Acknowledged: can't show "acknowledged and still present". Presence per branch: multiplies records. Not chosen.
- E-mail-only invitations: fail on installs without e-mail. Accept by link alone: a forwarded link grants access to the wrong person. Not chosen.
- Release = run: misses which address was deployed. A stored snapshot report: goes stale, adds storage. Report keyed by deployment attempt (IMP-C-042 option B): equivalent 1:1, but the owner chose the Registry entry (OQ-37), so the key is the Registry entry ID.
- Freeze a removed member's runs; cache permissions per session: punishes the project; leaves access after removal. Not chosen.
- Always disable, or always hide: clutter for read-only users, or confusion about missing buttons. Not chosen.
- A rescan in a new container, or a coverage gate: a second path for untrusted code; more M1 and M4 work. Out of MVP (OQ-24).

## Consequences
- Positive: presence and acknowledgement can't contradict each other; invitations work without e-mail; the release report needs no new entity.
- Negative: findings whose code moves may appear as New (identity depends on location); live reports can change between two exports (the "generated at" time explains it).
- Design sync: Figma Findings "Open/Acknowledged/Fixed", "critical" severity, independent-scan popup, coverage rule, multi-approval count (GAP-M4-005) — listed for the design lead.
- Follow-ups (LATER): LATER-M4-001/002 Slither parsing and per-scan records; LATER-M4-004 acknowledge dialog; LATER-M5-008 notification inbox; LATER-M5-009 invitation UI; LATER-M5-010 dashboard refresh and empty states; LATER-M5-012 audit explorer.

## Security notes
- Invitation acceptance requires matching e-mail and a signed-in session; tokens are single-purpose and expire in 7 days.
- Access removal is immediate because permissions are never cached in the session.
- Release-report JSON and HTML exports contain no secrets (no RPC URLs, keys or build-variable values); contract data in them is escaped (ADR-021).

## Verification
- Unit tests: presence computation (New → Still present → Fixed → New "reappeared"); non-main scans don't change presence; acknowledgement cleared at Fixed.
- Integration tests: invitation accept with a different e-mail → refused; expired after 7 days; re-invite revokes the old one; resend invalidates the old link.
- Test: remove a listed Developer → off the approver list and rule recipients in the same transaction; their requested Queued deployment → Failed "Blocked before signing".
- Test: dashboard with one module's summary throwing → other sections still render.
- Test: latest release ignores Superseded and reset entries.
- AC mapping: AC-M4.2.F01-01…04, AC-M4.2.F02-01…04, AC-M5.5.F03-A1, M5.5.F02, M5.6.F01 and M5.9.F01 sections.

## Sources
- No new library facts.
- Discovery: `discovery/P1-Modules.md` IMP-M4-005…007, IMP-M5-001, IMP-M5-004…006; `discovery/P1-Contracts.md` IMP-C-038, IMP-C-041, IMP-C-042.
