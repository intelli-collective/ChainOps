# Claude Review - #228 Confirm a deployment and notify

## 1. Phase and reviewed revision
- Handoff: docs/reviews/228/handoff.md
- Module / developer / tool: M2 / Dulmina / Antigravity
- Review range: 92f2eb66...f175c552 (branch 228-confirm-deployment-and-notify, PR none)
- Revision check: handoff matches the code; only the handoff was committed after the reviewed SHA
- Reviewer: Claude (Sonnet 5.5), 2026-12-16
- Skills applied: code-review (job permission, archived project and signer boundary checked)

## 2. Overall decision
**FAIL** - 9 of the new integration tests fail on the branch, so CI would fail. The handler itself behaved correctly once the test data was fixed in a throwaway copy.
Blocking items: R228-01

## 3. Critical findings
None

## 4. High findings
### R228-01 The new integration tests fail
- File: apps/api/src/modules/m2-deployment/jobs/confirm-deployment.handler.int.spec.ts, apps/api/src/modules/m2-deployment/infra/deployments.repository.int.spec.ts
- Evidence: `vitest run --project integration src/modules/m2-deployment/ src/worker-wiring.int.spec.ts` gave 9 failed, 56 passed, 4 skipped. Causes, all in test setup:
  1. wallet `key_source` `'kms'` breaks `deployer_wallets_key_source_check` (use `'generated'`);
  2. several attempts insert the same `transactions.tx_hash` (make it unique per insert);
  3. the timeout test seeds two Pending attempts on one wallet (delete or finalize the first before the second);
  4. the pg-boss test registers the handler after `queue.start()` (start after register).
- Impact: CI fails; the acceptance criteria are not proven on the branch.
- Recommended fix: the four changes above. With them, the handler spec passed 8 of 8 in a throwaway copy, and the repository spec passed in the same M2 run.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R228-02 | Medium | jobs/confirm-deployment.handler.ts (notification `display.body`) | The bell shows the raw code: "Escrow deployed on local_hardhat." | Show "Local Hardhat" / "Sepolia" | CONFIRMED | Open |
| R228-03 | Medium | jobs/confirm-deployment.handler.ts (`markUnknownAndReconcile`) | `m2.reconcile-deployment` has no handler until a post-demo ticket. Unknown blocks the wallet; Local account #0 is shared by all projects. A Local node down or reset for over 30 s causes this | Owner/lead decision; no change in this ticket (it follows the spec) | CONFIRMED | Open (owner) |
| R228-04 | Low | jobs/confirm-deployment.handler.ts (`ZERO_ADDRESS`) | A successful receipt without `contractAddress` records an invented zero address in audit and notification | Throw instead, so the job retries | CONFIRMED | Open |
| R228-05 | Low | jobs/confirm-deployment.handler.ts (`pollChain`) | Every error is swallowed with no log, so a bug looks like a missing receipt | Log a warning with the attempt ID and error name | CONFIRMED | Open |
| R228-06 | Low | jobs/confirm-deployment.handler.ts (`enqueueNextPollInTx`) | The comment states pg-boss would drop a same-key job; the queue policy is `standard` and no test shows it | Label it ASSUMPTION or remove the claim | POSSIBLE | Open |
| R228-07 | Low | apps/api/src/platform/queue/queue-registry.ts | The confirm dead letter is not retried; a long database outage could leave an attempt Pending | Follow-up for the lead (platform path) | POSSIBLE | Open |
| R228-08 | Medium | jobs/confirm-deployment.handler.int.spec.ts (pg-boss test) | `handled = true` is set before `await handler.handle(job)`, so the job count can run before the follow-up is committed; the test can flake | Set the flag after the await, or use `expect.poll` on the count | CONFIRMED | Open |
| R228-09 | Low | jobs/confirm-deployment.handler.ts (`handleMissingOrRpcError`) | An attempt already `confirming` can still go Unknown after one RPC failure past the timeout; the approved plan said a seen receipt never becomes Unknown | Skip the timeout when the stage is `confirming` | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| Reverted deployment → Failed with reason | Met (unit) | Not verified on the branch (R228-01) | Passes with fixed test data |
| Confirmation count respected per network | Met (unit) | Not verified on the branch (R228-01) | Passes with fixed test data |
| One notification only | Not verified | Not verified on the branch (R228-01) | Delivered-twice test passes with fixed test data |
| Status changes without refresh | - | Not verified | Screen polling exists; needs the manual run |
| A reverting constructor shows Failed (from the screen) | - | Not verified | Preflight `estimateGas` returns `ESTIMATE_FAILED`, so no attempt is created. On a Hardhat node a reverting creation is found by hash with a `reverted` receipt |

Not counted as requirements (proposals or open questions): LATER-M2-001 timings.

## 7. Security observations
The handler starts with `permissions.forJob` (dead letter too), does not import the signer, is registered only in the worker, and makes no network call inside a transaction. State changes are compare-and-set, with audit, notification and enqueue in the same transaction.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `pnpm typecheck` | PASS | PASS (cached) |
| `pnpm test` | PASS | PASS (api 781) |
| `pnpm lint` | FAIL (unrelated local file) | ESLint and Prettier on the M2 paths: PASS |
| M2 + worker wiring integration | FAIL (no Docker) | FAIL (R228-01) |
| confirm + submit Hardhat tests | NOT RUN | PASS (2 of 2, temporary node) |

- Quality: the integration tests had never run when handed off. The unit spec was run, not reviewed line by line.
- Missing tests: none beyond the above.

## 9. Unverified items
- The ticket's manual "How to test" steps: a non-author run.
