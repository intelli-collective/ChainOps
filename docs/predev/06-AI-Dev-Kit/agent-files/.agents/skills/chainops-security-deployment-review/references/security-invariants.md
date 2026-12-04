# ChainOps security invariants (review checklist)

A short checklist for the security pass of `chainops-code-review`. **The source docs win**: each section names its file. If code, this list and a source disagree, report it as a conflict for the lead. Read only the sections for the surfaces the diff touches.

## A. Authentication (M5)
Source: docs/predev/05-Security/Security-Decisions.md §8; ADR on auth (see `01-Decisions/ADR/`)
- A1 Server-side sessions are stored in PostgreSQL behind an opaque random `__Host-` cookie (HttpOnly, Secure, SameSite=Lax). They expire after 7 days idle and 30 days absolute.
- A2 Passwords are hashed with argon2id. Login-failure counters live in PostgreSQL.
- A3 Roles are re-read on every request.
- A4 Sign-up on the hosted instance is invite-only.

## B. Authorization
Source: docs/predev/05-Security/Security-Decisions.md §10; `docs/predev/04-Contracts/Permission-Catalogue.md`; ADR-020
- B1 One shared permission guard, which denies by default, is used by API routes **and** workers.
- B2 Every query is scoped to its organization and project.
- B3 Roles are fixed: Org Owner/Admin/Member, and project PM/Developer. The only per-person exception is the run-approver list, which the PM manages.
- B4 The governance settings ("Require human approval", self-approval, the approver list) are PM-only.
- B5 Org Owners/Admins are **read-only** on project settings, environments, wallets and policy unless they are the PM ("Yes*" = option C, DEC-M5-001 closed; Permission-Catalogue).
- B6 An archived project starts no runs, allows no approval decisions and starts no deployments. Archiving is refused while any deployment attempt is Pending or Unknown.
- B7 An organization has exactly one Owner. Only the Owner transfers ownership or deletes the organization. An Admin can't remove the Owner, and a project's only PM can't be removed.

## C. Approvals and governance (owned by M4)
Source: `docs/predev/03-Shared-Data/Shared-Enums-and-States.md` (approval states); M4 `AGENTS.md`; `checkRunForTarget` in `contracts.d.ts`
- C1 Each pipeline run gets exactly one approval decision. There is no approval on the deployment request.
- C2 The approvers are the project PM plus the Developers on the run-approver list.
- C3 Self-approval is a per-project option that only the PM toggles. It is off by default.
- C4 "Require human approval" is on by default. When it is off, the system auto-approves for Local Hardhat only; Sepolia always needs a human approval.
- C5 Only runs from `main` can be approved or deployed.
- C6 Approval data lives only in M4's tables, with no copy on pipeline runs.
- C7 Exact approval state and filter names (e.g. `auto_approved_local_only`, `approval_source`) come only from `Shared-Enums-and-States.md` / `contracts.d.ts`.
- C8 When a policy is saved, pending runs are reevaluated synchronously; approved runs are excluded, and a run that becomes blocked leaves the queue. The synchronous design is; the reevaluation itself is.
- C9 A human may reject an auto-approved run. It then becomes Rejected and is no longer eligible for Local.

## D. Signer, wallets and keys (M1 owns the signer; M2 calls it)
Source: docs/predev/05-Security/Security-Decisions.md §5–6; ADR-016, ADR-017
- D1 The signer can be reached only from M2's submit job. This is enforced through dependency-injection scope, a lint rule and a runtime check.
- D2 Immediately before signing, the signer checks:
  - M4's gate, `checkRunForTarget(run, network)`, which reads the **persisted** approval and its source (System approval counts for Local only);
  - the chain ID;
  - that the transaction creates a contract;
  - the artifact's SHA-256 fingerprint;
  - the nonce.

  It never trusts a flag from the frontend or the request.
- D3 The signed transaction is saved before it is broadcast.
- D4 Nonces are serialized per chain ID and wallet through a strict-FIFO queue.
- D5 There are two root keys: the wallet key, which only the worker receives, and the data key, used by the API and the worker. Per-purpose subkeys are derived with HKDF, and data is encrypted with AES-256-GCM. As a result, the API never holds the wallet key, and wallet generation runs as a worker job.
- D6 Networks:
  - Local Hardhat: chain 31337, account #0, 1 confirmation.
  - Sepolia: chain 11155111, a generated wallet, 2 confirmations, a warning below 0.02 ETH.
  - No mainnet, no key import, no MetaMask.
- D7 Replacing a Sepolia key is refused while a deployment is Pending or Unknown. The old key is kept as "retired".
- D8 Deleting an organization destroys its wallet keys.

## E. Submission and reconciliation (M2)
Source: docs/predev/05-Security/Security-Decisions.md §6; `docs/predev/04-Contracts/Contract-Catalogue.md` (M2)
- E1 Preflight runs when the user clicks "Deploy now", and a failed preflight stores nothing. A passing preflight creates the deployment attempt, which can't be edited or cancelled in the MVP. If the worker's re-check fails, the attempt ends as Failed, "Blocked before signing".
- E2 An ambiguous broadcast leaves the attempt Unknown until it is reconciled. Never sign again blindly.
- E3 A Registry failure must not trigger a redeploy, and a watcher failure must not change a successful deployment's outcome.
- E4 Create commands accept an `Idempotency-Key` header.

## F. Artifacts and history
Source: docs/predev/05-Security/Security-Decisions.md §11
- F1 Artifacts are immutable. Each carries the SHA-256 of the exact stored file and a Kind (Deployable or Test only), and has no status.
- F2 Registry versions are numbered per (project, environment, contract name).
- F3 The audit log is append-only, enforced by separate migrator and app database roles. Secrets are never logged.

## G. Run sandbox and checkout (M1)
Source: docs/predev/05-Security/Security-Decisions.md §1–4; ADR-015
- G1 Every run gets a fresh container and workspace. It runs as non-root, with all capabilities dropped and resource limits applied.
- G2 The worker controls a separate rootless Docker daemon through a socket proxy. Run code never sees the Docker socket.
- G3 The network is on only during Build, and off for Test, Slither and Cleanup. Platform services and cloud metadata are always blocked. On laptops (Docker Desktop) the blocking is weaker — accepted with a warning (G2-02 = A); strict blocks apply on the hosted VPS.
- G4 For checkout, the worker downloads the tarball with a one-repository, read-only installation token, pushes it into the container and revokes the token. The token and the deployer keys never enter the run container.

## H. Webhooks and the GitHub App
Source: docs/predev/05-Security/Security-Decisions.md §7; ADR-018
- H1 The webhook HMAC-SHA256 is computed over the raw body and compared in constant time.
- H2 Deliveries are deduplicated by `X-GitHub-Delivery` for 30 days.
- H3 Invalid-signature and duplicate deliveries are stored as **metadata only** (G2-01 = B; results `invalid_signature`, `duplicate_ignored` in `contracts.d.ts`).
- H4 The GitHub App secrets are stored encrypted in the database, and values in `.env` override them. The setup page is protected by a one-time setup token.

## I. Environment separation
Source: docs/predev/05-Security/Security-Decisions.md §3; `docs/predev/02-Platform/Hosting-Outline.md`
- I1 RPC URLs never leave M1 and never reach the browser.
- I2 The team's dev/demo database is on Neon's free plan. The hosted instance uses PostgreSQL on the Oracle VPS (aarch64). Tests never touch either shared database.
- I3 Local and hosted profiles have different run limits. The starting values are tuned by spikes.

## J. Secrets and logging
Source: docs/predev/05-Security/Security-Decisions.md §5; `docs/predev/02-Platform/Logging-and-Health.md`
- J1 No real secrets, keys, tokens or RPC URLs appear in code, tests, fixtures, logs or docs; only placeholders.
- J2 Logs are pino JSON, with secret masking and request/job correlation IDs.
- J3 Build secrets are write-only, and runs record variable names, not values.

## K. Retries, timeouts and duplicates
Source: `docs/predev/02-Platform/Jobs-Queue-and-Outbox.md`
- K1 A run is never retried automatically once it is Running. Before it starts, the queue may retry it up to 3 times.
- K2 Jobs that must happen are enqueued in the same transaction as the business write.
- K3 Every job re-checks permission and project state.
- K4 The API and the worker tolerate Neon cold starts (connection retry, sensible timeouts).
