# Review Handoff - #109 test(m1): add stand-ins for run, sandbox, artifact, env and signer

## 1. Phase
- Ticket: #109 / T-M1-001 - test(m1): add stand-ins for run, sandbox, artifact, env and signer
- Module: m1 (reviewer @Trishan0); `platform.error.ts` is a lead path
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-06

## 2. Objective
In-memory stand-ins for every M1 facade, with a contract suite per facade (TST-11), so M2, M4 and
M5 can build before the real M1 services merge.

## 3. Implemented
- `apps/api/test/support/stand-ins/m1/`: stand-ins for RunReadService, RunSandbox,
  ArtifactReadService, EnvironmentReadService, RpcClientFactory, Signer, GitHubStatusService,
  ProjectSetupService and PipelineLifecycleHooks, plus fixed UUIDv7 ids (`ids.ts`; `run128` is
  the same id as M4's run #128 fixture) and an `index.ts`.
  - RpcClientFactory: in-memory chains by default; `fromTestEnv()` uses a hardhat node at
    `CHAINOPS_LOCAL_RPC_URL`.
  - Signer: Hardhat account #0 test key only (TST-07), viem `privateKeyToAccount`, EIP-1559
    contract-creation tx (no `to`). Refuses chain or wallet mismatch, unknown environment, and
    Sepolia (SIGNER_UNAVAILABLE).
  - RunSandbox: argument and path checks, 20 MB file cap, `close()` then M1_SANDBOX_CLOSED.
  - PipelineLifecycleHooks: a second delivery of the same event is a no-op.
- Contract suites (`defineContractSuite`) in `src/modules/m1-pipeline/public/*.int.spec.ts`, and
  the signer suite in `signer-internal/signer.int.spec.ts`.
- `SignerError` in `src/platform/errors/platform.error.ts`: DECRYPTION_FAILED and
  SIGNER_UNAVAILABLE map to M1_SIGNER_UNAVAILABLE, the rest to M1_SIGNING_REFUSED.
- TEMP-STAND-IN bindings (`application/temp-stand-in.providers.ts`) for 7 tokens, spread into
  `pipeline.module.ts`. Every method rejects with "TEMP-STAND-IN: …" (fail closed).
- `viem` 2.58.8 (exact, ADR-014) as an api devDependency.

## 4. Changed files
```
M	apps/api/package.json
A	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.spec.ts
A	apps/api/src/modules/m1-pipeline/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m1-pipeline/pipeline.module.ts
A	apps/api/src/modules/m1-pipeline/public/artifact-read.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/environment-read.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/github-status.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/lifecycle-hooks.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/project-setup.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/rpc-client-factory.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/run-read.int.spec.ts
A	apps/api/src/modules/m1-pipeline/public/run-sandbox.int.spec.ts
A	apps/api/src/modules/m1-pipeline/signer-internal/signer.int.spec.ts
M	apps/api/src/platform/errors/platform.error.ts
D	apps/api/test/support/stand-ins/m1/.gitkeep
A	apps/api/test/support/stand-ins/m1/artifact-read.stand-in.ts
A	apps/api/test/support/stand-ins/m1/environment-read.stand-in.ts
A	apps/api/test/support/stand-ins/m1/github-status.stand-in.ts
A	apps/api/test/support/stand-ins/m1/ids.ts
A	apps/api/test/support/stand-ins/m1/index.ts
A	apps/api/test/support/stand-ins/m1/lifecycle-hooks.stand-in.ts
A	apps/api/test/support/stand-ins/m1/project-setup.stand-in.ts
A	apps/api/test/support/stand-ins/m1/rpc-client-factory.stand-in.ts
A	apps/api/test/support/stand-ins/m1/run-read.stand-in.ts
A	apps/api/test/support/stand-ins/m1/run-sandbox.stand-in.ts
A	apps/api/test/support/stand-ins/m1/signer.stand-in.ts
M	pnpm-lock.yaml
A	docs/reviews/109/handoff.md
```

## 5. Approved references
- docs/predev/04-Contracts/contracts.d.ts, Contract-Catalogue.md (C-007, C-008, C-017 to C-020, C-031, C-032)
- docs/predev/02-Platform/Testing-Conventions.md - TST-07, TST-10, TST-11
- docs/predev/06-AI-Dev-Kit/modules/M1/
- docs/predev/01-Decisions/ADR/ADR-014 (viem pinned exactly), ADR-010 r11 (test key only)
- ASSUMPTION: Signer gets no TEMP binding, because it is worker-only (R8) and must not be
  injectable in the api process. RunSandbox has no DI token, so it has no binding either.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suites pass against the stand-ins | Met | 51 passed, 1 skipped (hardhat-node test, needs `CHAINOPS_LOCAL_RPC_URL`) |
| Signer stand-in returns a deterministic signed tx for hardhat account #0 (test key only) | Met | `signer.int.spec.ts`: same input gives the same raw tx; `recoverTransactionAddress` gives account #0; `parseTransaction` has no `to` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm -r typecheck` | workspace | PASS | |
| `pnpm lint` | workspace | PASS | |
| `vitest run --project unit` | apps/api | 281/282 | the failure is `correlation-id.spec.ts` on local Node 24 only, not touched here |
| contract suites (`*.int.spec.ts` above) | apps/api | 51 passed, 1 skipped | run locally with a temp vitest config without Testcontainers (they need no database); full `test:int` runs in CI |
- Coverage: UNAVAILABLE - not measured
- Not run: the hardhat-node RpcClientFactory test (no local node).

## 8. Known limitations and unfinished items
- Size is about 1,950 lines without the lockfile, over the usual PR size. It is one ticket's
  scope (9 stand-ins plus 9 suites); split by commit for review.
- `SignerError` lives in `src/platform/errors/` (lead path). It could move into M1 if the lead prefers.

## 9. Git
- Base branch: main
- Base commit SHA: 05119ec
- Implementation branch: 109-add-m1-stand-ins
- Reviewed implementation commit SHA: 386c7d5
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: draft, number in the PR page

## 10. Instructions for Claude's review
- Review range: `05119ec...386c7d5`
- Focus first on: `signer.stand-in.ts` (test key only, refusals), `temp-stand-in.providers.ts` (fail closed, no Signer binding), stand-in behaviour matching `contracts.d.ts`
- Security surfaces touched (A-K): signer (test key only, test code), sandbox (stand-in only)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm --filter @chainops/api exec vitest run --project unit`, `pnpm test:int`
- Out of scope, don't review: real M1 services
