# Requirement Change Requests (RCRs)

We don't change S-REQ silently. When a design needs a requirement to change, it is listed here and decided at a gate.
Status: **Raised at Gate 1 (2 Dec 2026)**, all awaiting the owner.

| RCR | Requirement(s) | Current text (summary) | Proposed change | Why | Linked question | Status |
|---|---|---|---|---|---|---|
| RCR-01 | FR-M1-014 | Default pipeline Node version "20 LTS" | Default Node 24 LTS; selectable 22 / 24 / 26 | Node 20 reached end of life on 30 Apr 2026; Hardhat 3 needs Node ≥ 22.13 [Node release schedule; Hardhat Node support page, checked 2 Dec 2026] | OQ-14 | Raised |
| RCR-02 | FR-M3-012, AC-M3.2.F01-01, FR-M1-074 | Watchers poll "through the shared queue every configured 2 seconds"; watcher polling is a queue job | Watchers run as loops inside the worker, polling RPC on a configurable interval (2 s Local, 12 s Sepolia). They write to the database only on events and at checkpoints. The queue starts, stops and recovers watchers | 43,200 jobs per watcher per day keep the database awake 24/7 and exceed the Neon Free compute budget | OQ-04, OQ-05 | Raised |
| RCR-03 | 04-Architecture/Deployment-Models ("`.env` holds GitHub App details") | App credentials in `.env` | Encrypted in the database after the manifest flow; `.env` values override when set | The manifest flow returns secrets at run time; asking operators to paste a private key into `.env` is error-prone | OQ-16 | Raised |
| RCR-04 | FR-M5 sign-up (M5.2.F01), Deployment-Models "anyone signing up" | Open sign-up | Sign-up mode setting `open / invite / closed`; hosted defaults to `invite` | Strangers would run arbitrary code on the owner's free VPS | OQ-10 | Raised |
| RCR-05 | M5.2.F01 (no verification in S-REQ) | No email verification | Email verification required on hosted (setting), optional on self-hosted | Abuse control for hosted sign-up | OQ-10 | Raised |
| RCR-06 | FR-M4-041, FR-M5-071 | "Run waiting for approval" goes to PMs | Also notify Developers on the run-approver list | DEC-M4-012 (PROPOSED yes) | OQ-23 | Raised |
| RCR-07 | FR-M5-092 | Org deletion "removes its projects, members and GitHub connection" | Projects are archived and the organization is tombstoned. Access and the GitHub link are removed; run, Registry and audit history are kept | Conflicts with immutable history (BR-003, NFR on evidence retention, DEC-M5-003/011) | OQ-25 | Raised |
| RCR-08 | FR-M5-011/049/050 (project delete) | Delete with confirmation; semantics undefined | Delete = tombstone of an archived project; keys destroyed; history kept | Unblocks M5.4.F03 (DEC-M5-003) | OQ-25 | Raised |
| RCR-09 | FR-M1-059 "Also watch contracts added manually" (default off) | Meaning unclear: the Registry holds only M2 deployments, and M3 "Add Contract" already picks Registry contracts (FR-M3-003) | **Removed from MVP:** the environment setting "Also watch contracts added manually" is dropped; M3 "Add Contract" stays the manual monitoring path | Ambiguous requirement; nobody could define it | — | **Accepted 4 Dec 2026** |

## Errata — stale passages the 2 Dec reconciliation missed (no decision needed)

These texts still contradict decisions already made: F7-A/B/D, C-04, C-06, C-44, the 30 Nov answers and the 2 Dec addendum. They need editing, not deciding. We'll treat the decided rule as authoritative in the meantime.

- "PM approval" or "a PM other than the initiator" in M2 and M4 texts. Should be: PM or a listed Developer; self-approval only when the option is on.
- "Self-approval prohibited" wording that remains in some module texts.
- Watcher start described as "mandatory", and a watcher state "Failed", in M2/M3 texts. Should be: per-environment setting, and the six M3 states.
- "Approval count" in M5 interface IF-M5-010. Should be: one decision per run (F7-D).
- pg-boss described as "conditional" or "if Node". It is DECIDED (2 Dec).
- No archive behaviour (BR-023) in any M1–M4 interface document.

Full row-by-row tables: `discovery/P1-Contracts.md` item IMP-C-045 (19 rows), and the "RCR candidates" sections of `discovery/P1-Modules.md`.
