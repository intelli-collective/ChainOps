# Plan #213 (F-10a) - Deploy now on Local Hardhat. Status: approved by the lead 16 Dec 2026, two PRs; Dulmina informed

## Blocker found
`request-deployment.service.ts` writes `walletId: env.id`, but `deploy.deployments.wallet_id` has a FK to
`pipeline.deployer_wallets.id`. From the code and migration (not reproduced live), POST /deployments fails.
Fix: add `walletId: WalletId | null` to C-018 `EnvironmentDescriptor` (contract change, lead + M1 + M2).

## PR 1 (Refs #213): contract + signer (M1)
1. C-018 `walletId`; docs contracts.d.ts; M1 facade, stand-in, contract suite; M2 uses it + integration test.
2. `signer-internal`: SIGNER token, SignerError, the ADR-017 r3.2 checks, one test per refusal, both audits,
   key Buffer zeroed. Import alias matching the ESLint rule.
   ASSUMPTION: viem needs a hex string, which cannot be zeroed; sign from bytes if viem allows it.

## PR 2 (Closes #213): handler, recovery, Deploy now - approved by the lead 16 Dec 2026
PR 1 merged as #490. New branch `213-submit-deployment-job` from `main`; `compose.dev.yaml` stays out.

### Findings that change the earlier plan
- `requestDeployment` enqueues the user as `actor`; `forJob(payload, 'system.deployment.submit')` denies a user
  (`permissions.policy.ts:64`), so every job would be refused.
- A crashed job turns `failed` and holds the wallet key until `deleteJob` (SP-10). `QueueService` cannot delete
  a job or consume a dead-letter queue.
- The global interceptor already claims `Idempotency-Key`; no C-039 work (earlier item 4 was wrong).
- Lint allows the signer import in the handler file only, so the jobs module cannot import `SignerModule`.

### Needs the lead's decision
- **D1 recovery:** platform + `m1.QueueService` (contract) gain a worker-only dead-letter consumer (gives the
  source job id) and `deleteJob`. Submit queue gets `heartbeatSeconds: 30`; its dead-letter queue gets retries.
  Recovery: signed tx stored -> rebroadcast same bytes; none -> Failed `signing_failed`; then delete the source job.
  (Jobs-and-Events says Unknown first; ADR-025 r4.3 says rebroadcast. Proposed: rebroadcast, Unknown if that fails.)
- **D2 actor:** producer sends system `m2.deployment-submitter`; the handler re-checks `requestedByUserId` with
  `can(..., 'deployment.request')`. Edit the Actor cell in Jobs-and-Events.
- **D3 wiring:** `SubmitDeploymentModule` is defined in `submit-deployment.handler.ts` (composes `SignerModule` with
  M2 port, M4 gate, M5); `DeploymentJobsModule` imports it. No lint change.

### Handler order
1. `forJob`; load attempt. Not pending/queued -> no-op. Raw tx stored -> step 6.
2. Re-check: requester permission, project active, run, artifact hash, gate, chain ID, wallet + generation, balance
   against the frozen max cost. No wallet-busy check (it would find itself). A refusal, including a `forJob`
   denial, -> Failed `blocked_before_signing` + detail code + `m2.deployment.failed`; job completes.
3. Journal nonce = pending count (compare-and-set, raw tx still null).
4. `signTransaction`. `DECRYPTION_FAILED` / `SIGNER_UNAVAILABLE` -> `signing_failed`; other refusals as step 2.
5. Store raw tx, hash, `deploy.transactions` row (one DB transaction).
6. Broadcast. On error look up by hash: found -> continue; not found -> Unknown, job completes.
7. Submitted + `m2.deployment.submitted` + enqueue confirm (one DB transaction). No network call inside any.

### Request and screen
- Map the one-unresolved-per-wallet index violation to `WALLET_BUSY` (today a 503).
- Enable Deploy now: one key per review, reused on retry; then open the detail page.
- The detail page already polls and shows the pending states of 6290:41983. ASSUMPTION: the other layout in
  6290:44862 (timeline, evidence tabs) is not part of this ticket.

### Tests and commits
1. `feat(platform)`: dead-letter consumer, deleteJob, queue options (D1).
2. `feat(m2)`: handler, module, producer actor, unit tests (refusals, delivered twice, the 3 crash points,
   archived, permission denied).
3. `test(m2)`: hardhat-node + pg-boss: one broadcast, crash recovery, refusal leaves the wallet key free; API
   cannot resolve SIGNER; R213-02 real-gate and Sepolia cases.
4. `fix(m2)`: WALLET_BUSY mapping. 5. `feat(m2)`: Deploy now button + web tests.
Then the ticket's four steps on the Compose stack, run by a non-author; security review; handoff.

### Limits
- Likely over the ~600-line target (about 1,000 with tests). D1 cannot move out if this PR closes #213.
- Confirmation is #228: the confirm job has no handler yet. An Unknown attempt stays stuck until reconciliation
  exists (ASSUMPTION: a later ticket).
- M2 should confirm C-018 and C-022 (still open from PR 1).
- M2 has no API AGENTS.md although the web one points to it.
- Reviewers: M2 owner; M1 backup reviewer (author is M1 owner). Security review before PR.
