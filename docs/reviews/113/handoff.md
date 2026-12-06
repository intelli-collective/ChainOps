# Review Handoff - #113 test(m4): add stand-ins for stage, governance, approval, gate and policy

## 1. Phase
- Ticket: #113 / T-M4-001 - test(m4): add stand-ins for stage, governance, approval, gate and policy
- Module: M4 Security & Governance (owner @kaveesha-neth)
- Developer: achinim2004
- Development tool: Claude Code (Opus 5.5)
- Date: 2026-12-05

## 2. Objective
Publish in-memory stand-ins for every M4 facade in the ticket so M1, M2 and M5 can build before the
real M4 services merge, with a contract suite per facade and TEMP-STAND-IN DI bindings.

## 3. Implemented
- Stand-ins in `test/support/stand-ins/m4/`: `StageServiceStandIn` (configurable Slither/Policy answer, idempotent per run), `GovernanceServiceStandIn` (finalization hook, delivered twice → one effect; batched reads), `ApprovalServiceStandIn` (first decision wins; M4_REASON_REQUIRED, M4_NO_APPROVAL_ENTRY, M4_ALREADY_DECIDED, M4_POLICY_BLOCKED, M4_NOT_RELEASE_BRANCH, M4_APPROVAL_NOT_ALLOWED), `DeploymentGateStandIn` (allowed / denied with any GateDenialReason per run and target; unknown run → PLATFORM_NOT_FOUND), `PolicyServiceStandIn` (default policy v1; save with version conflict and configurable reevaluation), `ScanReadServiceStandIn`.
- `ids.ts`: fixed UUIDv7-layout IDs for runs #128/#129, scans, policy versions/evaluations, approval records.
- `application/temp-stand-in.providers.ts`: fail-closed TEMP-STAND-IN bindings for the six tokens (pattern from #114), wired in `GovernanceModule` (providers + exports), with a unit test.
- Contract suites in `m4-governance/public/*.int.spec.ts` for C-009, C-010/011, C-012, C-013, C-014/015, C-016, run against the stand-ins.

## 4. Changed files
```
A	apps/api/src/modules/m4-governance/application/temp-stand-in.providers.spec.ts
A	apps/api/src/modules/m4-governance/application/temp-stand-in.providers.ts
M	apps/api/src/modules/m4-governance/governance.module.ts
A	apps/api/src/modules/m4-governance/public/approval-service.int.spec.ts
A	apps/api/src/modules/m4-governance/public/deployment-gate.int.spec.ts
A	apps/api/src/modules/m4-governance/public/governance-service.int.spec.ts
A	apps/api/src/modules/m4-governance/public/policy-service.int.spec.ts
A	apps/api/src/modules/m4-governance/public/scan-read.int.spec.ts
A	apps/api/src/modules/m4-governance/public/stage-service.int.spec.ts
D	apps/api/test/support/stand-ins/m4/.gitkeep
A	apps/api/test/support/stand-ins/m4/approval.stand-in.ts
A	apps/api/test/support/stand-ins/m4/deployment-gate.stand-in.ts
A	apps/api/test/support/stand-ins/m4/governance.stand-in.ts
A	apps/api/test/support/stand-ins/m4/ids.ts
A	apps/api/test/support/stand-ins/m4/index.ts
A	apps/api/test/support/stand-ins/m4/policy.stand-in.ts
A	apps/api/test/support/stand-ins/m4/scan-read.stand-in.ts
A	apps/api/test/support/stand-ins/m4/stage.stand-in.ts
```

## 5. Approved references
- packages/contracts/src/m4/*.ts - C-009 … C-016 types and tokens
- docs/predev/04-Contracts/Contract-Catalogue.md - C-009 … C-016
- docs/predev/01-Decisions/ADR/ADR-022-governance-run-approval.md - rules 4, 5.3, 8.2
- docs/predev/02-Platform/Testing-Conventions.md - TST-06, TST-07, TST-08, TST-10, TST-11
- apps/api/test/support/stand-ins/README.md; #114 (M5 TEMP-STAND-IN pattern)
- Not approved / open (ASSUMPTIONs in code): governance stand-in default (passed → pending_approval, else no entry); `getRunGovernance` omits unknown runs; approval permission simulated with `deny`; policy stand-in does not validate fields; run/scan/policy IDs local in `ids.ts` until shared fixtures add them.

## 6. Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| Contract suites pass against the stand-ins | Met | 6 suites, `vitest` on `src/modules/m4-governance/**`: 38/38 passed |
| Gate stand-in can return each denial reason | Met | `deployment-gate.int.spec.ts` `[C-013] stand-in can deny with %s` over `GATE_DENIAL_REASON_VALUES` |

## 7. Verification
| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm typecheck` | apps/api | PASS | |
| `pnpm exec eslint test/support/stand-ins/m4 src/modules/m4-governance` | new files | PASS | |
| `vitest run` (temp config, `src/modules/m4-governance/**/*.spec.ts`) | M4 | PASS | 38/38; no DB global setup |
| `pnpm test` | apps/api unit | 255/256 | the failure is `src/platform/context/correlation-id.spec.ts` (UUIDv4 instead of v7), unrelated; local Node 24.14 vs required 24.23 |
| `pnpm test:int` | integration | NOT RUN | Docker not installed |
- Coverage: UNAVAILABLE - not measured
- Not run, and why: `pnpm test:int` (no Docker); CI has no integration job yet (#118)
- Test limitations: suites ran without the PostgreSQL global setup (they use no database)

## 8. Known limitations and unfinished items
- Size: about 1,080 lines, mostly tests and stand-ins for six facades; kept as one PR because the ticket asks for all six.
- `GOVERNANCE_DASHBOARD` (C-034) is not in this ticket's scope and is not bound.
- Open questions for owners: are the governance stand-in defaults acceptable to M4 (@kaveesha-neth)?

## 9. Git
- Base branch: main
- Base commit SHA: 2241038
- Implementation branch: 113-add-m4-stand-ins
- Reviewed implementation commit SHA: 6fa7c7d
- Pushed to origin: yes
- Working tree at handoff: clean
- PR: UNAVAILABLE - opened after this handoff commit

## 10. Instructions for Claude's review
- Review range: `2241038...6fa7c7d`
- Focus first on: `deployment-gate.stand-in.ts` and `temp-stand-in.providers.ts` (fail-closed), approval error codes vs Error-Codes
- Security surfaces touched (A-K from the security invariants): deployment gate (stand-in only; real bindings fail closed)
- Documentation consistency check needed: no
- Commands to re-run: `pnpm typecheck`, the M4 suites
- Out of scope, don't review: other modules
