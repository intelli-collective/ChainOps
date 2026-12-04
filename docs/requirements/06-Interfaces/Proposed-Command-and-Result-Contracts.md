# Proposed command and result contracts

**Status: PROPOSED engineering design, awaiting owner review.** None of the names, field names, DTOs, response categories or concurrency tokens below is an implemented or approved API. Existing INT-001–030 capability IDs remain canonical. This document makes a concrete review possible without selecting a backend framework, adding services, or pretending the specification finalizes a transport.

The required behavior is source-confirmed at the cited sections. Transport-neutral shapes and error names are proposals. An accepted proposal must be recorded by the team before it is promoted to READY. No proposed contract resolves inherited organization rights, default approval count, non-main review eligibility, project deletion or alert grouping.

## Common command envelope — P-CONTRACT-001

Proposed fields:

| Field | Proposed representation / validation | Trust boundary |
| --- | --- | --- |
| `requestKey` | Opaque caller retry identity; required for side-effecting commands with uncertain responses | Bound to authenticated principal, operation and target scope; reject same key with different normalized payload |
| `projectId` or `organizationId` | Existing identifier of owning scope, not a display slug | Server resolves actual ownership and M5 membership; body value alone grants nothing |
| `expectedRevision` | Opaque revision of mutable configuration or decision inputs where relevant | Server compares before a write; proposed stale-input guard, not a new product lifecycle |
| `command` | Typed operation-specific fields below | No arbitrary SQL, worker action, Docker flags or signer access allowed |

The authenticated actor is derived from server authentication, **not accepted as a client-supplied actor ID**. Background principal is a trusted handler identity plus durable original-request context. Ordinary reads need no requestKey. Deliberate later deployment of the same run uses a **new** requestKey/attempt; retry of one uncertain request reuses its key. Deduplication retention remains a decision, not an invented TTL.

## Common result envelope — P-CONTRACT-002

PROPOSED categories:

| Result | Meaning / recovery |
| --- | --- |
| `completed` with `resourceRef` and owner evidence | Short operation persisted; does not imply chain confirmation |
| `accepted` with attempt/run reference | Background work durably accepted; client follows owner record instead of reposting blindly |
| `invalidInput` with field paths/reason codes | Correct input; exact user copy not prescribed |
| `denied` | No operation; resource-disclosure policy must be agreed before distinguishing foreign/missing IDs |
| `staleContext` | Reload current settings/evidence; do not silently overwrite |
| `ineligible` with check evidence | Deploy/approve/rule enable blocked; source reason retained without secrets |
| `unavailable` with operation reference if created | Temporary infrastructure failure; recovery must inspect durable state before retrying side effects |
| `outcomeUnknown` with attempt reference | Chain submission cannot yet be determined; reconciliation required, never a fresh submission command |

These are conceptual contract alternatives, **not approved HTTP status codes**. Response fields must omit keys, secret RPC URLs, raw tokens and plaintext build variables. Exact error codes and localization remain open. Loading/disabled UI contracts reference accepted versus completed rather than treating every request as immediate success.

## Concrete capability proposals

### P-CMD-001 — Manual run / cancel / rerun (INT-007–009)

**Sources:** §§5.2–5.4 pp5–7; §3 pp3–4. **Owner:** M1; M5 authorizes PM/Developer.

- Start input: project, selected branch and exact commit identifier, requestKey. Server resolves accessible repository and branch/commit relationship and records config version. Config selection instant is DEC-M1-012; no client-selected stale version is silently accepted.
- Start output: newly allocated run reference/number, actual immutable SHA, branch, trigger Manual, actor and config reference. Queue acceptance is distinct from Running.
- Cancel input: run reference and requestKey. Accept only while Queued/Running; worker must cooperate with container cleanup. Already-terminal outcome cannot be rewritten. Repeated cancel returns current record without creating another cancellation effect under the proposed request identity.
- Rerun input: previous run reference and new requestKey. Resolve same SHA, allocate new run number. Original outcome/artifacts remain unchanged. Choice of configuration for rerun remains DEC-M1-012.
- Failure evidence: inaccessible/deleted SHA → source-required Execution error when execution cannot complete; no invented stage enum. API validation failure before creating a run must remain distinguishable from a retained run failure.
- Audit: manual start/cancel through M5; failure notifications to pusher/starter as defined in §10.4. Outcome qualification/account matching remains open.

### P-CMD-002 — M1 → M4 stage request and result (INT-013–014)

**Sources:** §§5.4,8.1–8.3 pp6–7,15–16; §12 p22. **Owners:** M1 orchestration, M4 stage logic.

Proposed input: `runRef`, `commitSha`, `configRef`, scoped execution-context handle, stored build/test result references and artifact manifest references. The handle identifies the existing same-run container/source; it is **not** a user-provided shell command or host filesystem path. Slither must run against this exact source in this container. Policy inputs bind exact evidence and recorded policy version; selection instant remains DEC-M4-004.

Proposed scan result: scan reference, exact run/SHA, explicit success/failure status, tool identity/timing, normalized finding references and diagnostic reference. `findings: []` establishes a clean report only with a successful scan. A timeout/failure is explicit and M1 records Execution error; do not continue as an empty success.

Proposed policy result: result reference, run/SHA, recorded policy version, Allowed/Review required/Blocked, evidence references and evaluation time. Direct call versus awaited job remains DEC-M4-001; this contract works with either. Stage retries must not silently replace immutable final run evidence.

### P-CMD-003 — Approval decision (INT-016)

**Sources:** §§3,8.4–8.5 pp3–4,16. **Owner:** M4, using M5 role/settings access.

Input: run reference, decision Approve/Reject, optional approve note or required rejection reason, requestKey and proposed expected governance/settings revision. No artifact-level or deployment-specific approval is created.

At decision time resolve PM identity, run initiator, policy/run evidence and current configured approval count. Reject when the reviewer is the run initiator. Serialize decision aggregation for that run using a reviewed concurrency strategy. Repeated request cannot count twice. Return recorded decision and current aggregate approval state/count information; exact count semantics are blocked by DEC-M4-006.

Explicit rules are enforced: run initiator self-approval is refused unless the project's self-approval option is on; Reject without reason is refused; unauthorized approval is refused and recorded; Blocked runs do not enter review. The PDF leaves mixed concurrent approve/reject and changed settings during review unspecified. This proposed command therefore returns a decision conflict rather than inventing winner/precedence behavior when the team has not settled those cases. (Updated Dec 2026 — RC-01, E-0113; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

### P-CMD-004 — Deployment intent and authoritative pre-sign gate (INT-017–019)

**Sources:** §§6.1–6.6 pp8–9, §§8.4–8.5 p16, §10.1 pp18–19. **Owner:** M2; M1 signer/artifacts/environment; M4 gate; M5 authorization.

Input: run/artifact/environment references, ABI-typed constructor values, payable value where applicable, gas review context, requestKey. This is a selection of existing artifact bytes, never source text to recompile. Constructor values are immutable after deployment. Exact ABI wire encoding, gas cap/fee policy and preflight-attempt persistence moment remain decisions.

Proposed gate result carries check results tied to current source records: authorized project actor; run Passed; artifact belongs to run/project and is Deployable; fingerprint match; supported environment/network and environment ownership; sufficient funding; required approval and non-Blocked/non-Rejected governance evidence. Every target requires the selected Pipeline Run to have PM approval; approval is run-level and not tied to the deployment request or target network. Local and Sepolia retain different confirmation depths and must each be allowed by Release Policy. Rejected/Blocked/Failed runs are vetoed for every target.

Output after request acceptance is a deployment attempt, not a Registry entry. Worker repeats the authoritative gate immediately before signing, then uses P-CMD-005. Failure supplies a reason and preserves required history at the agreed attempt boundary. An Unknown attempt is reconciled by its identity before another attempt is permitted. Balance-after-maximum-cost is a UI estimate, never authorization to bypass a fresh balance check.

### P-CMD-005 — M2 → M1 restricted signing (INT-012)

**Sources:** §§5.6,6.3 pp7,9; §10.2 p19. The named signature `signTransaction(environmentId, tx)` is confirmed; everything about the object shapes below is PROPOSED.

Proposed `tx` carries creation data (validated stored bytecode + encoded constructor values), supported chain identity, transaction value, gas/fee fields and reserved nonce. Deployment intent reference, artifact fingerprint, wallet generation and request/retry identity must be provided through a reviewed trusted internal context/envelope; they are **not an unapproved replacement of the two named function parameters**.

M1 verifies trusted M2 deployment-worker identity, environment/project association and expected signing key generation. Only M1 decrypts the key. Result is the representation needed for M2 to submit the transaction, never key material. Signed bytes/hash availability and secure persistence are decisions to settle with M2's crash protocol. Arbitrary user/API/build code must not be able to request this function.

Replace key is not permission to resign an Unknown attempt with a different key/nonce. See [atomicity/recovery review](../04-Architecture/Atomicity-and-Recovery-Review.md).

### P-CMD-006 — Registry → watcher and indexing batch (INT-020–022)

**Sources:** §§6.5,7.1 pp9–11. **Owners:** M2 confirmed Registry, M1 environment/artifact, M3 watcher/indexing.

Create-watcher input: existing Registry reference, selected event signatures and configuration; the asynchronous handoff (sent when the environment's watcher setting is on) identifies the registered deployment; watcher initialization is idempotent. Whether the handoff shares the same watcher record with a later manual Add Contract action and the exact duplicate identity remain open. Resolve address/network/ABI from authoritative references rather than trusting a copied browser address. (Updated Dec 2026 — RC-11, E-0244; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Proposed poll input: watcher ID, generation/config revision, prior successful cursor and network reset epoch if adopted. Resolve current environment/ABI. Proposed batch result identifies observed head/confirmed target/range, decoded records with complete blockchain identity, validity evidence and completion/failure diagnostics. Event persistence and cursor advance must be coupled so an unpersisted range is never marked successful (DERIVED). Confirmation boundary, initial cursor, epoch and reorg invalidation protocol are DEC-M3-003/004.

Event uniqueness must be designed with tenant/watchers in view: globally unique `(network, txHash, logIndex)` would collide for two organizations watching the same public event if events are stored independently per watcher. Choose a shared canonical event plus watcher association, or scope per-watcher uniqueness appropriately; both preserve blockchain identity. No tenant may gain another tenant's alert/settings or subscription data through shared chain evidence.

### P-CMD-007 — Alert evaluation / handling / notification (INT-024–027,003)

**Sources:** §§7.5–7.6 pp13–15; §§9.7,10.4 pp18,20. **Owners:** M3 domain, M5 delivery, M1 jobs.

Evaluation input: enabled rule identity/config revision and eligible Event or Transaction dataset with covered time/block range. Transaction evidence cannot be synthesized from emitted logs. Incomplete provider/trace coverage must yield explicit unavailable/incomplete evaluation, not a false claim the condition was not met. Exact completeness UX is proposed; acquisition/rate denominator/windows/grouping remain DEC-M3-006–008.

Handling input: alert ID, intended acknowledge/resolve/reopen action, optional investigation note and proposed expected current revision/requestKey. Output preserves status history/source evidence. Reopen returns Resolved to Open per §7.6; Reopened is an action label, not an independently approved stored status. Complete role/transition guard table remains DEC-M3-012.

Notification input proposal: stable source event identity, event type, project/resource link, trusted actor/author/deployer/rule references needed for recipient routing and approved safe display content. M5 resolves recipients and stores per-recipient read state. Source recipients remain exactly §10.4. Email is future ordinary delivery; reset email is separately required. Do not let a client specify arbitrary recipient IDs to bypass membership/resource checks.

### P-CMD-008 — Audit and invitations (INT-002,029)

**Sources:** §§9.4–9.5,9.8,10.3 pp17–19. M5 owns both capabilities; named `recordAudit(actor, action, resource, project, details)` stays intact.

Proposed trusted audit shapes: actor reference/system principal, action from baseline event set, typed resource reference, project reference and redacted details with operation identity for deduplication. Actor is carried from trusted server context. Whether audit failure aborts a domain mutation or uses durable later publication remains a shared decision; do not silently drop evidence.

Invitation proposal: target org/project reference, exact invited email and supported role scoped to that level, requestKey. Server resolves inviter authority. On acceptance, match authenticated invited identity and invitation validity, then grant membership once; a pending invitation alone grants none. Email normalization, delivery, expiry and project-to-org membership linkage remain DEC-M5-006. Project deletion is deliberately **not completed** by an invented cascade/soft-delete command; DEC-M5-003 blocks that destructive contract.

## Producer-consumer acceptance tests — PROPOSED

| Contract | Required test evidence before implementation sign-off |
| --- | --- |
| Run ingress | Forged signature; repeated delivery/request; moved branch head; missing SHA; config-save race; same-project serialization |
| Stage hook | SHA/container mismatch denied; failed scanner not clean; policy result carries exact version/evidence; cleanup after failure |
| Approval | Wrong role (not PM or listed Developer); self-approval attempt while the option is off; missing rejection reason; double-click/retry; concurrent reviewers and settings change under agreed policy (Updated Dec 2026 — RC-01, E-0114; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Deployment/signing | Foreign resource IDs; Test only; tampered bytes; revoked permission; balance drop; wrong chain; unauthorized signer caller; no raw key anywhere |
| Recovery/Registry | Crash before/after signing/broadcast/persist; delayed/reverted receipt; no duplicate attempt on retry; one Registry per confirmed attempt |
| Watcher | Same public event in multiple tenants; batch crash; retry duplicate; invalid ABI; outage catch-up; reorg invalidation and downstream correction |
| Alert/inbox | Event/transaction distinction; incomplete dataset; repeated evaluation; named/default recipients; per-recipient read independence; reopen to Open |
| Audit/invitation | Domain/event crash boundary; redaction; unauthorized audit read; wrong invitation identity; replay; pending invitation has no access |

These are proposed verification scenarios. No application code, endpoint or migration has been built or tested in this review.
