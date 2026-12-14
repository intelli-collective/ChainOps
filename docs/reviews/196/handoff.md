# Review handoff - #196 F-01a, part A: stage logs

## Phase
- Ticket: F-01a (#196), part A of two. Module: M1 (TM4). Developer: Trishan. Tool: Claude Code. Date: 2026-12-14.
- Base: `cda177f9`. Reviewed implementation: `3168dd14`. Branch: `196-checkout-stage-masked-logs`.

## Implemented
- Streaming secret masker (`platform/logging/stream-mask.ts`); `maskSecrets` is unchanged.
- `StageLog` (ANSI removed, masked, 4 KB lines, stage and run size caps) and `RunLogStore`
  (`logs/<projectId>/<runId>/<stage>.log`).
- The executor writes one log per stage that runs. Stages are still stubs.
- `GET /projects/{projectId}/runs/{runNumber}/log?stage=` (`project.view`) and the log on the run page.
- No migration, contract, table or enum change.

## Verification
- API unit: 592 passed. M1 integration: 200 passed, 4 skipped, 1 suite failed:
  `run-docker.client.int.spec.ts` timed out in its setup hook (file not changed here).
- Web: second test half 79 passed. First half 71 of 72; `#91 drift check` fails because the checkout
  path has spaces. `pnpm typecheck` passed; eslint passed on `apps/api` and `apps/web`.
- Rerun alone: `run-docker.client.int.spec.ts` passed (3 tests), so the timeout came from load.
- Local stack on this branch: worker boots healthy and can write the storage volume.
- Not run: `pnpm test:e2e`, full `pnpm test:int`.
- Author run on 2026-12-14 (local stack, push to `chainvault-demo`): reported as passed. Not a
  non-author run, so DoD A19 is still open.

## Assumptions and limits
- ASSUMPTION: a truncated log, or a log that cannot be stored, does not change the run's result.
- A log appears when its stage finishes, not while it runs.
- LOG-10 names `maskSecrets()`; run logs follow ADR-015 rule 9.2 instead (streaming, 4 characters,
  base64 and URL forms, `***`), as approved in the F-01a plan.
- Nothing adds secrets to the masker yet: build variables do not exist and checkout is part B.
  "A secret echoed by a fixture is masked" is proved only by the writer tests.

## Review focus
`stream-mask.ts`, `run-log-store.fs.ts` (key pattern, symlinks), the order of file write and stage row
in `execute-run.handler.ts`, and the permission check in `runs-query.service.ts`.
