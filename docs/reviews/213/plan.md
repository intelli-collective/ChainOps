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

## PR 2 (Closes #213): handler + screens (M2)
3. `jobs/submit-deployment.handler.ts`: forJob, re-check, nonce journal, sign, store raw tx, broadcast,
   Submitted + audit + enqueue confirm. Refusals complete the job. DeploymentJobsModule gets M4 gate.
   On start: raw tx stored -> rebroadcast same bytes; already Submitted -> no-op.
   OPEN: with retryLimit 0 and no reconcile handler, what re-runs the job after a crash
   (ADR-025 r4.3; reconcile queue is only PROPOSED).
4. HTTP: use the Idempotency-Key (C-039; today only validated); unique-index violation -> WALLET_BUSY.
5. Web: enable Deploy now, Pending page with tx hash (Figma 6290:41983, 6290:44862).

## Tests
TST-08 delivered twice; crash after storing raw tx (hardhat-node); refusal does not block wallet; permission
denied; archived project.

## Notes
- Confirmation is #228: job is enqueued with no handler yet (ASSUMPTION).
- M2 has no API AGENTS.md although the web one points to it.
- Reviewers: M2 owner; M1 backup reviewer (author is M1 owner). Security review before PR.
