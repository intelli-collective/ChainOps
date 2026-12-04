# Integration architecture

**Evidence:** SPEC-CONFIRMED where cited; all transport/package choices remain UNRESOLVED unless explicitly named.

| Producer | Consumer | Data or operation | Trigger | Contract / failure implication | Source |
| --- | --- | --- | --- | --- | --- |
| M5 | M1–M4 | Membership/role checks | Every protected operation | Backend checks tenant and permitted action; stale UI permission cannot authorize work | §§3,9.3 pp3–4,17; §10.2 p19 |
| M1 | M5 | Repo picker and pipeline steps | Project creation | No branch picker in repository step; default branch from GitHub; connection loss prevents usable source selection | §§5.1–5.2 pp5–6; §9.4 p17 |
| GitHub | M1 | Push, installation and repository access events | App webhook | Signature/delivery dedup/branch filter; disconnected projects do not run | §§5.1,5.3 pp5–6 |
| M1 | M4 | Run/commit/build/tests/source/artifact references | Slither/Policy stages | Exact run identity; missing/failed scan is Execution error, not a clean finding list | §§5.4,8.1 pp6,15 |
| M4 | M1 | Scan stage result and policy decision | Run orchestration | Keep policy result separate from findings and outcome; integration timing undecided | §§8.1–8.3 pp15–16; §12 p22 |
| M1+M4 | M2 | Run, artifact, environment, policy and approvals | Wizard and pre-sign recheck | Fail closed on missing evidence, rejection, unsupported network, hash mismatch or funding failure; Local rejection wording conflict retained | §§6.1–6.3 pp8–9; §§8.4–8.5 p16; §10.1 pp18–19 |
| M2 | M1 | signTransaction(environmentId, tx) | Deployment worker | Only M2 worker; key decrypted inside M1 and never returned | §§5.6,6.3 pp7,9; §10.2 p19 |
| M2 | RPC | Contract creation and receipt checks | Submit/confirm jobs | Hash alone not success; Unknown must reconcile before another attempt | §§6.3–6.6 p9 |
| M2 | M3 | Confirmed Registry record and ABI reference | Asynchronous watcher start after Registry registration when the environment's watcher setting is on (default); manual Add Contract remains available | M2 handoff is idempotent and sent only when the setting is on; M3 owns initialization/recovery (Updated Dec 2026 — RC-11, E-0237; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) | §§6.5,7.1 pp9–10; §12 p22 |
| M1+M2 | M3 | Environment RPC, confirmations, Registry artifact ABI | Poll and decode | No deployer key needed; stale ABI/decode failures become incident records | §§5.5–5.6 p7; §7.1 p10 |
| M3 | M5 | Alert-triggered event | New alert generation | M5 routes to rule recipients (default PMs/Developers); recovery of watcher is not alert resolution | §§7.6,10.4 pp14–15,20 |
| All | M5 | recordAudit(actor, action, resource, project, details) | Listed domain actions | One shared audit table/function; error atomicity unresolved | §§9.8,10.3 pp18–19 |
| M1–M4 | M5 | Authorized summary/evidence reads | Dashboard/report | Preserve independently owned identities; report links commit through monitoring | §§9.6,9.9 p18 |

See [interface catalog](../06-Interfaces/API-Capability-Catalog.md) for input/output, authorization, errors and idempotency per required capability. See [data ownership](../05-Data/Data-Ownership.md) for the authoritative writer of each entity.

## Event flow and atomicity

Module events are confirmed at a capability level; a domain event bus, outbox table, event version field, ordering guarantee or named transport is not specified. **PROPOSED:** use durable publication coupled to the domain mutation, with consumer deduplication, so a crash after a deployment confirmation cannot lose its required notification and a retry cannot duplicate the Registry entry. This can be designed within the existing PostgreSQL-backed architecture; it is not a confirmed new table or service.

## Context that must survive every handoff

**DERIVED from §§5.4–5.5,6.5,9.9,10.2:** organization/project scope; exact run and commit; configuration and policy evidence versions; artifact identity and fingerprint; environment/network; deployment/transaction; Registry contract version; watcher/event/rule/alert identity; actor or worker identity. Exact envelope names are unresolved. Never replace these references with display labels or assume a Figma example address is a real deployed resource.

## Reviewable concrete contracts

[Proposed command/result contracts](../06-Interfaces/Proposed-Command-and-Result-Contracts.md) provide actual field-level review concerns for the existing capability handoffs. [Atomicity/recovery](Atomicity-and-Recovery-Review.md) examines races and crash boundaries. Both preserve PostgreSQL queue ownership and logical modules; proposed envelope/journal/outbox mechanisms are not confirmed deployed services or tables.
