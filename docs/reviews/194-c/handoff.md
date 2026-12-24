# #194 handoff: browser flow from sign-up to alert (PR #546)

## Change
- `infra/compose/compose.e2e.yaml` and `infra/compose/e2e/`: test-only fake GitHub on the three
  GitHub host names inside the Compose network, with throwaway keys written to `.e2e/`.
- `.github/workflows/e2e.yml`: builds the runner image, gives it a digest through a registry that
  lives for the job (pinned `registry:2`), and starts the overlay.
- `apps/web/e2e/flow.e2e.ts` and `support/stack.ts`: the flow test.
- `docs/testing/demo-script.md`: demo script and push replay notes.
- No application code changes.

## Covered
#194 (same delivery twice → one run), #195 (policy v1, Queued first run), #280 (flow, under 10
minutes).

## Not covered
- Real GitHub (App setup, real redirects and webhooks), Sepolia, and a second member approving.
- A non-author running the demo script, and the `v0.1.0` tag (#292).

## Found
The first run created with a project has `commitSha: null`
(`m1-pipeline/application/project-setup.service.ts`). Checkout succeeds, then
`m4-governance/application/slither-stage.service.ts` rejects the evidence, so the run ends in
`execution_error`. The test cancels that run while it is queued. Needs an M1 fix ticket.

## Checks
CI `e2e` passed twice in a row with no retries (jobs of 6m28s and 8m1s; the flow itself took 2.3
and 3.3 minutes). `test-unit` failed once in `run-sandbox.service.spec.ts` (C-008, untouched
here) and passed on rerun and on the two runs before it. Locally, the last full run stopped at
`npm ci` with a network timeout; CI is the evidence. The demo script has not been run as written.

## Security notes
The fake and the overlay are not part of any hosted or dev stack. `.e2e/` is git-ignored. The
verification link is read from the worker log, which the console transport writes on local only.
