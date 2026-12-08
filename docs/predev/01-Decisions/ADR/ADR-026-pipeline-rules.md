# ADR-026 — Pipeline rules: run and stage status, outcomes, release branch, artifacts, build variables, run notifications, M1↔M4 stage call

## Status
Accepted (owner, 2026-12-03, Gate 1), with:
- Run limits (rule 5) accepted as **starting values; recheck after F-2** (VPS shape, OPEN).
- ASSUMPTIONS to verify in week-1 spikes: GitHub push payloads carry the pusher's e-mail (rule 12); Hardhat artifacts give the source path and contract name (rule 6); Slither reuses the Hardhat compile output without network (rule 13).

## Context
Terms used here:
- **Run**: one pipeline execution for one commit. **Stage**: one step of a run.
- **Status**: where the run is in its execution (is it waiting, running, done?). **Outcome**: the result, written once.
- **Compare-and-set**: an update that only succeeds if the row still has the expected old value (for example `outcome` still empty).
- **Artifact**: an immutable compiled-contract file produced by a run, with a SHA-256 fingerprint and a Kind.
- **Kind**: Deployable or Test only.
- **RunSandbox**: a narrow object M1 hands to M4 that can run only allow-listed tools inside one run's container.

Requirements and decisions:
- Stages Checkout → Build → Test → Slither → Policy → Cleanup; Cleanup always runs; fresh container per run; exact-commit checkout; keys never enter the container (master prompt §1.3 Pipeline; FR-M1-032…046).
- Outcomes Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error, set once (FR-M1-044/045, BR-003). Execution, outcome, policy and approval are independent (FR-M1-049). D-STATE-001 leaves the terminal execution value undefined.
- Artifacts are immutable with SHA-256 and Kind, no status (FR-M1-052…056, BR-004).
- Policy result Allowed / Review required / Blocked (D-STATE-009, FR-M4-018…020); Review-required runs enter approval (FR-M4-019).
- Owner decisions: [Gate1 OQ-13] limits; [Gate1 OQ-27] release branch `main`; [Gate1 OQ-28] run notifications and pusher matching; [Gate1 OQ-30] fingerprint, Kind, retention; [Gate1 OQ-31] build variables; [Gate1 OQ-12] network only during Build; [Gate1 OQ-14] runner images, default Node 24; [Gate1 OQ-24] no independent rescan, no coverage gate.

## Decision

### 1. Run status, outcome and stage status (routine, [Gate1 routine, IMP-M1-001])
1.1. Two fields on the run: `status` = **Queued | Running | Finished**; `outcome` = **Passed | Policy blocked | Compile failed | Test failed | Cancelled | Execution error**, empty until decided. ("Finished" is the new word that fills the D-STATE-001 gap.)
1.2. Stage status = **Pending | Running | Passed | Failed | Skipped | Cancelled**.
1.3. `outcome` is written **once**, with a compare-and-set where `outcome` is empty, at the moment it is decided (failure, cancel, timeout or policy result).
1.4. Cleanup runs after that. `status` becomes Finished after the Cleanup attempt. A Cleanup failure **never** changes the outcome; it leaves the container to the orphan sweeper (ADR-015).
1.5. Cancel while Queued → outcome Cancelled, all stages Skipped, status Finished. Cancel while Running → the running stage Cancelled, later stages Skipped (Cleanup still runs), outcome Cancelled.
1.6. When a stage fails, it is Failed; later ordinary stages are Skipped; Cleanup runs.
1.7. Other modules decide on `outcome` only, never on `status`.
1.8. No approval or policy copy on the run (ADR-022 rule 1.2).

### 2. Policy results and stage failures → run outcome (routine, [Gate1 routine, IMP-M1-002, IMP-C-020])

| What happened (first failing stage decides) | Outcome |
|---|---|
| Checkout failure or platform fault | Execution error |
| Dependency install failure or compile failure (Build) | Compile failed (rule 3) |
| Test failure | Test failed |
| Slither failed or timed out; scan output unreadable | Execution error (never treated as "clean") |
| Policy evaluator error or missing evidence | Execution error |
| Policy **Blocked** | Policy blocked |
| Policy **Allowed** or **Review required** | Passed (the Review-required reason stays on M4's evaluation; approval is M4's) |
| Any time, CPU, memory, process, disk, log or artifact limit exceeded | Execution error |
| User cancel, or archive cancel | Cancelled |
| Cleanup result | never changes the outcome |

### 3. Dependency install failure (routine, [Gate1 routine, IMP-M1-003])
3.1. Install failure → outcome **Compile failed**. The Build stage summary says "dependency install failed". No new outcome value (DEC-M1-003 baseline).

### 4. Configuration version binding (routine, [Gate1 routine, IMP-M1-004])
4.1. A run binds to its **pipeline configuration version when it is created** (trigger time). `config_version_id` is set on insert and never changes (BR-003).
4.2. A re-run is a new run on the same commit with the latest saved config (DEC-M1-012), also bound at creation.
4.3. Config versions are numbered per project (next = max + 1, unique). A conflicting concurrent save fails and is retried; nothing is lost.
4.4. Do not confuse with the **policy** version, which binds when the Policy stage **starts** (ADR-022 rule 5.1).
4.5. Build-variable **values** are read at Queued → Running (rule 10), not at creation.

### 5. Run limits (DECIDED as starting values [Gate1 OQ-13]; enforcement in ADR-015)

| Limit | Local profile | Hosted profile |
|---|---|---|
| CPU / memory | 2 CPU / 4 GB | 1 CPU / 3 GB |
| Processes / workspace disk | 512 / 3 GB | 256 / 2 GB |
| Stage time limits | Checkout 2, Build 10, Test 10, Slither 10 min | same |
| Whole run | 30 min | 20 min |
| Logs | 5 MB per stage, 20 MB per run (truncated with a marker) | same |
| Artifacts | 50 MB per run | same |
| Concurrent runs per instance | 2 | 1 |

5.1. Values are set per install in configuration (`.env`), with these defaults. Going over any limit → **Execution error**.
5.2. No automatic retry once a run is Running (outcome set once). The queue may retry a job up to **3 times before** the run starts Running.
5.3. Hosted quotas (1 concurrent run per host, 20 runs per org per day, kill switch) are in ADR-019 [Gate1 OQ-10].

### 6. Artifact fingerprint, Kind and retention (DECIDED [Gate1 OQ-30])
6.1. Fingerprint = **SHA-256 of the exact bytes of the stored artifact file**, lowercase hex, 64 characters. One shared helper computes it; M1 at storage and M2/the signer at re-check use the same helper on the same stored bytes.
6.2. Kind = **Test only** when the source path is under `test/`, `contracts/test/` or `contracts/mocks/`, or the file or contract name contains `Mock`, or the file ends in `.t.sol`. Otherwise **Deployable**. (A user override list is LATER-M1-022.)
6.3. Contracts with **empty creation bytecode** (interfaces, abstract contracts) are **not stored** as artifacts.
6.4. A failed file copy or hash → **no artifact record** and the run ends Execution error. There is never a half-written deployable artifact.
6.5. Files are kept **for the life of the project**, including while archived and after a project tombstone (ADR-024). No automatic deletion in MVP. Storage is the `ArtifactStore` (ADR-012, content-addressed) [Gate1 OQ-09].

### 7. Release branch (DECIDED [Gate1 OQ-27])
7.1. The release, trigger and first-run branch is always the literal **`main`**.
7.2. The repository picker checks that `main` exists. If not, project creation is **blocked** with a clear message. The GitHub default branch is shown read-only for information.
7.3. Runs on other branches can run, but never enter approval and never deploy (ADR-022, DEC-M4-005).

### 8. Worker crash or restart (routine, [Gate1 routine, IMP-M1-008])
8.1. A run is **never resumed**. If its worker lease is lost while Running, the run gets outcome **Execution error** (reason "worker interrupted"), through the same compare-and-set (outcome empty and status Running).
8.2. Cleanup is idempotent: remove the container by label and ignore "not found". The orphan sweeper (ADR-015) removes leftovers.
8.3. A late result from a stale worker is dropped (compare-and-set fails).
8.4. Queued runs are claimed again normally.
8.5. "Run failed" is announced once (notification job enqueued in the outcome transaction, ADR-008).
8.6. M4 scan or evaluation records from an interrupted run are kept as evidence and never change the outcome. A new result needs a re-run (BR-003).

### 9. Artifact read API (routine, [Gate1 routine, IMP-C-035])
9.1. `m1.artifacts.listForRun(ctx, runId) → ArtifactRef[]` with `{artifactId, contractName, kind, sha256}`.
9.2. `m1.artifacts.get(ctx, artifactId) → {ref, abi, compilerVersion, sizeBytes}` (ABI for M3 decoding, M4 review, the M2 constructor form, M5 report).
9.3. `m1.artifacts.getDeployableArtifact(ctx, artifactId)` for M2 only: re-hashes the stored file before returning bytes; errors `ARTIFACT_INTEGRITY_FAILED`, `NOT_DEPLOYABLE`. Signer checks on top are in ADR-017 (IMP-C-028).
9.4. Artifacts are immutable, so consumers may cache by `artifactId`.

### 10. Build variables (DECIDED [Gate1 OQ-31])
10.1. **PM and Developer** create, edit and delete build variables (same as pipeline configuration). Org Owner/Admin: read only (ADR-020).
10.2. Secret values are **write-only**: never shown again, no reveal action, no import.
10.3. Values are read when the run moves **Queued → Running**. They are not versioned. The run records variable **names**, never values.
10.4. Changes are audited inside `m1.pipeline_config.changed` with the changed variable names only (ADR-028).
10.5. Secret masking in logs is ADR-015/ADR-016.

### 11. Connection status values and chain-ID check (routine, [Gate1 routine, IMP-M1-012, IMP-C-040])
11.1. GitHub installation status = **Connected | Disconnected**. Repository status = **Connected | Disconnected** (+ `last_error`).
11.2. Environment connection = **Reachable | Unreachable | Wrong chain | Not checked**.
11.3. "Test connection" and every deployment preflight compare the RPC chain ID with **31337** (Local Hardhat) or **11155111** (Sepolia). A mismatch → Wrong chain; nothing is ever signed for the wrong chain.
11.4. Status changes come only from M1 (GitHub `installation` / `installation_repositories` webhooks, test connection, preflight), audited as `m1.github.disconnected` with a system actor when caused by GitHub.
11.5. M5 reads through `m1.github.getProjectSourceStatus(ctx, projectId) → {repoFullName, defaultBranch, status, lastError?, installationStatus}` and `m1.github.getOrgInstallation(ctx, orgId)`. M5 never reads M1 tables.

### 12. Run notifications and pusher matching (DECIDED [Gate1 OQ-28])
12.1. "Run failed" is sent for outcomes **Compile failed, Test failed, Execution error, Policy blocked**. Not for Cancelled or Passed.
12.2. Push-triggered runs: M1 matches the push payload's pusher e-mail (case-insensitive, normalized) to a **current member of that project** at run creation, using `m5.members.findProjectMemberByEmailInTx(tx, ctx, projectId, email)` within the ingress transaction. Match → `triggered_by_user_id` is set. No match → no personal notification (the run still shows the GitHub author). Never notify outside the project.
12.3. Manual runs and re-runs: `triggered_by_user_id` = the starter.
12.4. The run records `triggered_by_user_id` (nullable) and `github_pusher_login`. "The run's author" for approval notifications = `triggered_by_user_id`.
12.5. Recipients are resolved again by M5 at delivery time (ADR-028).

### 13. M1 ↔ M4 Slither and Policy stage call (routine, [Gate1 routine, IMP-C-017…020])
13.1. **Direct in-process call** from inside M1's run job (DEC-M1-004 = DEC-M4-001): `m4.stages.runSlither(ctx, sandbox, evidence)` then `m4.stages.evaluatePolicy(ctx, evidence + {scanId})`, then Cleanup in a `finally` block. One lease, one container lifetime, one timeout budget.
13.2. M4 never gets Docker access. M1 hands M4 a **RunSandbox** capability object, valid only for this run until Cleanup:
- `runTool('slither', args: SlitherArgs, {timeoutMs}) → {exitCode, timedOut, stdoutRef, stderrRef, durationMs}` — typed arguments, no shell strings; M1 builds the argument list and rejects anything outside the schema;
- `readWorkspaceFile(relPath) → Buffer` — Slither writes JSON with `--json <file>`, M4 reads it;
- `toolVersions() → Record<string, string>`.
No network during Slither [Gate1 OQ-12].
13.3. **Run evidence**: M1 passes `RunEvidence = {runId, projectId, runNumber, branch, commitSha, trigger, triggeredByUserId?, configVersionId, build: {status, compilerVersions}, tests: {status, passed, failed}, artifacts: ArtifactRef[], toolVersions}` at stage time, and provides the same shape later through `m1.runs.getEvidence(ctx, runId)` (for reevaluation, the review screen and the report).
13.4. **Results back to M1**: `runSlither → {scanId, status: 'Succeeded' | 'Failed', failureReason?: 'Timeout' | 'Tool error' | 'Unreadable output', findingCounts}`; `evaluatePolicy → {policyEvaluationId, decision: 'Allowed' | 'Review required' | 'Blocked', policyVersion, reasons[]}` or a thrown `UnavailableError`. M1 maps them with the rule 2 table. M4 persists its own records; M1 never writes M4 tables and M4 never writes M1 tables.
13.5. **Idempotency**: M4 keys the scan and the stage evaluation by `runId` (unique). A second call for the same run returns the existing result.
13.6. After the outcome is written, M1 calls `m4.governance.onRunFinalizedInTx` in the same transaction (ADR-022 rule 3.1).

## Accepts
IMP-M1-001, IMP-M1-002, IMP-M1-003, IMP-M1-004, IMP-M1-005, IMP-M1-006, IMP-M1-007, IMP-M1-008, IMP-M1-009, IMP-M1-011, IMP-M1-012, IMP-C-016, IMP-C-017, IMP-C-018, IMP-C-019, IMP-C-020, IMP-C-035, IMP-C-040

## Options considered
- One field mixing execution and outcome; extra states (Cancelling, Cleaning up): breaks "outcome set once" or adds states every module must handle. Not chosen.
- "Review required" as a new outcome, or mapped to Policy blocked: adds a seventh outcome or breaks FR-M4-019. Not chosen.
- "Install failed" outcome or Execution error for install failure: changes a shared enum or mixes user errors with platform faults. Not chosen.
- Bind config at worker claim, or re-bind on change: run record changes while Queued. Not chosen.
- Resume a run on another worker, or re-execute under the same ID: workspace is gone; evidence would be rewritten. Not chosen.
- Fingerprint of bytecode only, or of canonical JSON: leaves the ABI unprotected, or needs a canonicalizer in two modules. Not chosen.
- Use the repository's GitHub default branch: changes the decided `main` rule. Not chosen (OQ-27).
- PM-only build variables; snapshot values at trigger: little extra secrecy (Developers can push code that prints secrets); needs encrypted copies per run. Not chosen (OQ-31).
- No pusher mapping, or a GitHub-username profile field verified by OAuth: drops a required notification, or adds an out-of-scope flow. Not chosen (OQ-28).
- M4 runs Slither as an awaited job, or gets Docker access, or provides only pure functions: two leases and orphan risk; host-root-equivalent power; split ownership. Not chosen.
- M4 writes into M1's run tables: breaks ownership. Not chosen.

## Consequences
- Positive: every consumer reads one outcome field with six fixed values; one sandbox path for untrusted code; M4 stage logic is testable with a fake RunSandbox.
- Negative: users must re-run after a worker crash; pushers whose GitHub e-mail differs from their ChainOps e-mail get no personal "Run failed".
- Errata: FR-M1-073 / AC-M1.7.F01 "pg-boss if Node" wording (RCR-cand-M1-a); Figma "Retried 3 times" must be removed; Figma independent-scan popup becomes a design-sync item (ADR-027).
- Follow-ups (LATER, M1 backlog): LATER-M1-006 one-run-at-a-time per project; LATER-M1-009 stale-run check cadence; LATER-M1-010 cancel/complete race and re-run origins; LATER-M1-012 log/artifact paths; LATER-M1-020 tool-version format; LATER-M1-022 Kind override list.

## Security notes
- Untrusted repository code runs only inside the sandbox (ADR-015); M4 gets a capability object, never the Docker socket.
- The RPC chain-ID check prevents signing for the wrong chain.
- Build-variable values are never logged, returned or recorded on the run.
- Artifact integrity: the same helper and the same stored bytes are used at creation and before signing.

## Verification
- Unit tests: the rule 2 table (every row); Kind path rule (each path pattern, `*Mock*`, `.t.sol`); fingerprint helper (lowercase hex, 64 characters).
- Integration tests: cancel while Queued and while Running; worker killed mid-run → Execution error, container removed, single "Run failed"; second `runSlither` call for the same run returns the first result.
- Test: config saved while a run is Queued → run keeps its bound version; build-variable change while Queued → takes effect at start.
- Test: repository without `main` → creation blocked.
- Spikes (week 1): sandbox limits on the VPS after F-2; pusher e-mail in push payloads; Slither on Hardhat output without network.
- AC mapping: AC-M1.2.F01, AC-M1.2.F02, AC-M1.3.F01, AC-M1.4.F01…F03, AC-M1.5.F01, AC-M1.6.F01, AC-M1.7.F02.

## Sources
- Slither JSON output option `--json file.json`: https://github.com/crytic/slither/wiki/Usage (wiki, unversioned, checked 2026-12-02).
- pg-boss job retry defaults: https://pgboss.io/api/jobs (checked 2026-12-02), applied through ADR-008.
- Discovery: `discovery/P1-Modules.md` IMP-M1-001…009, 011, 012; `discovery/P1-Contracts.md` IMP-C-016…020, IMP-C-035, IMP-C-040.
