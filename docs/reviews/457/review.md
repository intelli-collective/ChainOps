# Claude Review - #457 Real deployment gate (C-013)

## 1. Phase and reviewed revision
- Handoff: docs/reviews/457/handoff.md
- Module / developer / tool: M4 / Kaveesha Nethmal / Claude Code (Sonnet 5.5)
- Review range: base `4009556f459b7961ba733f5bab5df71d51dd456b` ... code revision `bc0ba6f0ffa659c3733d6df28d67a1a80110eff3` (branch 457-real-deployment-gate, PR https://github.com/intelli-collective/ChainOps/pull/482, draft)
- Reviewed head: `da1c49c1de7639cc00164097c72e7e1ea09692da` (= remote branch head, verified with `git ls-remote`). `bc0ba6f..da1c49c` is the handoff doc only.
- Merge base with current `origin/main` (`3650f4d`): `4009556`, as stated. PR state is BEHIND; `main` has no M4 or `packages/contracts` change since the base (`git diff --stat` on those paths), so no semantic conflict found. Not rebased.
- Revision check: handoff matches the code. Changed-file list matches `git diff --name-status` (8 code files + handoff). No AI trailers (`grep` count 0). Commits are Conventional.
- Reviewer: Claude (Sonnet 5.5), 2026-12-15
- Skills applied: code-review, documentation-consistency (C-013 vs ADR-022 r8), security-deployment-review (read path only)

## 2. Overall decision
**PASS WITH WARNINGS** - for the PR as a partial delivery (`Refs #457`): no Critical or High implementation defect found. Full closure of #457 is not supported yet: the live acceptance is Not verified and three owner decisions are open (D1 x2, D4). If the lead does not accept D4 (partial delivery), the skill rule turns the unmet live-acceptance criterion into a FAIL for closing the ticket.
Blocking items: none for merging as partial delivery once D4 is decided; R457-01..03 block calling #457 done.

## 3. Critical findings
None.

## 4. High findings
None.

## 5. Medium and Low findings
| ID | Severity | File | Issue | Recommended fix | CONFIRMED/POSSIBLE | Status |
|---|---|---|---|---|---|---|
| R457-01 | Medium (OWNER DECISION D1) | `application/deployment-gate.service.ts:60`, `docs/predev/04-Contracts/Contract-Catalogue.md` C-013 | The catalogue says both `allowed: false` and top-level `M4_RUN_NOT_APPROVED`. The code returns `ok({allowed:false, denialReasons})`. This matches `gate.ts`, the stand-in and M2's consumer (`request-deployment.service.ts:200` reads `allowed`). Not authorized by passing tests: M2 consumer tests only prove M2 handles the structured form. | M4 + M2 + M1 owners decide. If structured stays, record it in the catalogue and drop `M4_RUN_NOT_APPROVED` from C-013. If the error code wins, `GateAnswer` and M2 change (R4). | CONFIRMED (conflict in sources) | Open - owner |
| R457-02 | Medium (OWNER DECISION D1 closure) | `domain/gate-decision.ts:30-31`, `application/governance-view.ts` | A pending run closed by reevaluation (`closedByReevaluation: true`, policy `blocked`, status still `pending_approval`) is answered `POLICY_BLOCKED` + `APPROVAL_PENDING`. Never allowed, so safe. The reason text depends on the unapproved D1 representation (PROPOSED default from #184). `closedByReevaluation` is not in `GateAnswer`, so M2 cannot tell "waiting" from "closed". | Owner confirms the representation; if closure needs its own reason it is an additive contract change needing M1 (catalogue C-013 versioning). | CONFIRMED | Open - owner |
| R457-03 | Medium (acceptance / process, D4) | handoff §6, §8 | Live acceptance (#209 wizard preflight, F-10a pre-sign check) is Not verified; it needs PR #456 on top. D4: no recorded lead disposition that this gate extraction counts as the enabler-ticket exception, so `Refs #457` partial delivery is unapproved. | Lead records D4 on #457. Do not use `Closes #457`. Run the non-author test steps after #456 and this PR are both on `main`. | CONFIRMED | Open - owner |
| R457-04 | Low | `deployment-gate.service.ts:41-47` | The gate reads `getRunSummaries` (for branch and project scope) and C-011 reads it again; the two reads are separate snapshots. C-011 deliberately orders reads to avoid a half-finalized view; the gate's own read is only used for `branch` and project scope. Branch and project of a run are not expected to change, so no failing sequence found. | Optional: have C-011 expose branch, or note the immutability assumption in a comment (R6). | POSSIBLE | Open - owner (Kaveesha) |
| R457-05 | Low | handoff §7 | Evidence is stale in two places: local integration run was on pre-rebase `4235210`; CI evidence cited is for `bc0ba6f`. I verified CI run 49542248211 is on `da1c49c` (all 14 checks pass, including e2e and test-integration). Docs-only delta, so no effect on the code claim. | Update the handoff CI line to `da1c49c` if re-pushed. | CONFIRMED | Open - Kaveesha |
| R457-06 | Low | `deployment-gate.service.ts` (consumers) | Only M2's request-deployment service calls the gate today. The M2 pre-sign re-check (submit handler) and M1 signer check 3.2-3 do not call it yet (grep: no other `checkRunForTarget` caller). The gate is correct for them, but the second C-013 call per attempt is not exercised. | Track on the M2 submit-handler ticket; add a pre-sign test there. | CONFIRMED | Open - Dulmina / Trishan |

## 6. Requirements compliance
| AC / FR / BR | Handoff status | Review result | Evidence |
|---|---|---|---|
| Local: Approved Human or System; Sepolia: Approved + Human (ADR-022 r2.5) | Met | Met | `gate-decision.ts`; invariant against C-011 `localEligible`/`sepoliaEligible` at `service.ts:52-55`; AC-457-01 tests |
| Rejected blocks every target; non-main -> `NOT_RELEASE_BRANCH`; all reasons together in declared order (r8.2) | Met | Met | `gateDenialReasons` filters a fixed `order`; tests at int spec 271-323 |
| Human / System attribution | Met | Met | `approvedAt` / `approverUserId` only when approved, from C-011 `decidedAt`/`decidedByUserId` (System approval gives null approver); human-after-system and human-rejection cases tested |
| Persisted rows only, no cache, read-only | Met | Met | No state, writes, audit or network in the service; freshness test "reads fresh rows on every call and writes nothing" |
| Missing, stale or contradictory evidence never allows | Met | Met | Reuses C-011 `governanceView` validation (throws `UnavailableError`); extra invariant; non-PlatformError is wrapped as `UnavailableError`; historical approval kept after policy change (bound version) |
| Tenant isolation, system contexts, archived project | Met | Met | `ctx.projectId` required, run must belong to it, deleted/foreign project gives `PLATFORM_NOT_FOUND`; scope test covers user and system callers |
| Production DI, API and worker | Met | Met | `governance.module.ts` binds and exports `DEPLOYMENT_GATE`; stand-in entry removed; `worker-wiring.int.spec.ts` assertion |
| Real and stand-in contract coverage | Met | Met (by CI) | `gateContract("stand-in")` and `("real")`; CI test-integration passes |
| C-012 / C-039 compatibility | not claimed explicitly | Met by reading | Gate only consumes C-011 and C-007; no change to C-011 behaviour, contracts, tables, enums, error codes or audit names (diff list) |
| Live acceptance #209 / F-10a | Not verified | Not verified | See R457-03 |
Not counted as requirements: D1 error semantics, D1 closure by reevaluation, D4 delivery classification, `M4_RUN_NOT_APPROVED` as a top-level code.

## 7. Security observations
- Approvals/governance read path only; signer and sandbox untouched. Fail-closed: every error path raises `PlatformError`/`UnavailableError` or returns `allowed:false`; no path returns `allowed:true` unless the reason list is empty AND it equals C-011's eligibility flag.
- Not-found uses one generic code for foreign project, wrong org and hidden run (no existence oracle).
- A non-main run with an approval entry becomes `UnavailableError` (inherited from C-011), not a plain denial. Safe, but M2 shows "unavailable" instead of `NOT_RELEASE_BRANCH` for that rare case (documented in the handoff).
- The gate does not check the caller's permission; C-013 states callers are already authorized (`deployment.request` / `system.deployment.submit`). Consistent with the catalogue.
- Archived projects are not denied by the gate (governance only, r8.4); M2 owns `PROJECT_ARCHIVED`.

## 8. Testing assessment
| Command | Handoff result | Re-run by reviewer |
|---|---|---|
| `gate-decision.spec.ts` (12) | PASS local, pre-rebase | not re-run |
| `deployment-gate.int.spec.ts` (25) | PASS local pre-rebase; CI PASS | not re-run (Docker unavailable locally per handoff; instructed not to restart Docker) |
| CI on `da1c49c` (14 checks incl. e2e, test-integration, test-unit, typecheck, lint) | PASS | PASS, read with `gh pr checks 482` |
- Quality: scenario-based, one table for both providers, negative cases present (rejection, pending, contradictory rows, scope, infra failure). I read the test names and the implementation, not every assertion.
- Missing tests: none blocking. Suggested: a gate test through the real #208 decision command (tests insert rows directly, as handoff admits); pre-sign re-check on the M2 side (R457-06).

## 9. Unverified items
- Local test results on the rebased tree: UNVERIFIED (local environment/Docker failure; local full-suite validation is incomplete, preserved as reported). Evidence relied on is CI only.
- Live acceptance in the running app: needs PR #456.
- Integration readiness: **partial** - safe to merge as a partial delivery after D4 and an Update-branch (PR is BEHIND; CI must re-run after it). **Final** - blocked on D1 (x2), D4 and the live acceptance.
- Can Dulmina (M2) consume C-013 after integration? **Yes, for the structured `GateAnswer` path**: the type is unchanged and M2 already reads `allowed`/`denialReasons`. She must treat `UnavailableError` and `PLATFORM_NOT_FOUND` as "do not deploy", pass `ctx.projectId`, and not code against `M4_RUN_NOT_APPROVED` until D1 is decided. A D1 change to the error code would break M2's consumer.

## Human decisions remaining
1. D1: structured `allowed:false` vs `M4_RUN_NOT_APPROVED` (M4, M2, M1 owners).
2. D1: reevaluation-closed pending run representation and reason (M4 owner / lead).
3. D4: lead disposition for delivery classification (`Refs` vs `Closes`).
