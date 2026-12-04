# M1 workflow catalog and independent state models

**SPEC-CONFIRMED behavior; DERIVED sequencing where explicitly marked.** Source §§2–5 pp.2–8; §§8–10 pp.15–20. The workflows describe ownership handoffs, not existing HTTP calls.

## FLOW-M1-001 — Connect organization source and select repository

**Objective / actor:** Owner/Admin grants GitHub source access; creator selects source in M5 project creation. **Precondition:** organization exists; install has a GitHub App (own manifest setup for self-hosted). **Trigger:** Connect GitHub.

1. M5 displays organization Integrations, with M1 GitHub card. M1 redirects into GitHub App installation.
2. GitHub user chooses account/organization and all/selected repositories; callback supplies installation ID. M1 associates it with ChainOps organization.
3. M5 creation wizard embeds M1 repository picker. It lists granted repositories; creator selects one; M1 stores stable GitHub repo ID and metadata, reads default branch, and exposes no creation-time branch selector.
4. Missing repository: Configure on GitHub grants it and returns to list. Access removal: project shows Disconnected/Reconnect and pushes stop starting runs.

**Data / result:** organization→installation→repository→project source reference. **Errors:** failed/cancelled callback and exact reconnect sequence undefined. **Actor conflict:** §5.1 Developer wording versus §§3/9.4 Owner/Admin creation restrictions is not resolved here. **UI:** corresponding Integrations and repository step, not proof of implementation. **Audit:** GitHub connected/disconnected through M5.

## FLOW-M1-002 — Configure a versioned run environment

**Objective / actor:** PM/Developer sets executable pipeline configuration; authorized environment-variable actor supplies build values. **Trigger:** save in creation step or Build Configuration.

1. M1 prepopulates `./`, `20 LTS`, `npm ci`, `npx hardhat compile`, `npx hardhat test`, push-to-main/manual triggers.
2. Backend checks project role, saves a new configuration version, and audits config change through M5.
3. Run stores the configuration it uses. A subsequent save does not affect an already running run.
4. Build-only variables are read into execution container; secrets masked; deployer keys excluded. RPC/key configuration belongs to environment subsystem.

**Data / result:** pipeline_configs version + run.config_id and build variable values. **Errors:** validation, concurrent save and queued/rerun snapshot timing unresolved. **Failure recovery:** reject unauthorized change; retain prior run configuration. **Audit/notifications:** config-changed audit; no config-change notification specified.

## FLOW-M1-003 — Trigger an immutable exact-commit run

**Objective / actors:** project creator, PM/Developer or authenticated GitHub push schedules reproducible work. **Preconditions:** source access and configuration. **Triggers:** project creation, valid relevant push, Run pipeline.

| Path | M5/M1 UI or external action | M1 backend/data effect | Alternative/failure |
|---|---|---|---|
| First run | M5 Review and create → dashboard | Resolve latest main commit; record Manual by creator; enqueue | Scheduling rollback/idempotency and non-main default behavior unresolved |
| Push | GitHub single App webhook | Verify signature; ignore repeat ID/nontrigger branch; persist exact head commit; enqueue; answer in seconds; list delivery | Invalid signature/no run; disconnected/no push run; duplicate/no second run |
| Manual | Run pipeline → choose branch/commit → Start run | Check PM/Developer; record Manual/name/exact commit; enqueue | Unauthorized refused; branch/commit validation contract open |

**State:** run created Queued; scheduler waits one at a time per project. **Data:** pipeline_runs, webhook_deliveries where applicable, jobs. **Result:** new run preserving trigger/author/config/SHA. **Notifications:** failure later to pusher/starter. **Audit:** manual start listed; extra push-start event not specified.

## FLOW-M1-004 — Execute, observe and finalize CI

**Objective / actor:** background worker turns queued run into durable build/test/security/policy evidence. **Preconditions:** queued exact SHA and recorded config. **Trigger:** worker claim.

| Step | Owner | Data/action | State/failure consequence |
|---|---|---|---|
| Claim and isolate | M1 | Queued → Running; fresh Node/Hardhat/Slither container; fixed resource/time budgets | Lease reclaim and orphan cleanup recover crash; budgets numeric open |
| Checkout | M1/GitHub | Short-lived App token fetches exact recorded SHA | GitHub/deleted commit/platform error → Execution error |
| Build | M1/Hardhat | Install then compile; record tool/compiler versions; persist per-contract artifacts before Cleanup | Install/compile fail → Compile failed under current baseline |
| Test | M1/Hardhat | Execute configured tests; save passed/failed counts | Failure → Test failed |
| Slither | M4 in M1 run container | Exact-commit analysis; separate scan status/findings | Scanner fail/timeout → Execution error, not clean zero findings |
| Policy | M4 | Evaluate exact run results under policy version; Allowed / Review required / Blocked evidence | Blocked outcome prevents deployment; mapping details remain documented separately |
| Cleanup | M1 | Delete container regardless of pass/fail/cancel/timeout | Later ordinary stages skipped after failure; Cleanup never skipped |
| Final evidence | M1/M4 | Save immutable outcome and independent policy/approval references; M5 reads dashboard/report | Outcome set once; history never edited/deleted; never permanently Running |

**User sees:** live stage status, elapsed time and secret-masked logs; result/detail after settlement. **Data:** runs/stages/artifacts and M4 scan/policy records. **Result:** precise historical evidence, not a Release Candidate. **Errors/recovery:** timeout/cancel/fail still Cleanup; queue retries temporary errors, but terminal outcome is not rewritten. **Notification:** Run failed to pusher/starter; which outcomes qualify unresolved. **M4 integration:** direct call versus waited job is explicitly open.

## FLOW-M1-005 — Preserve and consume artifact provenance

**Actor / trigger:** build worker creates artifact; M2/M3/M4/M5 later read it. Each contract/run output includes source/name/ABI/bytecodes/compiler metadata/size/SHA-256/kind. Save file before Cleanup and immutable metadata in DB. Run Artifacts tab and project Overview/All artifacts/Artifact detail expose the same record. M2 only uses Deployable artifacts and rechecks fingerprint; M4 review and M3 ABI decoding consume references. Source/error/read permissions apply; no artifact approval lifecycle exists. **Error:** storage copy failure/fingerprint canonicalization/retention policy unresolved. **Result:** traceable compiled output independent of ephemeral workspace.

## FLOW-M1-006 — Configure environment and sign deployment

**Actors:** authorized environment manager; user funds; M2 deployment worker requests signing. **Preconditions:** project and allowed Local Hardhat/Sepolia target. **Trigger:** add environment, replace key, deployment request.

1. M1 stores name/network/filled chain ID/secret RPC/explorer/confirmations/deploy rule. Local requires 1 confirmation and Sepolia 2; both require the same Approved Pipeline Run before deployment (Local may be auto-approved; Sepolia needs a human approval). The environment also stores the watcher options (C-04). (Updated Dec 2026 — RC-10, E-0232; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
2. M1 supplies environment wallet; generated/encrypted/private hidden, Local built-in account exception. User can fund later; zero allowed; warn below 0.02 ETH and notify PMs.
3. M2 wizard validates constructor/cost. Immediately before signing M2 rechecks current permission, eligibility, artifact fingerprint, allowed environment and balance.
4. M2 prepares tx and calls `signTransaction(environmentId, tx)`. Only that worker may call. M1 decrypts internally and returns signing result without key; M2 submits and owns confirmation/Registry.

**Data:** environments/deployer_wallets and later M2 deployment references. **Errors:** unsupported target, unavailable RPC, low funding, key/signing failure; precise signing payload/errors open. **Audit:** environment created/changed, key replaced in M1; deployment events M2. **Security:** build secrets cannot access signer or raw key. **Recovery:** unknown transaction is reconciled by M2 before a new attempt, not resolved by rotating key or resubmitting blindly.

## FLOW-M1-007 — Lease and recover shared background work

**Actors:** M1 queue/worker infrastructure plus M1/M2/M3/M5 job handlers. **Preconditions:** PostgreSQL available and domain authorization performed. **Trigger:** enqueue, temporary error, crash lease expiry or cleanup work.

Producer submits job type/key/payload to PostgreSQL; worker leases/handles operation; temporary errors retry; crashed worker lease makes job claimable again; unique keys prevent duplicate logical runs/deployments. Jobs cover pipeline, orphan cleanup, deploy submit/confirm, watcher polling, alert checks and notification delivery. Owning module retains domain state/side effects. pg-boss is conditional on selecting a Node backend; otherwise a jobs table/worker loop. Exact lease/backoff/retry/exhaustion contracts are unresolved. **Result:** durable background work and bounded run/container lifetime without an extra queue service.

## Confirmed independent state models

| Model | Confirmed values / transitions | Meaning / terminality | Unresolved detail |
|---|---|---|---|
| Run execution | Queued → Running | Worker starts work; Cancel permitted in either; Running must end | Complete execution-status enum and terminal status representation not provided |
| Run outcome | Passed, Policy blocked, Compile failed, Test failed, Cancelled, Execution error | Once set, never changed; failure mapping above | Exact policy-to-outcome mapping for Review required and later stage failure precedence |
| Stage | Ordered Checkout, Build, Test, Slither, Policy, Cleanup; failure skips following ordinary stages | Cleanup always executes; stage status/timing/log saved | Precise enum/transition table and recovery transition permitted values |
| Policy (M4) | Allowed, Review required, Blocked | Separate decision/evidence/version; Blocked not eligible | Not a run execution status; M4 owns exact policy semantics |
| Approval (M4) | Not needed, Pending, Approved, Rejected | Run-level; every target requires approval; rejected runs never deploy | Snapshot of environment applicability and multi-review changes handled by M4 decisions |
| GitHub/project connection | Disconnected on App uninstall/repository removal | Reconnect required; push runs stop | Full connection states and reconnect transition sequence not finalized |
| Artifact kind | Deployable, Test only | Immutable classification; Test only never deploys | Classification algorithm; no artifact status chain |

No unsupported transitions are implied by adjacent values. A later configuration save, new push or re-run produces a new record/context; it does not transition a finished run outcome backwards.


Current agreed decisions in [confirmed shared invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern this document: every deployment target requires an Approved run (one run-level decision; automatic approval for Local Hardhat only, BR-022); the run initiator may self-approve only when the project's self-approval option is on (BR-021); rejected/blocked runs are vetoed for every target; M3 watcher start follows Registry registration asynchronously when the environment's watcher setting is on (default); no artifact approval lifecycle is introduced. (Updated Dec 2026 — RC-01/RC-04/RC-11, E-0021; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
