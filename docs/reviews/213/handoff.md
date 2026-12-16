# Review Handoff - #213 Deploy now on Local Hardhat (PR 1 of 2)

## 1. Phase
- Ticket: #213 / F-10a - Deploy now on Local Hardhat
- Module: M1 Pipeline & Execution, M2 Deployment & Registry
- Developer: Trishan Fernando
- Development tool: Claude Code (claude-sonnet-5-5)
- Date: 2026-12-16

## 2. Objective
Store the real deployer wallet ID on a deployment attempt and add the M1 signer with its pre-signing checks. The submit job and screens are PR 2.

## 3. Implemented
- `walletId` on `EnvironmentDescriptor` (C-018), used by the deployment request
- Signer in `signer-internal/` with ADR-017 rule 3.2 checks and standalone audits (C-020)
- `organizationId` and `projectId` on `SignerCallContext`; `getJournaledNonce` on C-022
- Built-in Hardhat key refused outside chain 31337

## 4. Changed files
`git diff --name-status 72986b3b...608fbfd0` (20 files): `apps/api/src/modules/m1-pipeline/{public,signer-internal}/`,
`apps/api/src/modules/m2-deployment/{application,http,public}/`, `apps/api/test/support/`,
`docs/predev/04-Contracts/{Contract-Catalogue.md,contracts.d.ts}`, `packages/contracts/src/{m1,m2}/`.

## 5. Approved references
- docs/predev/01-Decisions/ADR/ADR-017-signing-and-nonce.md - rules 1-4
- docs/predev/01-Decisions/ADR/ADR-016-secrets-and-keys.md - rule 1.4
- docs/predev/04-Contracts/Contract-Catalogue.md - C-018, C-020, C-022
- Contract additions approved by the lead on 2026-12-16; C-022 gained an `environmentId` argument beyond the wording approved.
- Not approved / open: deriving account #0 from Hardhat's public test phrase; DEC-M2-007 gas cap

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| One test per refusal reason (#239) | Partially met | `signer.service.spec.ts`; no case for every code (e.g. attempt missing is covered as "not awaiting"; APPROVAL_NOT_VALID from a failed gate read is untested) |
| Key material not retained (#239) | Partially met | decrypted buffer zeroed; a string copy remains until garbage collection; not asserted by a test |
| Contract suite passes (#239) | Met | `signer.int.spec.ts`, `signer.service.spec.ts` |
| Delivered twice, one broadcast (#213) | Not met | PR 2 |
| Crash after storing raw tx (#213) | Not met | PR 2 |
| Refusal does not block the wallet key (#213) | Not met | PR 2 |
| API app cannot resolve SIGNER (ADR-017) | Not verified | module is not registered anywhere yet |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck`, `pnpm lint` | repo | PASS | |
| `pnpm --filter @chainops/api build` | API | PASS | |
| `vitest run --project unit` (apps/api) | API | PASS | 771 |
| `pnpm --filter @chainops/contracts test` | contracts | PASS | 630 |
| `vitest run --project integration` (apps/api) | API | FAIL | 852 passed, 2 failed (`[DB-37]` 5 s timeouts), 3 skipped |
| `vitest run --project integration database.int` | API | PASS | the failing file, run alone |
| `pnpm test` (root, before the last two commits) | repo | FAIL | web `[#91]` token drift test (folder name has spaces) |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: E2E and manual test (no screen change; developer skipped the manual check); comparison with `main` for the timeouts
- Test limitations: signer tested over in-memory dependencies, not the real database or M4 gate

## 8. Known limitations and unfinished items
- Signer is not wired into the worker; `@chainops/m1/signer-internal` alias not added (PR 2)
- Signer does not tie `runId`/`artifactId` to the attempt row
- Open questions for owners: what re-runs the submit job after a crash (ADR-025 r4.3); M2 confirmation of C-018 and C-022

## 9. Git
- Base branch: main
- Base commit SHA: 72986b3b4fb03e149ac4fb59ba51b6a79c1998a9
- Implementation branch: 213-deploy-now-local-hardhat
- Reviewed implementation commit SHA: 608fbfd0ad56b675cbb3f7956ee4e9df9f77def8
- Pushed to origin: yes
- Working tree at handoff: `infra/compose/compose.dev.yaml` (local port), `docs/reviews/213/plan.md`
- PR: https://github.com/intelli-collective/ChainOps/pull/490

## 10. Instructions for Claude's review
- Review range: `72986b3b...608fbfd0`
- Focus first on: `signer.service.ts`, the built-in key path, gate reason mapping
- Security surfaces touched (A-K from the security invariants): signer, deployer keys (letters not checked)
- Documentation consistency check needed: yes, C-022 and C-018 catalogue entries
- Commands to re-run: unit, contracts, integration
- Out of scope, don't review: `infra/compose/compose.dev.yaml`

## Fix round 1 - 2026-12-16
- Reviewed implementation commit SHA: cd16c352224715e599da713cb3e3b159dd5744b8 (base unchanged)
- Changed: `signer.service.ts`, `signer.service.spec.ts`, `environment-read.facade.spec.ts`
- R213-01: `walletId` asserted in the facade spec, wallet present and absent
- R213-02: failed gate read covered; the real-gate and Sepolia cases move to PR 2
- R213-07: only an archived project is `PROJECT_ARCHIVED`; other lifecycle failures are `ENVIRONMENT_NOT_FOUND`
- Lead (Trishan) approved on 2026-12-16: the C-022 `environmentId` argument, and delivering #213 in two PRs
- Still open: M2 confirmation of C-018 and C-022

| Command | Result | Notes |
|---|---|---|
| `pnpm lint`, `pnpm typecheck` | PASS | |
| `vitest run --project unit` (apps/api) | PASS | 774 |
| `vitest run --project integration` (apps/api) | FAIL | 851 passed, 3 failed (5 s timeouts in `database.int.spec.ts`), 3 skipped |
