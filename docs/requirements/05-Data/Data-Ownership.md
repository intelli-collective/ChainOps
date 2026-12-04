# Data ownership and security classification

The [ownership CSV](Data-Ownership.csv) lists every baseline entity, authoritative writer, consumers, relationship path and UI use. Ownership is SPEC-CONFIRMED by §11 pp20–22; explicit shared readers are supported by §10.2 p19. Additional UI consumers are DERIVED from the corresponding feature workflows.

## Authority rules

M1 owns run storage, but M4 sets policy and approval dimensions on a run (§10.1 p18). Model this as a write contract or controlled projection, not two independent authorities. M2 rechecks that authority before signing. M3 consumes Registry entries and artifact ABI references; it does not create Registry entries from unconfirmed transactions. M5 composes dashboard/report data and delivers notification events; it does not substitute its summaries for source evidence.

`transactions` under M2 is explicitly linked by `deployment_id`. The expanded transaction monitoring requirements of M3 include broader runtime activity, failed transactions and function calls. Reusing a deployment-only table as if it already contains all contract transactions is unsupported. Storage/acquisition design must be settled separately (§7.5 pp13–14; §11 p21).

## Proposed sensitivity guidance

| Information | Proposed classification | Required / recommended handling |
| --- | --- | --- |
| Deployer private key and install encryption key | Restricted secret | SPEC-CONFIRMED encrypted key, never shown, M1-only decryption, no run access; master-key method remains open |
| RPC URLs and secret build variables | Restricted secret | SPEC-CONFIRMED RPC encryption/secret-variable encryption and masking; authorize any projection |
| Password/reset-token hashes | Restricted authentication material | SPEC-CONFIRMED hash storage; PROPOSED exclude hashes from all ordinary API responses and logs |
| Emails, names, invitation recipients | Tenant personal data | SPEC-CONFIRMED organization/project isolation; PROPOSED data-minimizing projections |
| Source lines, logs, ABI, artifacts, findings, policies | Tenant engineering evidence | SPEC-CONFIRMED authorized access and secret masking; no public release/export assumed |
| Chain addresses/transactions/events | Public-chain facts with tenant associations | Chain facts do not remove authorization on ChainOps project context, notes and reports |
| Notes/audit/notifications | Internal collaboration/evidence | Honor documented viewer permissions and recipient scope; retention/export policy unresolved |

These category names are PROPOSED and are not new product roles or custom permissions.

## Lifecycle ownership boundaries

Runs are never edited/deleted and outcomes set once; execution progression is still recorded (§5.4 p7). Saved artifacts never change (§5.5 p7). Deployment attempts stay in history and Registry history is never overwritten (§§6.4–6.5 p9). Findings evolve across scans; watcher cursors progress; event validity may change after a reorg; failure records recover; alerts may be acknowledged/resolved/reopened; notifications acquire read state. These are separate lifecycles, not one global immutable-record rule.

Project deletion requires a confirmation but its physical effect on these retained records is unspecified (§9.4 p17). Do not choose cascade deletion. Agree a tombstone/archive/evidence-retention design as a proposal and preserve traceability until that choice is accepted.
