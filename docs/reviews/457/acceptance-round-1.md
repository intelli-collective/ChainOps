# Live acceptance - round 1 - #457

- Tester: Achintha (via Claude Code), not the author of `457-gate-acceptance`.
- Date: 2026-12-29.
- Commit tested: `a0922969` (`457-gate-acceptance`; fix commit `737496d4`, base `ff53a99f` = `origin/main`).
- Worktree: `../ChainOps-457-review` (detached at `a0922969`).

## Automated tests re-run

| Command | Result | Notes |
|---|---|---|
| `vitest run --project unit src/modules/m4-governance/domain/gate-decision.spec.ts` | PASS (13/13) | |
| `vitest run --project integration --maxWorkers=1` on `deployment-gate.int.spec.ts`, `signer.gate.int.spec.ts`, `submit-deployment.handler.int.spec.ts` | PASS (all) | `signer.gate.int.spec.ts` uses the real gate, not a stand-in. `[AC-457-01]` in `deployment-gate.int.spec.ts` covers reevaluation-closed -> `POLICY_BLOCKED` only, for both `local_hardhat` and `sepolia`. |
| `vitest run --project integration --maxWorkers=1` on `governance-service.int.spec.ts`, `project-policy.int.spec.ts` | 3 failed (`[C-012] serializes two eligible reviewers...`, `[F-07] serves guarded review and decision HTTP endpoints...`, `[#253] small pool permission timeout rolls back...`) | **Not caused by this branch.** Neither file is touched by the `457-gate-acceptance` diff (`git diff origin/main...origin/457-gate-acceptance --stat` only shows `gate-decision.ts`, `gate-decision.spec.ts`, `deployment-gate.int.spec.ts`, and this docs folder). Reproduced the identical 3 failures, same errors (`timeout exceeded when trying to connect` / pool-exhaustion), against `origin/main` directly in a separate worktree. Pre-existing environment issue, not a regression from this change. |

## Live Local flow (wizard, pre-sign, signer)

**Not verified today.** Started the full stack from this worktree (api :3100, worker :3102, web :3103, against the shared dev Postgres/Hardhat containers) and attempted the manual click-through (this session has no browser automation tool, so a human did the clicking while Claude Code gave instructions and checked the DB).

The attempt did not amount to a genuine test of this fix:
- The project's connected GitHub repo received a push today, intended to trigger a fresh pipeline run to test against.
- A direct check of the dev database (`governance.run_governance`, `pipeline.pipeline_runs`, `pipeline.webhook_deliveries`) shows no rows from today (2026-12-29); the most recent rows in all three tables are from 2026-12-27.
- Root cause: the local dev stack only had `postgres`, `hardhat-node` and `run-docker-proxy` running — the tunnel that lets GitHub's webhook reach the local API (`--profile tunnel`) was not started, so the push's webhook never arrived and no new pipeline run was created.
- Everything observed in the UI during the attempt (a run shown as "awaiting approval", then approved) was therefore pre-existing data from Dec 27/28, not a new run reflecting today's policy change — it does not exercise the `closedByReevaluation` fix.

This step still needs a human with a browser, per the original checklist, with the tunnel running so a real webhook-triggered run exists to test against:
1. Start the dev stack with the tunnel profile so GitHub webhooks reach the local API.
2. Settings/Security -> Release Policies: confirm "Require human approval" is on.
3. Push a commit (or otherwise trigger a webhook) so a fresh Local Hardhat run lands in Approvals as pending.
4. On the Release Policies page, turn on "Block <severity> findings" for a severity the pending run's scan actually has, then "Save and re-check".
5. Confirm the run leaves the pending list / shows blocked, the Approve action is refused, and no deploy reaches the signer (no transaction signed or broadcast).

## Disposition

Backend + signer path: verified (tests above), consistent with `docs/reviews/457/fix-round-1-codex.md`'s own evidence table. UI click-through: **not verified** — today's attempt could not create a fresh pipeline run because the webhook tunnel was not running, so nothing that was clicked through actually exercised this fix. A non-author must redo the steps above (with the tunnel running) before #457's live-acceptance item can be marked done.
