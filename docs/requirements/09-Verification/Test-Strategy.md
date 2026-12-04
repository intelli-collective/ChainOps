# Test strategy

PROPOSED layers: unit tests for pure authorization/eligibility/rule arithmetic/state predicates; integration for PostgreSQL jobs,membership,data handoffs and artifact integrity; controlled GitHub webhook fixtures; container execution cleanup/secret masking; Local Hardhat chain deployment/receipt/reset/reorg simulation; RPC failure fixtures; browser/component tests for forms/disabledstates/contextnavigation; end-to-end evidence traceability. Sepolia is a supported test target,not required for every fast test.

Use each requirement's test ID and feature acceptance criteria. Prioritize invariants and external side-effect boundaries over mirrored implementation tests. Verify worker restarts after transaction broadcast and watcher commit/checkpoint updates; tests must demonstrate business-effect uniqueness despite at-least-once work.

Documentation validation performed separately: source-page count/text review,complete Figma snapshot integrity,exact frame/feature ID resolution,local relative links,CSV joins,duplicate IDs and diagram syntax where available. No application repository was read,no application tests run,no production correctness inferred.


## Tests added in the December 2026 reconciliation

- Both environments refuse deployment without an Approved run; the signer refuses without a persisted approval of the required source (F7-007, F7-010).
- Self-approval works only with the project option on, and only the PM can toggle it (F7-011; 30 Nov 2026).
- A Developer can approve or reject only when on the run-approver list; only the PM edits the list (30 Nov 2026).
- "Require human approval" off: eligible runs auto-approved (system actor, audited), deployable to Local only; Sepolia refused until a human approves; toggle change by non-PM denied (C-44).
- Policy save Yes/No reevaluation affects only pending runs; approved runs unchanged (F7-018).
- Non-release-branch runs never enter the approval queue (F7-025).
- Incomplete or incomparable scans never mark findings Fixed (F7-031).
- Watcher handoff happens only when the environment's watcher setting is on (C-04).
- Archive refused while a deployment is Pending or Unknown; after archive no runs, alerts or deployments start; restore resumes watchers from checkpoints without duplicate events (BR-023).
- Organization: non-Owner delete/transfer denied; Owner can't leave before transfer; Admin can't remove the Owner; sole PM can't be removed (BR-024).
