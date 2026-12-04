# Gate 2 — Shared data, contracts and security (review)

**Status:** **Approved by the owner, 4 Dec 2026.** Owner contract review happens before Gate 3 (see answers table).
**How to answer:** "Approve" (accept everything with the defaults), or answer per item. G2-01…03 need a real choice; G2-04…06 are confirm-or-change lists.

## 1. What's in the pack now

| Area | Files | Size |
|---|---|---|
| Decisions | `01-Decisions/ADR/ADR-001…029` | 28 accepted ADRs + ADR-029 (reconciliation, proposed) |
| Platform conventions | `02-Platform/` (10 docs) | Rules with ✅/❌ examples |
| Shared data | `03-Shared-Data/Shared-Tables.md`, `ERD.mmd`, `Shared-Enums-and-States.md` | 31 shared tables (M5 12, M1 9, M4 6, M2 3, M3 1); 50 enums; 20 state machines. ERD renders; all 181 cited requirement IDs exist |
| Contracts | `04-Contracts/Contract-Catalogue.md`, `contracts.d.ts`, `Jobs-and-Events.md`, `Error-Codes.md`, `Permission-Catalogue.md` | 38 contracts; 21 queues (+ dead-letter queues); 45 audit actions; 8 notification types; 94 error codes + 56 reasons; 55 permission actions (35 user, 20 system). `contracts.d.ts` passes `tsc --strict` (TypeScript 6.0.3) |
| Security | `05-Security/Security-Decisions.md`, `Risk-List.md` | 14 one-page decisions; isolation checklist; 28 risks; 11 week-1 spikes |

**Key shapes worth a look:**
- **Approval** lives only in M4 tables (`policy_versions`, `policy_evaluations`, run approval tables). M2's signer asks M4's gate `checkRunForTarget(run, network)` immediately before signing. Exactly one run approval; no deployment approval (F7-A, reconfirmed 3 Dec).
- **Module boundaries:** modules call each other only through `public/` facades typed in `packages/contracts/src/<mX>/`; no module reads another module's tables; cross-module foreign keys only to primary keys.
- **Signer:** reachable only from M2's submit job; checks persisted approval + source (System = Local only), chain ID, contract-creation only, artifact fingerprint, nonce. Saves the signed transaction before broadcast. Nonces are serialized per chain + wallet through a strict-FIFO queue.
- **Untrusted code** is kept away from the Docker socket (separate rootless daemon behind a proxy), platform services and metadata (no network after Build; blocked addresses), deployer keys (wallet key only in the worker, never in the run container), other runs' files (fresh container + workspace per run), and the host (non-root, all capabilities dropped, limits). On laptops the strict network blocking is weaker (see G2-02).

## 2. Decisions that need you

**G2-01 — Webhook deliveries that fail or repeat (FR-M1-027 vs ADR-018).** FR-M1-027 and Figma list every delivery, including "Invalid signature" and "Duplicate ignored". The security ADR doesn't store them (unverified input; flood risk).
Options: A) Don't store them (current default; FR-M1-027 gets an RCR) · B) Store metadata only: delivery ID header, event name, result, time, no payload. Invalid-signature rows are capped (e.g. 100 per hour per install); duplicates increase a counter on the original row.
**Recommendation: B.** It meets the requirement without storing anything untrusted.

**G2-02 — Run isolation on laptops.** On Docker Desktop, a Build container may reach the laptop's own ports through `host.docker.internal`. The strict blocks apply on the hosted VPS.
Options: A) Accept on laptops (a laptop runs its owner's own repositories) and show a warning in the local setup guide · B) Also enforce the strict network rules on laptops; this is harder across Windows/macOS/Linux and needs another spike.
**Recommendation: A.**

**G2-03 — Hosted email verification before an email provider exists (OQ-18 still "decide later").** Without a provider, hosted can't verify emails, so invitation acceptance trusts the email typed by the inviter.
Options: A) Accept until OQ-18 is decided: hosted stays invite-only, and invites are only sent by people who know the invitee · B) Decide the provider now (Resend or Brevo).
**Recommendation: A**, then pick a provider before any public demo.

## 3. Confirm or change (defaults chosen by the writers)

**G2-04 — Product defaults** (from ADR-022/023/024/027/028):
1. A pending run newly blocked by reevaluation keeps `pending_approval` in storage but is closed ("— Blocked by policy vN"); it leaves the queue and is never reevaluated again.
2. Switching "Require human approval" off doesn't auto-approve runs already waiting; switching it on doesn't revoke auto-approvals.
3. No auto-approval while a project is archived.
4. One worker hosts the watcher loops; a recovery check runs at worker start and every 5 minutes (hourly on the Neon profile).
5. Auto-started watchers collect every event in the contract's ABI.
6. A deleted project can't be restored. Webhooks for it are logged "Project deleted".
7. Organization delete destroys wallet keys. ChainOps tells the Owner to uninstall the GitHub App (it doesn't uninstall it itself).
8. "Resend invitation" makes a new link and invalidates the old one. Invitations sent by a removed member stay valid.
9. "Run waiting for approval" goes to the person who started the run only when self-approval is on.
10. Three extra audit events: alert reopened, invitation accepted, finding unacknowledged.
11. A notification can be marked unread again.
12. All six stage rows are created `pending` when a run is created.

**G2-05 — Names and codes** (Shared-Enums §"For Gate 2", Contracts §4, ADR-029):
1. Run trigger codes `push` / `manual` / `rerun`. The first run is `manual` by the creator (S-CTX §6 step 4 wins over S-REQ's "Automatic first").
2. Approval filters: `pending`, `auto_approved_local_only`, `approved`, `rejected`.
3. Network code `local_hardhat` everywhere.
4. Six new queues: `m1.cancel-run`, `m1.process-github-event`, `m2.sync-registry`, `m2.reconcile-deployment`, `m2.check-local-reset`, `m5.cleanup-sessions`.
5. New permission action `deployment.retrySync` (manual Registry sync retry, BR-011), plus closed lists of system actions and components.
6. Routes: CD pages at `/deployments`; release report at `/registry/[entryId]/report`. **M2 and M5 owners please confirm.**
7. **ADR-029 Rule 0:** exact names come from Shared-Enums, `contracts.d.ts`, Jobs-and-Events and Error-Codes; ADRs hold the decisions. A conflict about a *decision* means stop and ask.

**G2-06 — ADR-029 reconciliation (25 small fixes).** Already applied in the ADR texts; approve or change any row.

## 4. Contract review by module owners

Master prompt Phase 3: "contract owners publish; consumers review". Readiness checklist: both owners review each interface. **Who reviews is OPEN (F-4, "who approves at each gate").** Proposal: each module owner reviews the contracts where they are provider or consumer. The summary table at the top of `Contract-Catalogue.md` has a reviewer pair per contract. If the five owners can't review now, approve Gate 2 for content and mark "owner review" as a Phase 5 checklist item.

## 5. Residual risks (accepted for a student project)

Highest after mitigation (full list: `05-Security/Risk-List.md`, R-01…R-28):
- **R-01 / R-02:** container escape or a worker bug abusing the Docker proxy. Mitigation: rootless daemon, one tested container-spec builder. Residual: a kernel bug in a free VPS. Spikes SP-02, SP-09.
- **R-03:** run code reaching platform services or metadata. Mitigation: network off after Build, blocked addresses. Residual: the Build window. Spike SP-01 (and Oracle DNS, ADR-029 R-23).
- **R-09:** laptop runs (G2-02).
- **R-13:** losing `.env` root keys makes Sepolia wallets unrecoverable (test ETH only). Mitigation: documented key backup.
- **R-21:** a route or job without a permission check. Mitigation: default-deny guard, tests per action.
- **R-24:** abuse of the hosted VPS. Mitigation: invite-only sign-up, quotas, kill switch.

## 6. Still open (not blocking Gate 2)
- F-1/F-2: VPS architecture, kernel, cgroup and shape. Needed to finalize OQ-13 limits and the rootless-Docker spike.
- F-3…F-6: deadlines, gate approvers, repository name/visibility, domain.
- OQ-18 email provider (G2-03), RCR-09 ("Also watch contracts added manually").

## 7. Requirement changes from this gate
- **RCR-10 (only if G2-01 = A):** FR-M1-027 drops "Invalid signature" and "Duplicate ignored" from the delivery list.
- Errata to add: FR-M1-027 wording (if B), S-REQ ENT-014 "Automatic first" → `manual` (owner source S-CTX wins).

After approval: Phase 4 (CLAUDE.md files, PR template, Definition of Done, scaffold spec, configuration list, build order, sprint 1–2 work packages, spikes, module backlogs), then Phase 5 and Gate 3.

---

## Gate 2 answers — owner, 4 Dec 2026

| Item | Answer | Recorded result |
|---|---|---|
| G2-01 | Approve | **B:** store webhook delivery metadata only (delivery ID, event, result, time, no payload); invalid-signature rows capped per hour per install; duplicates counted on the original row. FR-M1-027 kept (no RCR-10). Phase 4 updates ADR-018, Shared-Enums (`invalid_signature`, `duplicate_ignored` codes) and Shared-Tables |
| G2-02 | Approve | **A:** laptops accept the weaker network isolation, with a warning in the local setup guide; strict rules on the hosted VPS |
| G2-03 | Approve | **A:** hosted stays invite-only until the email provider is chosen; the owner will pick "the best free provider" **before any public demo** |
| Local dev | Owner preference: use Docker even locally | **Already the design** (Local-Setup-and-CI-Outline: `pnpm dev` = full Compose stack with hot reload, from day one). Running api/web on the host stays an optional debugging shortcut, never the default |
| G2-04 / G2-05 / G2-06 | Approve (4 Dec) | All defaults accepted, including ADR-029 (status → Accepted) and the routes `/deployments` and `/registry/[entryId]/report` |
| Contract review by owners | "Use the best option" (4 Dec) | **Lead choice:** (1) Before Gate 3, each module owner reviews the contracts where they are provider or consumer, using the reviewer-pair table in `Contract-Catalogue.md`, and ticks their row in `08-Review/Readiness-Checklist.md` (one sitting of ~30 min each, no meeting needed). (2) From the first commit, `packages/contracts/src/<mX>/` is guarded by CODEOWNERS plus the required CI check that both owners approved (ADR-011), so later changes get the same review automatically |
