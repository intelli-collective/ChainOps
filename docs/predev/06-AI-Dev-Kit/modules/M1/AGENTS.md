<!-- Repo path: apps/api/src/modules/m1-pipeline/AGENTS.md -->
# M1 Pipeline & Execution — agent instructions

Owner: Trishan (team lead) `@Trishan0` · Backup: `@kaveesha-neth, @Dulmina03, @achinthailusha` · Nest module `PipelineModule` · DB schema `pipeline`.
UI code: `apps/web/src/features/m1-pipeline/` (its `AGENTS.md` points here). Root rules in `/AGENTS.md` always apply. Paths are from the repo root.

## Scope
GitHub App connection and webhooks; pipeline configuration and build variables; run triggering, queueing and execution in the run sandbox (stages Checkout, Build, Test, Slither, Policy, Cleanup); artifacts and their SHA-256; environments, deployer wallets and the **signer**; RPC client factory; orphan-container cleanup.
The lead also owns `apps/api/src/platform/` (queue, db, config, logging, health) — scope `platform`, not `m1`.

## Owned shared tables (Shared-Tables §5)
`pipeline.github_installations` (T-13), `pipeline.repositories` (T-14), `pipeline.webhook_deliveries` (T-15), `pipeline.pipeline_configs` (T-16), `pipeline.pipeline_runs` (T-17), `pipeline.pipeline_stages` (T-18), `pipeline.artifacts` (T-19), `pipeline.environments` (T-20), `pipeline.deployer_wallets` (T-21).
Module-private (not shared): `pipeline.granted_repositories` (repository IDs for the project wizard before a project exists, #156), build variables table (IMP-D-014, LATER-M1 in Deferred-Decisions), log files on disk (`CHAINOPS_STORAGE_DIR`).

## Interfaces (Contract-Catalogue §2; types in `packages/contracts/src/m1/`)
Provides:
- C-006 Queue service and job envelope (code in `src/platform/queue/`; only `QueueService` imports pg-boss, JOB-01).
- C-007 Run reads and run evidence · C-008 RunSandbox capability object (for M4's Slither stage).
- C-017 Artifact read API · C-018 Environment and wallet reads (incl. balance-low) · C-019 RPC client factory (no secrets).
- C-020 Signer `signTransaction` (M2 submit job only) · C-032 GitHub connection status reads · C-031 project-wizard steps (with M5) · C-034 dashboard summary reads (M1 part).
Consumes:
- M5: C-001 permissions, C-002 lifecycle guard, C-003 call context, C-004 audit, C-005 notifications, C-027 archive, C-028 project delete, C-029 org delete, C-033 webhook ingress lifecycle check and pusher matching.
- M4: C-009 Slither and Policy stage calls, C-010 `onRunFinalizedInTx`, C-011 `getRunGovernance`, C-013 `checkRunForTarget` (signer re-check), C-016 scan reads.
- M2: C-022 attempt read port (`isAwaitingSignature`). C-036 shared pure helpers (contracts package).

## Queues and events it produces (Jobs-and-Events — exact names)
- Queues (M1 handles): `m1.execute-run`, `m1.cancel-run`, `m1.cancel-runs-for-archive`, `m1.sweep-orphan-containers`, `m1.generate-wallet`, `m1.process-github-event`.
- Audit (10): `m1.github.connected`, `m1.github.disconnected`, `m1.pipeline_config.changed`, `m1.run.started_manually`, `m1.run.cancelled`, `m1.environment.created`, `m1.environment.changed`, `m1.wallet.key_replaced`, `m1.signer.transaction_signed` (standalone), `m1.signer.signing_refused` (standalone).
- Notifications: `run.failed`, `wallet.balance_low`.

## Requirements (S-REQ, `docs/requirements/`)
- FR-M1-001 … FR-M1-083. BR-003, BR-004, BR-010 (consumes BR-006/007, BR-023 archive effects).
- Features: M1.1.F01–F02 GitHub · M1.2.F01–F02 configuration, build variables · M1.3.F01–F03 triggering · M1.4.F01–F03 execution · M1.5.F01–F02 artifacts · M1.6.F01–F03 environments, wallets, signer · M1.7.F01–F02 queue, orphan cleanup.
- ACs: AC-M1.1.F01 … AC-M1.7.F02. Folder: `docs/requirements/02-Modules/M1-Pipeline-and-Execution/` (Requirements, Workflows, Acceptance-Criteria, Submodules/*).
- Main ADRs: 014 (viem), 015 (sandbox), 016 (keys), 017 (signer, nonce), 018 (GitHub), 026 (pipeline rules).

## State machines and enums (names only — `docs/predev/03-Shared-Data/Shared-Enums-and-States.md`)
SM-1 Run (status + outcome), SM-2 Stage status. Enums: `RunStatus`, `RunOutcome`, `RunTrigger`, `StageName`, `StageStatus`, `ArtifactKind`, `RunnerNodeVersion`, `ConnectionStatus`, `GithubRepoAccess`, `EnvironmentConnectionStatus`, `WebhookDeliveryResult`, `WalletStatus`, `WalletKeySource`, `Network`.

## Permission actions you enforce (Permission-Catalogue)
`org.github.manage`, `pipeline.configure`, `buildVariable.manage`, `environment.edit`, `wallet.manage`, `run.start`, `run.cancel`, `run.rerun`; business parts of `project.create`. System actions per catalogue §5.

## Deferred decisions
`docs/predev/07-Development-Plan/Deferred-Decisions/M1.md` (also holds the platform-wide frontend foundation items). Decide them in the ticket that needs them; never earlier.

## Tests expected
- Every route: "permission denied" + "archived project" test (TST-09). Every handler: "delivered twice → one effect" (TST-08) and starts with `permissions.forJob`.
- Each facade you provide: contract suite against real service **and** stand-in in `apps/api/test/support/stand-ins/m1/` (TST-11).
- Security tests (TST-14): webhook one changed byte → 401; container-spec snapshot fails on any forbidden field (ADR-015 rule 3.7); secret-echo fixture never appears in stored logs; SSRF tests incl. DNS rebinding (ADR-021 rule 6); api refuses to boot with `CHAINOPS_WALLET_KEY` (ADR-016); one test per signer refusal row (ADR-017).
- Chain tests on `hardhat-node`, reset per file; never Sepolia in CI (TST-12).

## Module rules and pitfalls
1. Verify the webhook HMAC on the **raw body** with a constant-time compare **before** parsing JSON (ADR-018 rule 2). The delivery row and the run row are inserted in the same transaction (dedup on `delivery_id`).
2. Checkout tokens: one repo, `contents: read`, revoked after use, never cached, never logged or put in a job payload (ADR-015 rule 8, ADR-018 rule 4).
3. The signer lives in a worker-only `SignerModule`; its DI token is exported only from the `signer-internal` entry point (PROPOSED folder `modules/m1-pipeline/signer-internal/`), lint-restricted to M2's submit handler (ADR-017 rule 1). Write the standalone `m1.signer.transaction_signed` audit **before** returning bytes.
4. `CHAINOPS_WALLET_KEY` exists only in the worker. Never decrypt a key in the api process (ADR-016).
5. RPC clients only via `m1.rpc.clientFor(ctx, environmentId, purpose)` with the safe transport (https only, private ranges refused per connection) (ADR-029 R-21, ADR-021 rule 6).
6. Run logs go through `maskSecrets()` before writing (LOG-10). Secrets reach Build and Test only, as per-exec env (ADR-015 rule 9).
7. First run trigger is `manual` by the creator (ADR-029 R-07). Webhook system component is `m1.github-webhook` (R-15).
8. With `DB_PROFILE=neon`, nothing polls the database more often than hourly (DB-42); periodic work only through `QueueService.every` (JOB-14).
9. `getBalance` also writes the balance-low flag (ADR-029 R-17) — keep it in its own short transaction.

## Stop and ask (in addition to root §8)
- Any change to the container spec, network-per-stage plan, run limits defaults or runner image tools.
- Any change to signer checks, nonce handling or key encryption format.
- A new GitHub App permission or event subscription.
- A new `WebhookDeliveryResult`, `RunOutcome` or `StageStatus` value.
- Anything in `src/platform/` that changes behaviour for other modules (queue options, transaction helper, error mapping).
