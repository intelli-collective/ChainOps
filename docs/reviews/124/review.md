# Claude Review - #124 Record SP-10 pg-boss per-wallet serialization result

## 1. Phase and reviewed revision
- Handoff: docs/reviews/124/handoff.md
- Module / developer / tool: M2 / Member 2 (local git author Dulmina03) / Antigravity (Gemini 4 Hydrogen)
- Review range: 6fe4aaae64ca6d4e8b222d5d84560feb51efbe68...94b3e4369db0dd7ef21fe7319ab64b679cc454d5 (branch 124-record-sp10-pgboss-serialization, PR #345 draft)
- Revision check: handoff matches the code. The merge-base equals the stated base. The only changed file is `SP-10.md`. After the reviewed SHA, only `docs/reviews/124/handoff.md` was added (fcb6358). The handoff says "PR not opened yet", but draft PR #345 now exists. That is not a code mismatch.
- Reviewer: Claude (claude-opus-5-5), 2026-12-06
- Skills applied: code-review + documentation-consistency

## 2. Overall decision
**PASS WITH WARNINGS** - The measured results meet all three SP-10 pass criteria, and the pg-boss claims match the installed 12.40.1 source. The unblock rule for T-M2-006 differs from the Rule-0 queue definition (key lowercasing) and from BR-019 (clearing blocked jobs by `retry`).
Blocking items: none

## 3. Critical findings
None

## 4. High findings
None

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R124-01 | Medium | docs/predev/07-Development-Plan/Spike-Results/SP-10.md:46 | The unblock rule tells T-M2-006 to use `singletonKey: ${chainId}:${walletAddress}`. The Rule-0 file `Jobs-and-Events.md:43` fixes it as `<chainId>:<walletAddress lowercase>`. pg-boss compares `singleton_key` as plain text. If one enqueue uses a checksummed address and another uses lowercase, the same wallet gets two keys, the two jobs run in parallel, and nonces can collide (R-12). | State the key exactly as `${chainId}:${walletAddress.toLowerCase()}` and cite Jobs-and-Events. | CONFIRMED (text comparison in index `job_i8`, see `migrationStore.js:402`) | Open |
| R124-02 | Medium | docs/predev/07-Development-Plan/Spike-Results/SP-10.md:48 | Rule 3 says to clear "resolved/abandoned `failed` jobs with `deleteJob` (or `retry`)". This conflicts with three decided sources. Jobs-and-Events sets `retryLimit 0` "never blind-retry a possible broadcast" for `m2.submit-deployment`. BR-019 says an ambiguous broadcast blocks other attempts until reconciliation. Unexpected errors must go to Unknown/Failed and then to `m2.reconcile-deployment`. Retrying a failed submit can re-run signing or broadcast, and "abandoned" lets someone unblock the wallet before reconciliation. | Remove `retry`. Say the `failed` job is deleted only after M2 reconciliation has settled the attempt (Unknown → resolved, or Failed "Signing failed"). Note that the block is the intended BR-019 behaviour. | CONFIRMED (Jobs-and-Events.md:43, Business-Rules.md BR-019) | Open |
| R124-03 | Low | docs/predev/07-Development-Plan/Spike-Results/SP-10.md:46 | The template literal sits inside single backticks (`` `singletonKey: `${chainId}:${walletAddress}`` ``), so the Markdown renders broken code spans. | Use double-backtick delimiters or rephrase. | CONFIRMED | Open |
| R124-04 | Low | docs/predev/07-Development-Plan/Spike-Results/SP-10.md:23 | "`B1`–`B2` ran in parallel on 11155111:…" reads as if B1 and B2 overlapped. The table shows them sequential. The parallelism is between the A key and the B key. | Reword: "B1–B2 also ran sequentially on their key, in parallel with A1–A3." | CONFIRMED | Open |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result (Met / Not met / Not verified) | Evidence |
|---|---|---|---|
| SP-10 step 1: same key ordered, different keys parallel | Met | Met (on reported data) | SP-10.md:13-23 timings: A1 → A2 → A3 never overlap. A and B overlap (max total 2). |
| SP-10 step 2: `retryLimit 0` failure behaviour and block clearing | Met | Met (on reported data) | SP-10.md:27-36. The claim matches the pg-boss source: `job_i8` covers `active`,`retry`,`failed` (`migrationStore.js:402`), and `getBlockedKeys` returns only `failed` (`plans.js:4996-5004`). |
| SP-10 step 3: a business refusal that completes the job does not block | Met | Met (on reported data) | SP-10.md:40 |
| Record SP-10.md with result, measured values and T-M2-006 unblock rule. Spike code stays on the scratch branch | Met | Met, with warnings R124-01 and R124-02 | Only SP-10.md is in the range. No spike code is on the ticket branch. |
Not counted as requirements (proposals or open questions): none

## 7. Security observations
No application security surface is touched (docs only). The note does feed the R-12 control: per-wallet serialization ahead of the signer. R124-01 and R124-02 are recorded so that T-M2-006 does not carry a key-normalization gap or a blind-retry path into the submit handler.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer (PASS / FAIL / not re-run) |
|---|---|---|
| `node apps/api/sp10-spike.mjs` (scratch branch) | PASS | not re-run (the handoff marks the scratch branch out of scope) |
| `turbo run typecheck` (hook) | PASS | not re-run (no code change) |
| prettier on SP-10.md | PASS | PASS (`pnpm exec prettier --check`) |
- Coverage and the quality of the tests: not applicable (docs-only change). The spike data is internally consistent, and the mechanism claims were checked against the installed pg-boss source.
- Missing tests: the spike did not configure the `.dead` dead-letter queue that Jobs-and-Events requires for `m2.submit-deployment` (see section 9).

## 9. Unverified items
- Spike timings and states: they were not reproduced. To verify, re-run `node apps/api/sp10-spike.mjs` on `spike/124-sp10-pgboss`.
- Behaviour with a dead-letter queue: it is not known whether a `failed` job keeps blocking the key when `deadLetter: 'm2.submit-deployment.dead'` is configured. Reading the source suggests the original row stays `failed`, so the block remains, but the spike did not exercise this. To verify, add a dead-letter case to the spike, or cover it in the T-M2-006 integration tests.
- `Risk-List.md` R-12 still says "ASSUMPTION: `key_strict_fifo` behaviour". Removing it now that SP-10 has passed is up to the lead. It is not in this ticket's scope.

---

## Review round 2 - 2026-12-06
- Previous reviewed SHA: 94b3e4369db0dd7ef21fe7319ab64b679cc454d5; new reviewed SHA: 529db67ddc8104d36c8d238708022bf539f1fd0e; delta reviewed: `git range-diff 6fe4aaa..94b3e43 6fe4aaa..529db67` (same base, fixup autosquashed; `git diff 94b3e43 529db67` touches only SP-10.md, +3/-3)

| ID | Previous status | Outcome | Evidence |
|---|---|---|---|
| R124-01 | Open | Fixed and verified | SP-10.md rule 1 now reads ``${chainId}:${walletAddress.toLowerCase()}`` and cites Jobs-and-Events `<walletAddress lowercase>` |
| R124-02 | Open | Fixed and verified | Rule 3 no longer offers `retry`. `deleteJob` is allowed only after `m2.reconcile-deployment` settles the attempt. Matches Jobs-and-Events:43 and BR-019 |
| R124-03 | Open | Fixed and verified | Double-backtick code span; `prettier --check` PASS |
| R124-04 | Open | Fixed and verified | The results line now says B1–B2 ran sequentially, in parallel with A |

- New findings: none
- Still unverified (unchanged from section 9): spike timings were not re-run; the dead-letter (`.dead`) case is carried to T-M2-006 (#213); removing the R-12 ASSUMPTION is for the lead.
- Decision: **PASS WITH WARNINGS** - all findings are fixed. Only the unverified items in section 9 remain, owned by M2 (T-M2-006 #213) and the lead (R-12 wording).
