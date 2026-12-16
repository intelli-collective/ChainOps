# Claude Review - #213 Deploy now on Local Hardhat (PR 1 of 2)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/213/handoff.md
- Module / developer / tool: M1 + M2 / Trishan Fernando / Claude Code (claude-sonnet-5-5)
- Review range: `72986b3b...608fbfd0` (branch `213-deploy-now-local-hardhat`, PR #490, draft)
- Revision check: handoff matches the code. Base equals the merge base, 20 files as listed, only `handoff.md` after the reviewed SHA.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-16
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**FAIL** - one unapproved contract argument (R213-06), and ticket criteria are unmet with no recorded approval for partial delivery. No code defect of High or Critical severity was found, and the #239 criteria are met.
Blocking items: R213-06; the three #213 criteria, the F-10a visible result and ADR-017 r1.1 (section 6).

To reach PASS WITH WARNINGS in a round 2:
1. The lead and M2 approve the `environmentId` argument (R213-06).
2. The lead records the partial-delivery approval on PR #490 (ADR-030 r4.1), which moves the #213 criteria and r1.1 to PR 2. Today `plan.md` (untracked) says the split is approved, and the PR body says "pending".

## 3. Critical findings
None.

## 4. High findings
### R213-06 C-022 `getJournaledNonce` takes an argument that was not approved
- File: `packages/contracts/src/m2/attempt-port.ts:21`, `docs/predev/04-Contracts/Contract-Catalogue.md` (C-022)
- Evidence: handoff section 5: C-022 gained an `environmentId` argument "beyond the wording approved". M2, the provider, has not confirmed C-022.
- Impact: a contract signature differs from what was approved (R4, ADR-030 r5.3).
- Recommended fix: keep the argument (it enforces ADR-017 r3.2-1 and 9) and get the lead's and M2's approval on the PR.
- Status: CONFIRMED (from the handoff) - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status / owner |
|---|---|---|---|---|---|---|
| R213-01 | Medium | `apps/api/src/modules/m1-pipeline/public/environment-read.facade.ts:51` | No test asserts that the real facade returns the wallet row's ID. The M2 tests use a stand-in descriptor, so the production half of the `wallet_id` fix is untested. | Assert `walletId` (wallet present and absent) in `environment-read.facade.spec.ts`. | CONFIRMED | Open - Trishan |
| R213-02 | Medium | `apps/api/src/modules/m1-pipeline/signer-internal/signer.service.spec.ts` | The gate is faked. Missing: failed gate read (`signer.service.ts:139`), and the ADR-017 Verification cases (human approval signs on Sepolia; auto-approval signs Local and is refused on Sepolia; rejected after auto-approval refused on both). | Add them, at least once against the real M4 gate (can go in PR 2). | CONFIRMED | Open - Trishan |
| R213-03 | Low | `signer.service.ts:26` | Gas cap is a fixed 30,000,000. ADR-017 r3.2-8 proposes the latest block gas limit until DEC-M2-007. | Decide the value, or record the fixed cap. | CONFIRMED | Open - Dulmina / lead |
| R213-04 | Low | `signer.service.ts:136-157` | `runId`, `artifactId` and wallet come from the caller and are not tied to the attempt row. An M2 bug could sign another approved artifact of the same project under this attempt. ADR-017 does not require the tie. | Decide whether C-022 should expose the attempt's run and artifact. | CONFIRMED | Open - lead / M2 |
| R213-07 | Low | `signer.service.ts:123` | Every failed lifecycle check is reported as `PROJECT_ARCHIVED`, including a deleted project or another organization (`M5_PROJECT_NOT_FOUND`). The refusal and its audit reason are then wrong. | Map not-found to a fitting refusal code, or record why not. | CONFIRMED | Open - Trishan |
| R213-05 | Low | `signer.service.ts:30,204` | Hardhat's public test phrase is in source. It is refused on any chain but 31337 and controls no real funds. | Lead accepts or rejects this against R7. | CONFIRMED | Open - lead |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| #239 One test per refusal reason | Partially met | Met | All 16 `SignerRefusalCode` values have a case that asserts the reason and the refusal audit. Branch gaps are in R213-02. |
| #239 Key material zeroed / not retained | Partially met | Met (by inspection, ADR-017 r3.5) | Buffer zeroed at `signer.service.ts:222`. A string copy lasts until garbage collection (viem takes a string). No test. |
| #239 Contract suite passes | Met | Met | Unit and integration runs below. |
| #213 Delivered twice, one broadcast | Not met | Not met - PR 2 | No submit handler. |
| #213 Crash after storing raw tx | Not met | Not met - PR 2 | As above. |
| #213 Refusal does not block the wallet key | Not met | Not met - PR 2 | As above. |
| ADR-017 r1.1 API cannot resolve SIGNER | Not verified | Not verified | `SignerModule` is not registered anywhere. |

Not counted as requirements (proposals or open questions): DEC-M2-007 gas cap; the job re-run after a crash (ADR-025 r4.3).

## 7. Security observations
Surfaces checked: B, C, D, E, I, J.
- The signer re-reads environment, wallet, project lifecycle, attempt, nonce, gate and artifact; refusals throw before decryption.
- Environment, attempt, gate and artifact reads are scoped to the project.
- The built-in key is refused unless `tx.chainId` is 31337, and `tx.chainId` must equal the environment's chain.
- Generated keys: `generate-wallet.handler.ts` encrypts the hex string with the same AAD the signer decrypts with, so the formats match.
- Decryption errors carry no cause; audits hold no key material. No 64-hex literal or key in the added lines; the only match is R213-05.
- ESLint restricts the signer to the submit handler, including relative and dynamic imports (`packages/config/eslint.boundaries.js`).
- Nothing calls the signer yet, so there is no new runtime path to a signature.

Contracts: the C-018, C-020 and C-022 changes are additive, and `contracts.d.ts`, the catalogue and `packages/contracts` agree. M2 confirmation (and other C-018 consumers) is still open on the PR.

Note for PR 2: `isAwaitingSignature` requires `stage === "queued"` (`attempt-port.facade.ts:30`), so journaling the nonce must not move the stage before signing.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm --filter @chainops/contracts test` | PASS (630) | PASS (630) |
| `vitest run --project unit` (apps/api) | PASS (771) | PASS (771) |
| `vitest run --project integration` (apps/api) | FAIL (852 passed, 2 failed) | FAIL (851 passed, 3 failed, 3 skipped): 5 s timeouts in `database.int.spec.ts` (two `[DB-37]`, one `[#99 AC3]`) |
| `vitest run --project integration database.int` | PASS | PASS (22) |
| `pnpm typecheck`, `pnpm lint`, API build | PASS | not re-run; CI `typecheck`, `lint`, `build` pass |
| CI on PR #490 (`74e6c90b`) | - | all checks pass, including `test-integration` and `e2e` |

- Coverage: not measured. Refusal tests are good; the real gate, the real database and the Sepolia success path are not exercised by the signer.
- Missing tests: R213-01, R213-02.

## 9. Unverified items
- Nest wiring of `SignerModule.withDependencies`: verified only when PR 2 registers it and boots the worker (plus the API boot test for r1.1).
- Local integration timeouts: not compared with `main`. CI passes and the files pass alone.
- The original `wallet_id` foreign-key failure was not reproduced live.
- Manual test steps of F-10a: not runnable until PR 2.

## Decisions needed
- Lead and M2 (Dulmina): approve or change the C-022 `environmentId` argument (R213-06).
- Lead: record approval of the partial delivery on PR #490.
- Lead: R213-05 (test phrase in source) and R213-04 (attempt binding).
- Dulmina (M2): R213-03 (gas cap); confirm C-018 and C-022.

---

## Review round 2 - 2026-12-16
- Previous reviewed SHA: `608fbfd0`; new reviewed SHA: `cd16c352`; delta reviewed: `608fbfd0..cd16c352` (3 code files, plus the handoff commit)
- Note: the reviewer also wrote this fix, in the same session, so this round is not independent. The M1 backup or M2 review on the PR covers that.

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R213-01 | Open | Fixed and verified | Facade spec asserts `walletId` with and without a wallet; unit run passes. |
| R213-02 | Open | Partially fixed | Failed gate read now tested. Real-gate and Sepolia cases deferred to PR 2 (Trishan). |
| R213-03 | Open | Not fixed | Waits for DEC-M2-007 (Dulmina / lead). |
| R213-04 | Open | Not fixed | Owner decision (lead / M2). |
| R213-05 | Open | Not fixed | Lead has not ruled on the test phrase. |
| R213-06 | Open | Partially fixed | Lead (Trishan) approved the argument, 2026-12-16. M2, the provider, has not confirmed. |
| R213-07 | Open | Fixed and verified | `signer.service.ts` maps only `M5_PROJECT_ARCHIVED` to `PROJECT_ARCHIVED`; a deleted-project case passes. |

- Partial delivery: approved by the lead (Trishan), 2026-12-16. The #213 criteria, the F-10a visible result and ADR-017 r1.1 are now PR 2's scope and no longer block PR 1.
- Tests re-run: lint and typecheck PASS; unit PASS (774); integration 851 passed, 3 failed, 3 skipped (the same three timeouts as round 1, in a file the delta does not touch). CI on the new head is not yet checked.
- New findings: none
- Decision: **FAIL** - one blocker is left: M2 confirmation of C-022 (R213-06). Once Dulmina approves it on PR #490, this becomes PASS WITH WARNINGS with no code change.
