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

---

# Claude Review - #213 Deploy now on Local Hardhat (PR 2 of 2)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/213/handoff.md (second section)
- Module / developer / tool: M2 + platform, M1 tests / Trishan Fernando / Claude Code (claude-sonnet-5-5)
- Review range: `5993ae98...90c70571` (branch `213-submit-deployment-job`, not pushed, no PR)
- Revision check: handoff matches the code. Base equals the merge base and `origin/main`, 31 files as listed, only `handoff.md` after the reviewed SHA. No AI trailers in the commits.
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-16. Same model as the author tool, so it does not replace the M2 and backup reviews.
- Skills applied: code-review + security-deployment-review + documentation-consistency

## 2. Overall decision
**FAIL** - no Critical or High code defect found; the ticket's test steps are not run and the contract changes lack M2 confirmation.
Blocking items: R213-08, R213-09.

To reach PASS WITH WARNINGS:
1. A non-author runs the F-10a test steps on Compose at a pinned commit (run the migrate step first, for the new queue options).
2. M2 (Dulmina) approves the C-006, C-021 and Jobs-and-Events changes on the PR.

## 3. Critical findings
None.

## 4. High findings
### R213-08 The ticket's visible result and test steps are not verified
- File: `docs/reviews/213/handoff.md` section 6
- Evidence: "Deploy: Pending with a transaction hash", "Double click sends one transaction" and "Reject the run before signing" are Not verified.
- Impact: the F-10a acceptance (DoD A19) is open.
- Recommended fix: a non-author runs the steps. Note R213-10: after step 1 the wallet stays busy, so step 3 needs a fresh database or must run first. Stopping the worker before the request gives time to reject the run.
- Status: CONFIRMED - Open

### R213-09 Contract changes are not confirmed by M2
- File: `packages/contracts/src/m1/queue.ts:64`, `docs/predev/04-Contracts/Contract-Catalogue.md` (C-006, C-021), `Jobs-and-Events.md:43`
- Evidence: D1-D3 were approved by the lead, who is also the author. M2 owns the submit queue and has not approved (handoff section 8).
- Impact: a queue actor, dead-letter rule and `QueueService` signature change without the provider's confirmation (R4, ADR-030 r5.3).
- Recommended fix: M2 approves on the PR; the M1 backup reviews the lead-path files.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status / owner |
|---|---|---|---|---|---|---|
| R213-10 | Medium | `deployments.repository.ts:102`, `submit-deployment.handler.ts:165` | Attempts stay Pending until #228, and a Pending attempt blocks its wallet. Local account #0 is shared, so **after one successful Local deploy every later Local deploy on that stack is `WALLET_BUSY`**. This follows BR-019, but the handoff does not say it. | Merge #228 soon after or before, or the lead accepts it; tell the team and the tester. | CONFIRMED | Open - lead |
| R213-11 | Medium | `submit-deployment.handler.ts:246` | A Failed attempt sends no `deployment.failed` notification; `Jobs-and-Events.md:149` requires it for every Failed status, including Blocked before signing. F-10b covers notification but the handoff does not name these paths. | Add it in the same transaction, or record that #228 covers the submit handler's Failed paths. | CONFIRMED | Open - Trishan |
| R213-12 | Medium | `submit-deployment.handler.ts:195,209` | If the RPC client cannot be built (nothing sent), the attempt goes straight to Unknown and the job completes, so there is no retry. With no reconciler the shared wallet stays busy. BR-019 safe. | Decide: retry the stored bytes before marking Unknown, or accept until reconciliation exists. | CONFIRMED | Open - lead / M2 |
| R213-13 | Low | `queue-registry.ts:41` | After 20 dead-letter retries (for example a long database outage) the attempt stays Pending and the failed job keeps the wallet key, with no automatic way out. | Cover it in reconciliation or a runbook (`pnpm jobs:dead`). | CONFIRMED (by config) | Open - M2 |
| R213-14 | Low | `presign-recheck.service.ts:1` | The comment says every preflight check is run again; constructor-argument validation and the gas estimate are not. Arguments are frozen and the signer checks value and gas cap. ADR-025 r2.1 does not list the two. | Correct the comment. | CONFIRMED | Open - Trishan |
| R213-15 | Low | branch | About 1,780 changed lines, over the ~600 target, and no PR yet. | Lead accepts the size. | CONFIRMED | Open - lead |

### PR 1 findings carried forward
| ID | Outcome | Evidence |
|---|---|---|
| R213-02 | Fixed and verified | `signer.gate.int.spec.ts` BR-022 cases (real M4 gate, Sepolia) pass. |
| R213-06 | Resolved | Dulmina approved and merged #490 (2026-12-16, empty review body), which carried the argument. |
| R213-03, R213-04, R213-05 | Not fixed | Owner decisions still open. |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Visible result and three test steps | Not verified | Not verified | R213-08. Code path, one-key retry and hash display are present and tested with stubs. |
| Delivered twice, one broadcast | Met | Met | `[TST-08]` |
| Crash after storing raw tx | Met | Met | `[AC-#213]` on a real Hardhat node, ran (not skipped) |
| Refusal does not block the wallet key | Met | Met | Refusals complete the job; handler cases insert a new attempt; `[C-006]` on real pg-boss |
| #239 refusal tests, contract suite | Met | Met | PR 1 review; unit and integration runs |
| #239 Key material not retained | Partially met | Met (by inspection, as round 1) | `signer.service.ts` zeroes the buffer |
| Signer part built with M1 | Met | Met | #490 merged |
| ADR-017 r1.1 API cannot resolve SIGNER | Met | Met | `worker-wiring.int.spec.ts` |
| BR-019 / BR-020 / BR-022 / BR-023 | - | Met | handler and gate specs |

Not counted as requirements: the other layout in Figma 6290:44862 (handoff ASSUMPTION); sending value (#246, the wizard sends `valueWei: "0"` for both estimate and request).

## 7. Security observations
Surfaces checked: B, C, D, E, I, J, K.
- The signer is imported only by the handler file and resolves only in the worker.
- The requester's permission, project state, wallet and generation, run, artifact hash, gate, chain ID and balance are checked again before the nonce is journaled. The gate enforces `main`.
- Every submit write is a compare-and-set on Pending + Queued and on whether signed bytes exist. A recovery racing a live handler cannot sign twice or broadcast a second, different transaction.
- Signed bytes are committed before broadcast; recovery only re-sends them. No network call inside a transaction.
- Recovery runs as `m2.reconciler`, replacing the payload actor, so it also works on an archived project (approved in D1).
- No secret-like strings in the diff.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `pnpm lint`, `pnpm typecheck`, build | PASS | PASS |
| `pnpm --filter @chainops/contracts test` | PASS (632) | PASS (632) |
| `pnpm --filter @chainops/api test` | PASS (774) | PASS (774) |
| API integration with a throwaway Hardhat node | FAIL (875 passed, 2 failed) | FAIL (874 passed, 3 failed, 0 skipped): 5 s timeouts in `database.int.spec.ts` |
| `vitest run --project integration database.int` | PASS | PASS (23, two files match) |
| `pnpm --filter @chainops/api-client test` | PASS | PASS (2) |
| web `node --test`, first half | FAIL (101/102, `[#91]`) | FAIL, same single test |
| web DOM tests | PASS (247) | PASS (247) |
| `pnpm openapi:generate` | - | no drift |

- Quality: the handler's refusal, crash and recovery cases are good. The dead-worker heartbeat path is not exercised end to end.
- Missing tests: a worker killed mid-job and detected by heartbeat.

## 9. Unverified items
- CI: branch not pushed. It should settle the local timeouts and `[#91]` (path with spaces); neither was compared with `main` here.
- The Compose run, including the queue option update on an existing database.
- Heartbeat detection time on `DB_PROFILE=neon`, where the monitor interval differs.
- `signer.gate.int.spec.ts` was run but not read line by line.

## Decisions needed
- M2 (Dulmina): R213-09; R213-12.
- Lead: R213-10 (merge order with #228), R213-15; R213-03 to R213-05 from PR 1.
