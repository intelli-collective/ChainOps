# M1 acceptance and verification

These criteria verify specified domain behavior. Exact response codes, timings beyond “in seconds,” retry budgets and UI transport are not manufactured. Unauthorized-operation cases require M5-backed server authorization.

## AC-M1.1.F01 — Install and manage the organization GitHub App

Final specification §§2, 5.1, pp. 2, 5.

- An Owner/Admin can connect organization repository access through the App installation flow.
- A grant is stored by installation ID; no password/PAT field is persisted.
- Adding repository access in GitHub makes it available on return.
- Connection/disconnection produces the required M5 audit event.

## AC-M1.1.F02 — Choose repository and handle lost access

Final specification §§5.1, 9.4, 12, pp. 5, 17, 22, 23.

- A repository rename preserves association through its GitHub ID.
- Creation does not expose a branch dropdown.
- An uninstalled App/revoked repository shows Disconnected and Reconnect, and subsequent pushes do not start runs.

## AC-M1.2.F01 — Version pipeline configuration

Final specification §§5.2, 3, 11, pp. 3, 5, 6, 21.

- Defaults match §5.2 exactly.
- Saving creates a new version.
- Changing settings during a run leaves that run on its recorded old version.
- Unauthorized callers cannot save; a change is audited.

## AC-M1.2.F02 — Manage and inject build-only variables

Final specification §§5.2, 5.6, 11, pp. 6, 7, 21.

- Build secrets reach the container and are masked in logs.
- Deployer keys are never supplied to pipeline runs.
- RPC credentials and signing keys are managed as environment information.

## AC-M1.3.F01 — Create the automatic first run

Final specification §§4, 5.3, 9.4, pp. 4, 6, 17.

- Creating a project starts a run against the resolved latest main commit.
- The record is Manual and identifies creator.
- Creation lands on dashboard and first run executes through the shared queue.

## AC-M1.3.F02 — Verify pushes and create exact-commit runs

Final specification §§5.1, 5.3, 5.7, pp. 5, 6, 8.

- Invalid signature creates no run.
- Replayed delivery ID creates no second run.
- Ignored branch creates no run.
- A valid triggered push records its exact head SHA and responds without completing the run.
- Multiple relevant pushes execute one run at a time per project.

## AC-M1.3.F03 — Start a manual run

Final specification §§3, 5.3, pp. 3, 6.

- PM/Developer can select a branch and commit and start a Manual run.
- Record names the starter and selected exact commit.
- Unauthorized caller cannot create a run; accepted start is audited.

## AC-M1.4.F01 — Execute the isolated six-stage pipeline

Final specification §§5.4, 8.1, 8.3, pp. 6, 7, 15, 16.

- Worker fetches exact SHA even if branch head changes.
- A new container is used for each run.
- A failed stage skips later stages except Cleanup.
- Timeout/cancel/pass/fail all remove execution container.
- Scanner failure records scan failure and Execution error.
- Compiler/tool versions, test counts and stage logs are saved.

## AC-M1.4.F02 — Observe run evidence and terminal outcomes

Final specification §§5.4, 10.1, 11, pp. 7, 18, 21.

- Completed run outcome cannot be rewritten.
- Run history cannot be edited/deleted.
- Live logs mask secrets.
- Historical details retain commit/config/tool/test/stage context.
- A run cannot remain Running permanently.

## AC-M1.4.F03 — Cancel and re-run without rewriting history

Final specification §§3, 5.4, pp. 3, 7.

- Queued/Running runs can be cancelled by PM/Developer.
- Cleanup executes on cancellation.
- Terminal runs cannot be cancelled.
- Re-run has new number, same commit and does not alter original history.
- Re-run uses the latest saved config and records the config version (Decision B).

## AC-M1.5.F01 — Persist immutable contract artifacts

Final specification §§5.5, 10.1, 11, pp. 7, 19, 21.

- Exactly identified artifact records retain run/contract relation, ABI/bytecode/compiler metadata/size/fingerprint.
- Artifact files are copied before Cleanup.
- Saved files/metadata are immutable.
- Test only artifacts cannot be deployed.
- No artifact approval/Release Candidate status is introduced.

## AC-M1.5.F02 — Browse project and run artifacts

Final specification §§5.5, 3, pp. 3, 7.

- A contract artifact can be reached from its run and project artifact views.
- Displayed fingerprint/kind/run references agree with saved artifact.
- Unauthorized project access is refused.

## AC-M1.6.F01 — Configure allowed deployment environments

Final specification §§2, 3, 5.6, 10.1, pp. 2, 3, 7, 19.

- Only Local Hardhat and Sepolia are configured as deployment targets.
- Local/Sepolia deploy rules and confirmation counts match baseline.
- RPC URL remains secret/encrypted.
- Environment create/change is audited.
- Local node refers to stack service rather than user laptop.

## AC-M1.6.F02 — Generate, replace and fund deployer wallets

Final specification §§2, 5.6, 10.3, 10.4, 12, pp. 2, 7, 19, 20, 22, 23.

- No import-key option or private-key display exists in intended behavior.
- Private key stored encrypted and never injected into build container.
- Zero balance allowed at setup.
- Balance <0.02 ETH shows warning; PM recipients receive specified low-balance notification.
- Replacement emits key-replaced audit.

## AC-M1.6.F03 — Provide restricted transaction signing

Final specification §§5.6, 6.3, 10.2, 12, pp. 7, 8, 9, 19, 22.

- Only M2 deployment worker can call signTransaction.
- Raw private key is never returned to M2 or run container.
- The signer uses selected environment private material.
- M2 performs specified rechecks before invocation.

## AC-M1.7.F01 — Schedule durable background jobs

Final specification §§2, 5.7, 10.2, 11, 12, pp. 2, 8, 19, 21, 22.

- Queue persists in PostgreSQL without Redis/BullMQ dependency.
- Node backend selects pg-boss; otherwise durable jobs table/worker loop.
- Worker crash permits leased work to be reclaimed.
- Repeated enqueue/retry cannot duplicate run or deployment.
- All specified job categories are supported.

## AC-M1.7.F02 — Recover orphan containers and bound run lifetime

Final specification §§5.4, 5.7, 12, pp. 7, 8, 22.

- Cleanup is attempted for pass, fail, cancel and timeout.
- Orphan cleanup runs through shared queue.
- A crashed worker does not leave a run Running permanently.
- Settled run outcome is not rewritten during cleanup recovery.

## Integrated verification scenarios

1. Start run #128 at recorded SHA a3f9c2e, then push another commit and save config v2: original run still checks out a3f9c2e and keeps its recorded configuration. Verify artifacts, scan and policy evidence retain that original context.
2. Deliver same authenticated push twice while worker is busy: one new run, one durable logical work item, no overlapping project execution.
3. Make Slither time out: scan failure and Execution error, never “0 findings / clean”; Cleanup still runs; deployment remains unavailable.
4. Copy and fingerprint Deployable Escrow artifact, then tamper stored file before signing: M2 rejects fingerprint mismatch. No key reaches M2 or build container.
5. Kill worker during a run: reclaim lease and remove orphan container without duplicate run/deployment; original run eventually leaves Running; final outcome does not get rewritten after settlement. Precise recovery implementation is an open architecture decision.
6. Configure Sepolia with zero balance: environment save is allowed; PM receives low-balance notification and UI warns below 0.02 ETH; M2 deployment remains blocked until maximum cost can be covered.

Tests should include unit rule checks, PostgreSQL concurrency/lease integration, Docker lifecycle integration and GitHub/RPC fault simulation. These test categories are PROPOSED; supported assertions above are SPEC-CONFIRMED or explicitly scenario-derived.


Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0019; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
