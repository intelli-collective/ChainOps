# Claude Review - #208 Approve or reject a run (F-07, TM6)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/208/handoff.md
- Module / developer / tool: M4 (with authorized M5 C-039 extension) / Kaveesha Nethmal / Claude Code
- Review range: `3bf2bc0db8e005bd5f73004f3632895c7f4ad0d8` (merge-base with `origin/main`) ... `968e60bb60e642717f9b682ff012abe9bc853bf3` (branch `208-approve-or-reject-run`, draft PR https://github.com/intelli-collective/ChainOps/pull/467). `origin/main` is now `f48eaac` (PR is BEHIND, mergeable); its new files (M1 sandbox, config, ADR-015) do not overlap this diff.
- Revision check: mismatches, see R208-02. Code after `7db4e54` is docs only (`handoff.md`).
- Reviewer: Claude (claude-sonnet-5-5), 2026-12-15
- Skills applied: code-review, security-deployment-review (approval surface), documentation-consistency

## 2. Overall decision
**FAIL** - no open Critical or High implementation defect was found, but required acceptance is Not verified (live approval run, Figma frames, non-author test) and the C-039 contract change is still unconfirmed by its owners. This is the FAIL rule for unmet required acceptance. It is not a code rejection.
Blocking items: R208-01, R208-02; live acceptance in §6.

## 3. Critical findings
None.

## 4. High findings
### R208-02 Handoff does not match the code
- File: docs/reviews/208/handoff.md §4, §7, §10
- Evidence: §4 says "No migration, `packages/contracts` or M5 change". The diff changes `packages/contracts/src/m5/{idempotency,index,tokens}.ts`, `contracts.d.ts`, Contract-Catalogue, Shared-Tables T-12, ADR-007 and the M5 service, interceptor, repository and facade (§5 describes them). §7 names "final head `7db4e54`"; the reported head is `968e60b` (docs-only delta). There is no base SHA and no changed-file list.
- Impact: the handoff gives two contradictory scopes. A reader of §4 would miss the R4 changes that need the lead.
- Fix: correct §4, state the base and head SHAs and the file list. Docs-only edit.
- Status: CONFIRMED - Open

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R208-01 | Medium | contracts, `contracts.d.ts` §7a, Contract-Catalogue C-039, Shared-Tables T-12, ADR-007 r12 | R4 changes (new contract C-039, token, T-12 access, ADR rule) rest on authorization that the M4 owner reports as verbal (issue #208 comment 7725067372, which itself says it is not written confirmation). Fazreen (M5) and Trishan (lead) have not confirmed. The signature is the ticket's own ASSUMPTION. Implementation does stay within the recorded scope: no new table, migration or error code, no private M4 access to T-12, other interceptor routes unchanged. | @Fazreen11 and @Trishan0 confirm or correct the C-039 declarations on the PR (CODEOWNERS enforces lead paths). | CONFIRMED | Open (human) |
| R208-03 | Low | apps/api/src/modules/m4-governance/application/decide-approval.service.ts:310 | The boolean from `completeInTx` is ignored. If a response ever exceeded 64 KiB the claim is released but the decision commits, so a retry returns `M4_ALREADY_DECIDED`, not a replay. Unreachable today (the record is about 300 bytes). | Assert or handle `false`, or add a comment. | CONFIRMED | Open |
| R208-04 | Low | handoff §7 | Integration tests were not run locally (Docker down). CI is the only integration evidence. | None; recorded as a limitation. | CONFIRMED | Accepted limitation |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| C-039 public interface, M5 ownership of T-12 | Met | Met (code); owner confirmation outstanding (R208-01) | Facade `m5-platform/public/idempotency.facade.ts` delegates to the M5 service; M4 uses only `m5.IDEMPOTENCY_STORE`; no M4 import of T-12 |
| C-012 HTTP and direct facade share one key store | Met | Met | The controller passes the header key as `requestKey` to `decideRun`; the claim, fingerprint and payload are the same for both paths |
| Same-key replay, changed-payload refusal | Met | Met | `claimInTx` returns `replay` or `reused`; the fingerprint covers operation, org, project, resource and the normalised payload; the key is scoped per actor |
| Concurrent execution | Met | Met | The key is claimed under the T-26 lock; a second same-key tx waits on the unique key, then replays or, after a rollback, claims again; different-key races serialize on T-26 |
| Atomicity: idempotency, T-26, T-27, audit, notification | Met | Met | One `withTransaction`; `completeInTx` is the last write (service:310) |
| Rollback on refusal or failure, no orphan claim | Met | Met | Refusals are thrown as `DecisionRefused` and roll back; the refusal audit is written standalone afterwards |
| Current authorization and tenant isolation on replay | Met | Met | Visibility, project lifecycle and `run.approve` are re-checked before returning a stored response; the key is per user and the fingerprint includes org and project |
| Lock order and deadlocks | Met | Met (reasoned, not exercised under load) | Order: project lifecycle, then T-26, then the idempotency row. A same-key tx for another run only waits; there is no wait cycle |
| Self-approval, immutable evidence | Met | Met | `isSelfApproval` is cross-checked against the permission result; T-27 is append-only with a row version check; self-approval is audited |
| `@IdempotencyDelegated()` and existing interceptor routes | Met | Met | Skips only a handler with the metadata (`idempotency.interceptor.ts:70`); the controller validates a single UUID header itself |
| Contract and normative docs consistent | Met | Met except handoff (R208-02) | contracts.d.ts, the TS contract, Catalogue, T-12 and ADR-007 agree |
| Figma frames 6290:41579, 41659, 41693, 6801:23125 | Not verified | **Not verified** | No running browser check; not waived |
| Running-app approval and audit by a non-author | Not verified | **Not verified** | Needs #219, #224, #184 and a tester; not waived |
| E2E of the approval flow | Not verified | **Not verified** | CI E2E is a smoke run only |
Not counted as requirements: Figma quorum counts and deployment-approval wording (omitted by the developer), inbox notification link (ASSUMPTION), D1 (C-011 closure ownership, lead disposition).

## 7. Security observations
Approval surface checked: permission re-check on replay, self-approval, tenant and project scope, archived project, immutable evidence, refusal audit, no secrets. No signer, sandbox or webhook change. Findings: none beyond R208-01 (process). The reused-key response does not disclose another actor's data because the key is per actor. No `Co-Authored-By` trailers in the range.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `gh pr checks 467` (14 checks, run 49501237510 and e2e) | PASS | Read only: all 14 PASS on the current head, including `test-integration`, `test-unit`, `lint`, `typecheck`, `openapi-drift`, `contract-names`, `commit-hygiene` |
| Local lint, typecheck, unit | PASS | not re-run |
| Local integration | not run (Docker down) | not re-run; no local integration verification is claimed |
- Quality: new C-039 store spec and governance integration cases cover direct, concurrent, different-key, reused-key, cross-actor, current-permission replay, no claim after refusal, rollback and retry, and mixed HTTP and facade replay on real PostgreSQL. No `.skip` or `.only` was found in the new store spec. CI history (two red runs from test defects) was corrected without weakening assertions, per the handoff; I did not audit those fixes line by line.
- Missing: no test for the over-cap `completeInTx` path at the M4 level (R208-03); no explicit M5 test that a delegated route and an interceptor route coexist beyond the existing suites.

## 9. Unverified items
- Live acceptance: #184, #219, #224, non-author test with two eligible reviewers, Figma verification, TM6 gate. Preserved, not waived.
- C-039 confirmation by M5 owner and lead; lead disposition of D1.
- Local integration run; deadlock behaviour under load (reasoned only).

## 10. Partial integration readiness
The backend, contract and screen are ready for owner review and for integration into the draft PR once R208-01 and R208-02 are cleared; it can be integrated as partial delivery (`Refs #208`). It is not ready to close #208 or sign off TM6.

## Review round 2 (targeted follow-up)
- Reviewed revision: `655c5ab77fdb32750ce433500108754d1f25ba3c` (PR head). Base unchanged `3bf2bc0`; code head still `968e60b`. Fix commits `0e229e2`, `655c5ab`. PR is draft and BEHIND `main` (mergeable).
- Code unchanged: `git diff --stat 968e60b 655c5ab` shows only `docs/reviews/208/handoff.md` and `review.md`. No production, test or contract file changed since the round 1 revision.
- CI on `655c5ab`: 14 of 14 checks PASS (read via `gh pr checks 467`; includes `test-integration`, `test-unit`, `lint`, `typecheck`, `openapi-drift`, `contract-names`, `e2e`). Nothing was re-run locally; there is still no local integration verification.

| ID | Outcome | Evidence |
|---|---|---|
| R208-02 | **Fixed and verified** | Handoff §4 now states the M5 and `packages/contracts` changes; §7 separates code head `7db4e54` from branch heads; §10 gives base `3bf2bc0`, reviewed head `968e60b` and a changed-file list whose count (43) matches `git diff --name-status 3bf2bc0...968e60b`. A fix-round section records that only the handoff changed. Test evidence and open acceptance are preserved. |
| R208-01 | Open (human) | No M5 owner or lead confirmation of C-039 has been recorded on the PR or issue. |
| R208-03 | Open (Low) | Code unchanged; the `completeInTx` result is still ignored at `decide-approval.service.ts:310`. |
| R208-04 | Accepted limitation | Local integration not run; CI is the only integration evidence. |

New findings: none.

**Decision: FAIL (unchanged).** No open Critical or High finding remains, but required acceptance is still Not verified, and R208-01 awaits the owners. Round 1 blocked on live acceptance, so this does not become a PASS.

**Partial integration readiness: yes, conditional.** The backend, C-039 contract and review screen are correct as reviewed and CI is green. They can be integrated as partial delivery under `Refs #208` once the M5 owner and lead confirm C-039 (R208-01) and the PR is updated from `main`. This is not final feature acceptance.

**Final acceptance still needs** (not waived): #184, #219 and #224; a non-author run of the F-07 test steps with two eligible reviewers; Figma frames 6290:41579, 41659, 41693 and 6801:23125 checked in a running browser; the approval E2E scenario; lead disposition of D1 (C-011 closure ownership); the TM6 gate; and PR approval by the module owner, M5 owner and lead per CODEOWNERS. The PR stays draft.
