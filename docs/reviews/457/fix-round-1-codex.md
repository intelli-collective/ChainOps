# Review handoff - #457 reevaluation denial reasons

- Base: `ff53a99fdbfdc7b59edc6cbe3fdf4e1355cb28d0` (`origin/main`); branch `457-gate-acceptance`.
- Reviewed implementation commit: `737496d486421b9501d5b14f3c9454abf7b200d1`; review the diff from the base.
- Previous independent review: `docs/reviews/457/review.md`; preserve the earlier handoff and review.
- Scope: R457-02, using C-011's existing `closedByReevaluation` flag to distinguish a closed run from one awaiting approval. No schema, signature, enum or approval-lifecycle changes.
- Decision context: the user supplied the M4 owner's proposed semantics and instructed implementation without waiting for Trishan. His specific confirmation is not evidenced; do not claim it was obtained.

## Acceptance and evidence

- Reevaluation-closed pending entry: `POLICY_BLOCKED`, without `APPROVAL_PENDING`, for Local and Sepolia: covered by `[AC-457-01]` in `deployment-gate.int.spec.ts`.
- Pending and rejected reasons: covered by `gate-decision.spec.ts` and the existing gate contract tests.
- No signing of denied runs: existing signer test covers real-gate human rejection; submit-handler denial uses a stand-in. Reevaluation-specific signer and broadcast behavior remain unverified.
- Live wizard, pre-sign flow and non-author acceptance on main: NOT RUN. A non-author must record the revision, date and results.
- No further approval or reopening after reevaluation: underlying C-011 lifecycle remains owned by #184; not verified in this change.
- Documentation alignment, remaining independent-review findings and final decision record: pending owner/reviewer disposition.

## Verification

Tested the code committed as `737496d486421b9501d5b14f3c9454abf7b200d1` before committing. Test coverage numbers were not collected.

| Command | Scope | Result | Notes |
|---|---|---|---|
| `pnpm --filter @chainops/api typecheck` | API | PASS | exit 0 |
| `pnpm exec eslint src/modules/m4-governance/domain/gate-decision.ts src/modules/m4-governance/domain/gate-decision.spec.ts src/modules/m4-governance/public/deployment-gate.int.spec.ts` | changed API files | PASS | exit 0 |
| `pnpm exec vitest run --project unit src/modules/m4-governance/domain/gate-decision.spec.ts` | M4 gate | PASS | 13 tests; earlier test-first run failed as expected |
| `pnpm exec vitest run --project integration --maxWorkers=1 src/modules/m4-governance/public/deployment-gate.int.spec.ts src/modules/m1-pipeline/signer-internal/signer.gate.int.spec.ts src/modules/m2-deployment/jobs/submit-deployment.handler.int.spec.ts` | real gate, signer, submit handler | PASS | 43 tests; handler uses a gate stand-in |

Commands using `pnpm exec` were run in `apps/api`. Full suites, end-to-end tests and live acceptance were not run. No PR was opened; independent review is pending.
