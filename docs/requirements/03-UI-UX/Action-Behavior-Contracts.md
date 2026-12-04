# Reusable action behavior contracts

Confirmed effects and operation progress are distinct from observed prototypes. Enabled implications are DERIVED; request-presentation suggestions are PROPOSED; missing guards remain UNRESOLVED. No approved endpoints or new product decisions are implied. Exact node bindings retain observed navigation separately.

## ACT-M1-001 — Open manual run / Start run

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.3.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Accessible project/repository; branch and exact commit selected |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Accessible project/repository; branch and exact commit selected |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Branch and commit; opening form alone has no mutation |
| validation | §5.3 supports branch/commit selection; DERIVED commit must belong to accessible selected repository. List/validation schema unresolved. |
| state_changes | Create new numbered run, Queued, trigger Manual with starter |
| backend_responsibility | M1 checks M5 authorization, resolves exact SHA and configuration reference, records run and schedules M1 queue |
| data_affected | pipeline_runs; jobs; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED operation progress: Queued → Running with live stages, elapsed time and masked logs; request-acknowledgement presentation remains PROPOSED. |
| success | New run is observable in Runs/live detail; list/form navigation alone does not prove creation |
| error | Missing/revoked rights, unavailable repository/commit, enqueue failure must not be shown as a running success |
| retry_recovery | Do not duplicate run after ambiguous enqueue response; creation/retry key contract unresolved |
| audit_notifications | Audit manual run started; Run failed notification to pusher/starter when applicable |
| source | §3 pp3–4; §§5.3–5.4 pp6–7; §§10.3–10.4 pp19–20 |
| acceptance | Unauthorized direct call denied; selected SHA retained after branch moves; duplicate delivery/retry creates no unintended second logical run |
| unresolved | Queued config binding; request idempotency; enqueue atomicity; branch default semantics |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-002 — Cancel run

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.4.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Run is Queued or Running |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Run is Queued or Running |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Existing run identity |
| validation | Backend rechecks current run state; terminal outcome cannot be rewritten |
| state_changes | Cancel work; always Cleanup; outcome Cancelled once when applicable |
| backend_responsibility | M1 coordinates queue/worker cancellation and cleanup; no forever-Running record |
| data_affected | pipeline_runs; pipeline_stages; jobs; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED: cancel allowed Queued/Running and Cleanup always; no Cancelling enum or immediate-success promise is specified. PROPOSED request-pending feedback until authoritative response. |
| success | Terminal evidence and cleanup observable; a back-navigation is insufficient |
| error | Concurrent completion/cancel conflict and exact returned status unresolved |
| retry_recovery | Observe authoritative current run before retry; never mutate a completed outcome |
| audit_notifications | Audit run cancelled; cancellation notification qualification unresolved |
| source | §3 p3; §5.4 pp6–7; §10.3 p19 |
| acceptance | Queued/running cancellation causes cleanup; completed run history remains immutable |
| unresolved | Race precedence, cancellation acknowledgement and UI pending state |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-003 — Re-run

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.4.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing authorized run and original exact commit available |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Existing authorized run and original exact commit available |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Original run identity; new run number generated |
| validation | Preserve original SHA. Uses the LATEST saved pipeline configuration (Decision B, 2026-11-19); the new run records that config version. |
| state_changes | Create new run rather than edit original |
| backend_responsibility | M1 checks source access and enqueues new execution |
| data_affected | pipeline_runs; jobs |
| navigation | Required: land on the NEW run's detail (Queued/Running). Observed prototype opens the manual-run form 24 instead (see Prototype-Correction-Register INT-UI-00334 etc.). No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | New run (new number) references the same SHA, uses the latest config version, and has separate outcome/history |
| error | Deleted commit/inaccessible repository -> Execution error as source defines |
| retry_recovery | Retry safety needs new logical operation identity, not replay of prior external side effect |
| audit_notifications | Manual-start audit applicability depends on chosen rerun attribution; failure notification per §10.4 |
| source | §5.4 p7; §3 p3; Decision B 2026-11-19 |
| acceptance | Rerun after branch advance still uses original SHA; rerun after a config save uses the new config version; original outcome untouched |
| unresolved | Trigger attribution (Manual by the clicker is PROPOSED) and double-click policy |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-004 — Save pipeline configuration

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.2.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Project exists and configuration fields collected |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Project exists and configuration fields collected |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Root, Node version, install/build/test commands, triggers |
| validation | Default ./; 20 LTS; npm ci; npx hardhat compile; npx hardhat test; push main/manual. Exact command/path/version grammar unresolved. |
| state_changes | Every save creates a new version; existing running run retains version |
| backend_responsibility | M1 versions configuration and supplies immutable run reference |
| data_affected | pipeline_configs; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved version can be read and is shown to the user (e.g. 'Saved as v4 · runs already running keep v3'); current running evidence remains unchanged |
| error | Unauthorized/invalid input or save failure must not imply new successful version |
| retry_recovery | Refresh saved version before retry; concurrent edit/version handling unresolved |
| audit_notifications | Audit pipeline config changed |
| source | §5.2 pp5–6; §3 p3; §10.3 p19 |
| acceptance | Save changes version; running record remains bound; build never receives deployer key |
| unresolved | Queued-run binding, lost-update controls, command validation; Slither-disable UI is not accepted scope (Slither is a required stage) |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-005 — Save environment

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.6.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Supported network and project context selected |
| permission | Org Owner, Org Admin or project PM (spec §3; settled, not unresolved) |
| enabled_conditions | DERIVED: authorized actor and Supported network and project context selected |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Name, network, secret RPC, filled chain ID, explorer, confirmations, deploy rule |
| validation | Only Local Hardhat/Sepolia. Local Hardhat: built-in hardhat-node RPC (read-only, no RPC input), Hardhat account #0, approved run required (human, or automatic when the PM has turned off "Require human approval" — Local only; BR-022), 1 confirmation. Sepolia: secret RPC, generated wallet, human-approved runs only, 2 confirmations. No key import; zero funding allowed; a new wallet starts at balance 0. Exact URL/range grammar unresolved. (Updated Dec 2026 — RC-09, E-0222; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| state_changes | Create/update environment; supply generated wallet with Local built-in account exception |
| backend_responsibility | M1 manages environment and encrypted wallet metadata; M5 checks configuration scope |
| data_affected | environments; deployer_wallets; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Address and balance visible; raw key never displayed; usable environment returned |
| error | Unsupported target, denied scope, RPC/configuration or persistence failure: reason shown; exact UI messages unspecified |
| retry_recovery | Test connection separately; failed save cannot be inferred successful from list navigation |
| audit_notifications | Audit environment created/changed; low balance notification to PMs below specified warning threshold |
| source | §§3,5.6 pp3,7; §§10.1–10.4 pp19–20 |
| acceptance | Unsupported network rejected; no import/raw-key output; zero balance does not prevent saving |
| unresolved | validation ranges; creation atomicity; auto-watcher default |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-006 — Replace environment key

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.6.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Environment exists and uses a ChainOps-generated wallet (Sepolia). Not offered for Local Hardhat (built-in account #0). Pending signing/submission handling must be agreed |
| permission | Org Owner, Org Admin or project PM (spec §3; settled, not unresolved) |
| enabled_conditions | DERIVED: authorized actor and generated-wallet environment exists; no pending deployment is using the current key |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Environment identity; replacement request, never an imported key |
| validation | Generate/encrypt replacement; never reveal raw key. Not available on Local Hardhat. Confirm step must show the new address, that the old key is retired, and that ETH left on the old address must be moved by hand. |
| state_changes | Replace encrypted signer association without overwriting deployed history |
| backend_responsibility | M1 controls replacement and historical signer reference; M2 coordinates pending attempts |
| data_affected | deployer_wallets; environment references; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Only replacement address/balance and attributable change are returned |
| error | Do not claim rotation safe while a pending attempt uses old signer; exact denial/serialization undecided |
| retry_recovery | BLOCKED operation integration until pending-tx/key-version safety contract adopted |
| audit_notifications | Audit key replaced; new-wallet funding warning per environment |
| source | §5.6 p7; §6.6 p9; §10.3 p19 |
| acceptance | No raw key enters response/build/logs; historical tx signer stays attributable |
| unresolved | DEC-M1-018; key versioning/locking; confirmation UX layout |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-007 — Test connection / Refresh balance

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.6.F01;M1.6.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing allowed environment |
| permission | Authorized scoped project access; configuration mutation rights separate |
| enabled_conditions | DERIVED: authorized actor and Existing allowed environment |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Environment identity; no private key input |
| validation | Read intended network/RPC context; exact timeout/chain-ID mismatch rules unresolved |
| state_changes | Refresh observed connectivity or balance; no deployment or key rotation |
| backend_responsibility | M1 environment capability reads RPC; M2 wizard may consume balance for funds gate |
| data_affected | Read environment/wallet; cached balance persistence undecided |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Observed current balance/connection status displayed; low-balance warning below 0.02 ETH |
| error | RPC errors must not be a zero-balance or healthy result; exact presentation unresolved |
| retry_recovery | Retry read after transient RPC failure; do not retry a deployment through this control |
| audit_notifications | No standalone test/read audit event required by baseline; low-balance event to PMs |
| source | §5.6 p7; §6.2 p8; §10.4 p20 |
| acceptance | RPC failure distinguishable from zero; refreshed balance does not bypass pre-sign check |
| unresolved | Cache freshness, RPC timeout/backoff and action authorization granularity |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M4-001 — Save release policy

| Aspect | Contract |
| --- | --- |
| feature_ids | M4.3.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Project policy inputs collected |
| permission | PM; inherited Org configuration authority unresolved |
| enabled_conditions | DERIVED: authorized actor and Project policy inputs collected |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Versioned release rules; examples compilation/tests/high-block/medium-review |
| validation | Examples are not full rule grammar or finalized thresholds. Do not create Security Reviewer role or mandatory 80% coverage. |
| state_changes | Persist new project policy version; prior evidence retains version |
| backend_responsibility | M4 validates supported agreed rules and versions configuration |
| data_affected | release_policies; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved version reviewable; effects on queued/in-flight runs unresolved |
| error | Unauthorized/undefined rule/saving failure must not silently change gate |
| retry_recovery | Resolve concurrent-version rule before save retry |
| audit_notifications | Audit policy changed |
| source | §8.3 p16; §3 pp3–4; §10.3 p19 |
| acceptance | Persist version; PM authority; acknowledged finding does not alter policy |
| unresolved | Rule grammar, binding instant, reevaluation and concurrency |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M4-002 — Approve run

| Aspect | Contract |
| --- | --- |
| feature_ids | M4.4.F02;M4.4.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Reviewable main-branch run passed policy and required exact evidence exists |
| permission | Project PM or a Developer on the run-approver list; self-approval only when the project's option is on (Updated Dec 2026 — RC-02, E-0133; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| enabled_conditions | DERIVED: authorized actor and Reviewable main-branch run passed policy and required exact evidence exists |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Run, reviewer identity, optional note |
| validation | Backend checks approver (PM or listed Developer), self-approval option (default off), one decision per run, no double counting (Updated Dec 2026 — RC-03, E-0134; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| state_changes | Record attributable decision; run becomes Approved (Updated Dec 2026 — RC-03, E-0135; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| backend_responsibility | M4 writes approval and gate; M5 checks role/audits; M2 later rechecks gate |
| data_affected | approvals; run approval projection; audit_events; notifications |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | One decision per run in MVP (F7-D); request-spinner/disable presentation is PROPOSED and not final. (Updated Dec 2026 — RC-03, E-0136; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| success | Reviewer/time/note retained; approval state is the run's, not artifact or deployment approval (Updated Dec 2026 — RC-03, E-0137; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| error | Missing evidence/role/prohibited self-approval denied; unauthorized approval recorded |
| retry_recovery | Re-read gate after duplicate/concurrent decision; mixed decision rules unresolved |
| audit_notifications | Audit run approved; self-approval use when applicable; author notification |
| source | §3 p4; §§8.4–8.5 p16; §10 pp19–20 |
| acceptance | No same approval counted twice; self-approval denied while the option is off; allowed self-approval audited; first valid decision is final (Updated Dec 2026 — RC-03, E-0138; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| unresolved | Settings changes during review; concurrent decisions (RECOMMENDED atomic first-valid transition); non-main runs never reviewed (F7-E) (Updated Dec 2026 — RC-03, E-0139; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M4-003 — Reject run

| Aspect | Contract |
| --- | --- |
| feature_ids | M4.4.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Reviewable run and authoritative evidence accessible |
| permission | Project PM; self-review rejection scope/guards beyond source unresolved |
| enabled_conditions | DERIVED: authorized actor and Reviewable run and authoritative evidence accessible |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Run identity and mandatory rejection reason |
| validation | Reason required; exact trim/length/format rules not specified; permission backend enforced |
| state_changes | Record Rejected run decision; no deployment permitted |
| backend_responsibility | M4 persists reason and refusal gate; M5 audits/notifies |
| data_affected | approvals; run approval projection; audit_events; notifications |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Reviewer/time/reason preserved; developer fixes code and creates new run |
| error | Missing reason/unauthorized decision denied; no canned success screen means record exists |
| retry_recovery | Resolve duplicate/concurrent approval/rejection transaction before retry |
| audit_notifications | Audit rejection; author notified; unauthorized approval-family action recorded per §8.5 |
| source | §8.4–8.5 p16; §10.3–10.4 pp19–20 |
| acceptance | Reject without reason cannot persist; rejected Local and Sepolia run blocked according to explicit prose |
| unresolved | Mixed-decision ordering and exact editable state; compact formula omission is not a bypass |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M4-004 — Acknowledge finding

| Aspect | Contract |
| --- | --- |
| feature_ids | M4.2.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing scoped finding |
| permission | Project PM |
| enabled_conditions | DERIVED: authorized actor and Existing scoped finding |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Finding identity; note requirements unresolved |
| validation | Authorize PM and preserve identity; acknowledgement is risk acceptance, not a policy override |
| state_changes | Record risk acknowledgement; policy result unchanged |
| backend_responsibility | M4 records attribution through M5 audit |
| data_affected | findings/acknowledgement representation undecided; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Acknowledged risk visible without changing gate |
| error | Unauthorized acknowledgement denied; exact history/undo errors unspecified |
| retry_recovery | Refresh finding; overlap with presence/reappearance remains unresolved |
| audit_notifications | Audit finding acknowledged; no required finding-specific notification |
| source | §8.2 p15; §10.3 p19 |
| acceptance | Acknowledged high finding still subject to same recorded policy result |
| unresolved | Storage dimensions, undo, note validation |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M2-001 — Select deployment / Continue wizard

| Aspect | Contract |
| --- | --- |
| feature_ids | M2.1.F01;M2.1.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Run, Deployable artifact and allowed environment selected as step requires |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Run, Deployable artifact and allowed environment selected as step requires |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Run/artifact/environment; ABI constructor values |
| validation | Passed run, matching SHA256, Deployable kind; Local no mandatory approval, Sepolia Approved; explicit Blocked/Rejected veto and missing evidence deny. ABI type validation required; nonpayable value zero. |
| state_changes | Advance validated draft steps; no compile/scan/new approval lifecycle |
| backend_responsibility | M2 derives constructor fields and calls M1 artifacts/environment plus M4 gate |
| data_affected | Draft state; persisted-attempt creation boundary unresolved |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Review shows exact commit/artifact/fingerprint/target/wallet/parameters/gas |
| error | Invalid ABI, mismatch, unsupported network or missing approval blocks appropriate step with reason |
| retry_recovery | Correct input or fund wallet; step navigation never authorizes signing |
| audit_notifications | No new audit on every step required; requested attempt audit boundary unresolved |
| source | §6.1–6.3 pp8–9; §§8.4–8.5 p16; §10.1 p19 |
| acceptance | Approved, non-rejected Local run selectable (human or automatic approval); Test only excluded; invalid address blocked (Updated Dec 2026 — RC-09, E-0223; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| unresolved | Selection order/target-dependent list, gas cap and compact formula clarification |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M2-002 — Deploy now

| Aspect | Contract |
| --- | --- |
| feature_ids | M2.2.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Valid wizard review plus authoritative current eligibility, fingerprint, supported target and sufficient funding |
| permission | Current project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Valid wizard review plus authoritative current eligibility, fingerprint, supported target and sufficient funding |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Run/artifact/environment/constructor and agreed transaction settings |
| validation | Immediately recheck permission, Passed, policy/evidence, approval target rule, rejected veto, Deployable, fingerprint, target, balance. Never trust wizard alone. |
| state_changes | Persist attempt; prepare contract creation; M1 signs; submit and record hash as Submitted/Pending |
| backend_responsibility | M2 worker orchestrates M1 signer and RPC through M1 jobs; never holds private key/recompiles |
| data_affected | deployments; transactions; jobs; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED: after submission show Submitted/Pending, wait receipt and confirmations, distinguish Unknown/Failed/Confirmed; no invented request timeout or duplicate-submit policy. |
| success | Submitted hash displayed distinctly from confirmed; Registry only after receipt and 1 Local/2 Sepolia confirmations |
| error | Denied eligibility, integrity/network/funds/signing/RPC failure shows reason; timeout not proof no broadcast |
| retry_recovery | Ambiguous broadcast requires chain reconciliation before new attempt; retry protocol unresolved |
| audit_notifications | Audit requested/submitted/confirmed/failed as applicable; confirmed/failed to deployer and PMs |
| source | §6.2–6.6 pp8–9; §10 pp19–20 |
| acceptance | Change rights/approval/artifact after review -> worker denies; dropped response never blindly resubmits; no premature Registry |
| unresolved | Idempotency/nonce/signed intent persistence; key rotation; audit coupling |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M2-003 — Recheck transaction / Refresh status

| Aspect | Contract |
| --- | --- |
| feature_ids | M2.2.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing submitted/Unknown attempt identity |
| permission | Authorized project viewer; new deploy requires PM/Developer |
| enabled_conditions | DERIVED: authorized actor and Existing submitted/Unknown attempt identity |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Known attempt/transaction identity, not a new deploy intent |
| validation | Compare chain receipt and required confirmations; hash alone insufficient |
| state_changes | Reconcile existing attempt: Confirmed/Failed or remains unresolved |
| backend_responsibility | M2 confirms/reconciles via original network context; create Registry once only on confirmation |
| data_affected | transactions; deployments; registry_entries when confirmed |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED: unresolved outcome remains Pending/Unknown under unsettled timing while reconciling; exact request spinner/refresh cadence UNRESOLVED. |
| success | Existing attempt status/evidence updated without second deployment |
| error | RPC unavailability leaves uncertain outcome; receipt revert Failed, no Registry |
| retry_recovery | Retry observation through queue; replacement/drop/nonce protocol requires decision |
| audit_notifications | Audit confirmed/failed when newly determined; notification to deployer+PMs |
| source | §§6.3–6.6 p9; §10.3–10.4 pp19–20 |
| acceptance | Repeat reconciliation produces one Registry; Unknown never creates second broadcast by button navigation |
| unresolved | Pending/Unknown timing and aliases; replacement identity |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-001 — Add contract / Create watcher

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.1.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Registry contract exists with network/ABI context |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Registry contract exists with network/ABI context |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Registry contract and subscribed ABI events |
| validation | Target must belong to scoped Registry; no arbitrary-network expansion. Network derives from target; exact duplicate-watcher and initial-block rules unresolved. |
| state_changes | Create watcher/subscriptions; Starting meaning; enqueue polling |
| backend_responsibility | M3 uses M2 Registry, M1 artifacts/environment/jobs, M5 authority |
| data_affected | watchers; watcher_subscriptions; jobs; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED: Starting means watcher initialization; Active/Lagging/Paused/Disconnected/Error are independent operational meanings. Exact create-request pending feedback PROPOSED. |
| success | Configured watcher appears; background confirmed-range polling at 2s |
| error | Invalid target/ABI/config/RPC failures remain separate operational errors, not alert resolution |
| retry_recovery | Correct config; resume from successful cursor, not silent reset |
| audit_notifications | Audit watcher added; auto-create only when environment option enabled |
| source | §7.1 pp9–11; §10.2–10.3 p19 |
| acceptance | Wrong-tenant Registry refused; optional auto-start off does not create watcher; saved ABI used |
| unresolved | Auto-start default, start block, cursor atomicity and duplicate policy |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-002 — Save watcher settings / Add event / Enable / Disable / Remove subscription

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.1.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing scoped watcher and ABI event/config context |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Existing scoped watcher and ABI event/config context |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Selected event, ABI source, confirmations, advanced fields as applicable |
| validation | Event must resolve from relevant ABI; exact starting block/reindex/confirmation update guards unresolved |
| state_changes | Update watcher config/subscriptions; preserve recorded history/cursor per agreed replay policy |
| backend_responsibility | M3 writes configuration and coordinates poll job; ABI references remain M1/M2 owned |
| data_affected | watchers; watcher_subscriptions |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved selected subscriptions/config visible; state semantics do not imply deletion of history |
| error | Bad ABI/event/config or save error must not be healthy success |
| retry_recovery | Refresh authoritative settings before retry; replay/reorg policies open |
| audit_notifications | Only watcher added/removed explicitly mandated audit; other settings event taxonomy unresolved |
| source | §7.1 pp10–11; §10.3 p19 |
| acceptance | Remove subscription not same as delete event history; disabled event not subscribed in future polling |
| unresolved | Version/replay effects and settings validation; source only names advanced settings |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-003 — Disconnect watcher / Resume monitoring

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.1.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing scoped watcher; action valid for current control intent |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Existing scoped watcher; action valid for current control intent |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Watcher identity |
| validation | User Disconnect means intentional Paused, not unexpected Disconnected. Resume supported; exact full graph open. |
| state_changes | Pause collection intentionally or request monitoring resume |
| backend_responsibility | M3 controls watcher polling via M1 jobs and uses durable successful checkpoint |
| data_affected | watchers; jobs; watcher_failures as incidents require |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | SPEC-CONFIRMED: user Pause intent → Paused; unexpected RPC → Disconnected. Resume intermediate path UNRESOLVED; do not invent Resuming stored status. |
| success | Pause shows Paused; Resume prepares/runs collection under agreed intermediate states |
| error | Unexpected RPC failure means Disconnected; malformed config Error, not successful resume |
| retry_recovery | Catch up missed confirmed blocks after restoration; repeated actions need agreed guards |
| audit_notifications | No added audit/notification event asserted beyond baseline watcher add/remove |
| source | §7.1 pp10–11; §7.4 pp12–13 |
| acceptance | Intentional disconnect never mislabeled RPC failure; resume never resets cursor silently |
| unresolved | Full guards, pausing in-flight poll, start/resume intervals |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-004 — Save alert rule / Enable rule

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.6.F01;M3.6.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Scoped Registry target and required condition inputs available |
| permission | Project PM or Developer |
| enabled_conditions | DERIVED: authorized actor and Scoped Registry target and required condition inputs available |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Event/Transaction, Critical/Warning/Info, name/description, condition, ABI member, operator, threshold, window, In-app, enabled |
| validation | Validate target, ABI event/function where applicable, type, threshold and required parameters before enable. Email future; numeric window/unit/operator grammar unresolved. |
| state_changes | Persist rule definition and enabled state; only enabled rules evaluated |
| backend_responsibility | M3 validates typed condition; shared jobs evaluate appropriate event/transaction evidence |
| data_affected | alert_rules; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved rule appears; enabling does not itself prove condition triggered |
| error | Invalid typed configuration cannot enable; unsupported Email/Infrastructure/Policy not accepted current scope |
| retry_recovery | Correct inputs; draft-save-on-invalid and provider evidence coverage unresolved |
| audit_notifications | Audit alert rule changed; alert notification only when generated |
| source | §7.5 pp13–14; §10.3 p19 |
| acceptance | Invalid ABI or missing threshold denied before enable; only In-app current channel |
| unresolved | Condition units/window/operators/grouping; transaction collector BLOCKED; recipient UI/payload |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-005 — Acknowledge alert

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.7.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing activity alert; action guards under agreed lifecycle |
| permission | Authorized project PM/Developer per acknowledge/resolve matrix |
| enabled_conditions | DERIVED: authorized actor and Existing activity alert; action guards under agreed lifecycle |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Alert identity; optional note validation unresolved |
| validation | Authorize; acknowledgement indicates awareness, not condition resolution |
| state_changes | Alert Acknowledged with attributable history |
| backend_responsibility | M3 updates alert; M5 shared audit |
| data_affected | alerts; status history representation pending; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Acknowledged visible; watcher status and notification read state unchanged |
| error | Wrong-tenant/role or stale lifecycle action denied; exact guard responses open |
| retry_recovery | Read current alert before retry; concurrency/idempotency open |
| audit_notifications | Audit alert acknowledged; no mandatory acknowledge-notification event |
| source | §3 p3; §7.6 pp14–15; §10.3 p19 |
| acceptance | Acknowledgement never resolves underlying condition or unrelated watcher failure |
| unresolved | Full action guards/history schema and conflict handling |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-006 — Resolve alert

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.7.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | User reviewed/handled issue; valid source state guards need agreement |
| permission | Authorized project PM/Developer |
| enabled_conditions | DERIVED: authorized actor and User reviewed/handled issue; valid source state guards need agreement |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Alert identity; handling notes as supported |
| validation | Resolve means handled, not automatically healed; no required resolution-note rule specified |
| state_changes | Alert Resolved with history |
| backend_responsibility | M3 records resolution; M5 shared audit |
| data_affected | alerts; history; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Resolved filter/detail reflects handled status; incident recovery independent |
| error | Authorization/stale-state failures cannot be displayed as resolution |
| retry_recovery | Re-read current state; underlying recurrence handling follows undecided rule policy |
| audit_notifications | Audit alert resolved; no mandatory resolution-notification event |
| source | §7.6 pp14–15; §10.3 p19 |
| acceptance | Recovering RPC does not auto-resolve activity alert; user action persists separately |
| unresolved | Open-to-Resolved guard, notes and concurrent recurrence |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-007 — Reopen alert

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.7.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing Resolved alert or recurrence meeting defined policy |
| permission | Authorized project user; precise reopen permission not separately finalized |
| enabled_conditions | DERIVED: authorized actor and Existing Resolved alert or recurrence meeting defined policy |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Alert identity; action/recurrence reason policy unspecified |
| validation | Reopen returns Resolved alert to Open; never Acknowledged; automatic recurrence policy open |
| state_changes | Open plus status history; Reopened is action/meaning, not forced fourth stored status |
| backend_responsibility | M3 updates existing activity alert under agreed guards |
| data_affected | alerts; status history; related evidence |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Open detail/state, not acknowledged example, retains prior history |
| error | Unauthorized/invalid source state cannot claim reopened success |
| retry_recovery | Refresh alert; recurrence/grouping/concurrent resolve rules unresolved |
| audit_notifications | Reopen audit taxonomy not explicitly in baseline; no mandatory notification inferred |
| source | §7.6 p15 |
| acceptance | Resolved Reopen -> Open; watcher recovered/read notification remains independent |
| unresolved | Reopen permissions and recurrence policy; Open visual destination missing |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-001 — Create project / Send invites

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.4.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Details, M1 repository/pipeline and email-bound PM/Developer invitation drafts reviewed |
| permission | Org Owner or Admin only; the creator is added to the project as PM (Decision A, 2026-11-19) |
| enabled_conditions | DERIVED: authorized actor and Details, M1 repository/pipeline and email-bound PM/Developer invitation drafts reviewed |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Name, description, Hardhat, accessible repository, pipeline config, invitees/roles |
| validation | Creation authority per §§3/9.4; no repo branch picker; PM/Developer only. Description requiredness and invite partial-save policy open. |
| state_changes | Create project; creator becomes PM; memberships/invitations as applicable; first run (Manual by creator) starts on latest commit of the default branch; user lands on that run or a dashboard showing it running |
| backend_responsibility | M5 coordinates M1 picker/config/initial queue; access only after invite acceptance |
| data_affected | projects; project_members; invitations; repository/config/run; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Project dashboard plus observable first run; pending invite does not grant access |
| error | Creation/first-run enqueue/invitation failure needs explicit recoverable outcome, not canned successful screen |
| retry_recovery | Atomic create/compensation and idempotency pending; re-read before duplicate create |
| audit_notifications | Audit project created, member invited; no invented welcome-notification event |
| source | §§4–5.3 pp4–6; §§9.4–9.5 p17; §10.3 p19; Decision A 2026-11-19 |
| acceptance | Creator authorized; first run exact latest main; invite access gated acceptance; no legacy role |
| unresolved | Default branch naming, first enqueue/invite atomicity |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-002 — Invite member / Assign role

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.5.F02;M5.5.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Scoped org/project and correct role level |
| permission | Org Owner/Admin; PM for project invitations/roles per §3 |
| enabled_conditions | DERIVED: authorized actor and Scoped org/project and correct role level |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | One email and one role at invitation scope |
| validation | Org roles Owner/Admin/Member; project PM/Developer only; no combined/custom/per-person grants. Email identity matching/lifetime unresolved. |
| state_changes | Create Pending invitation or authorized role change; invitation grants no access until accepted |
| backend_responsibility | M5 authorizes scope, binds email/role, persists and audits |
| data_affected | invitations; organization_members; project_members; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Pending shown in Team Info; existing user signs in/accepts; new user registers then accepts |
| error | Wrong scope/legacy role/unauthorized change denied; delivery failure policy unresolved |
| retry_recovery | Re-read invitation status; resend/cancel/invite duplicates not specified |
| audit_notifications | Audit member invited/role changed; delivery transport separate from notification event catalog |
| source | §3 pp3–4; §9.5 p17; §10.3 p19 |
| acceptance | Pending denied resource access; only invited email can accept under agreed matching policy; no Developer self-escalation |
| unresolved | Invitation identity normalization/delivery/expiry, last Owner rules, role removal propagation |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-003 — Delete project

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.4.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Explicit confirmation; preservation/deletion model approved before execution |
| permission | Authorized project manager per scope; exact Owner/Admin/PM deletion authority needs decision |
| enabled_conditions | DERIVED: authorized actor and Explicit confirmation; preservation/deletion model approved before execution |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Project identity and confirmed intent; exact typed-name requirement only design-observed |
| validation | Must not cascade-delete immutable runs/artifacts/history in conflict with §5.4; authorization backend enforced |
| state_changes | Deletion semantics BLOCKED; confirmation alone is insufficient contract |
| backend_responsibility | M5 must coordinate tenant/history/workers/credentials retention under adopted deletion policy |
| data_affected | projects and references; jobs; retained run/artifact/deployment evidence |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | No irreversible success claim until agreed model and completion can be verified |
| error | Missing decision, authorization or confirmation must not trigger destructive guessed cascade |
| retry_recovery | Do not retry destructive action blindly; resume/status model pending |
| audit_notifications | Audit project deleted required; retention/tombstone actor scope unresolved |
| source | §9.4 p17; §5.4 p7; §6.4–6.5 p9; §10.3 p19 |
| acceptance | Cancel confirmation causes no delete; test adopted retention policy preserves immutable history |
| unresolved | BLOCKED: DEC-M5-003 deletion vs retention; running jobs, Registry/watchers and tenant resource visibility |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-004 — Save project settings / Self-approval

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.4.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Scoped project and valid agreed settings |
| permission | Project PM only for the self-approval option and run-approver list; other settings: PM plus explicit Org configuration scope unresolved |
| enabled_conditions | DERIVED: authorized actor and Scoped project and valid agreed settings |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Allow self-approval, run-approver list, project details (Updated Dec 2026 — RC-02, E-0140; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| validation | Self-approval default off; one decision per run in MVP; no custom roles beyond the run-approver list (Updated Dec 2026 — RC-03, E-0142; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| state_changes | Persist project settings; M4 uses controls, historical decisions retained |
| backend_responsibility | M5 owns project; M4 enforces approvals and audit use |
| data_affected | projects; governance consumption |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved values visible; exception copy conditional and actual self-approval audited when used |
| error | Unauthorized/invalid/ambiguous count rejected under adopted validation, not arbitrary defaults |
| retry_recovery | Refresh settings before concurrent save; impact on pending runs requires decision |
| audit_notifications | Role/project creation audit catalog does not explicitly mandate every settings save; self-approval used is M4 audited |
| source | §3 p4; §9.4 p17; §8.4 p16; §12 p22–23 |
| acceptance | Default prevents self-approval; enabling permits authorized exception with audit; only the PM can change these settings (Updated Dec 2026 — RC-03, E-0143; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| unresolved | Effect of changed settings on reviews in progress (Updated Dec 2026 — RC-03, E-0144; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-005 — Save organization settings

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.3.F03 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Existing scoped organization and submitted fields |
| permission | Org Owner or Admin |
| enabled_conditions | DERIVED: authorized actor and Existing scoped organization and submitted fields |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Name, slug and supported details |
| validation | Slug unique; exact grammar/normalization and team-size constraints unresolved |
| state_changes | Update organization details without changing project roles |
| backend_responsibility | M5 validates authoritative org role and uniqueness |
| data_affected | organizations |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Saved details accessible only in authorized organizations |
| error | Duplicate slug or unauthorized save fails without mutation |
| retry_recovery | Reload after concurrent save; conflict mechanism unresolved |
| audit_notifications | No new audit/notification category invented |
| source | §9.3 p17; §3 p3 |
| acceptance | Cross-org mutation denied; duplicate slug not accepted |
| unresolved | Editable field set, slug-change routing, concurrent update |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M3-008 — Events Live / Export CSV

| Aspect | Contract |
| --- | --- |
| feature_ids | M3.4.F01 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Scoped events query; selection/filter if export |
| permission | Authorized project viewer |
| enabled_conditions | DERIVED: authorized actor and Scoped events query; selection/filter if export |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Event/tx search, contract/event/network/date filters; selected or filtered export |
| validation | Search by event name/transaction hash; export selected or filtered; export schema/limit/time-zone boundary open |
| state_changes | Live changes displayed refresh only; export creates CSV without stopping watcher |
| backend_responsibility | M3 queries valid indexed evidence with M5 access checks |
| data_affected | Read contract_events/Registry; display toggle state storage undecided |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | CSV matches chosen records; background indexing continues with Live off |
| error | Read/export error never pauses collection or invents zero records |
| retry_recovery | Repeat read/export safe; exact retry/paging contract unresolved |
| audit_notifications | No event-query/export audit mandated |
| source | §7.3 pp11–12 |
| acceptance | Live off still advances cursor; exported selection/filters retain tenant scope |
| unresolved | Selection precedence, schema, date boundaries, delivery and live transport |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M5-006 — Mark all notifications read

| Aspect | Contract |
| --- | --- |
| feature_ids | M5.7.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Own inbox |
| permission | Authenticated recipient only |
| enabled_conditions | DERIVED: authorized actor and Own inbox |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Recipient inferred from auth, not trusted submitted user ID |
| validation | Only recipient records; exact bulk scope/single-item-on-open behavior unresolved |
| state_changes | Update own notification read state; domain alert/watcher unchanged |
| backend_responsibility | M5 owns recipients/unread count and read_at |
| data_affected | notifications |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Unread count/filter update; related page still authorizes access |
| error | Cross-recipient mutation denied; partial-write UI unresolved |
| retry_recovery | Idempotent mark-read meaning DERIVED; exact bulk transaction open |
| audit_notifications | No extra notification/audit event required |
| source | §9.7 p18; §11 p20 |
| acceptance | Reading one recipient inbox never resolves alert or affects other recipients |
| unresolved | Bulk scope/pagination and read timing |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-008 — Connect / Manage GitHub

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.1.F01;M1.1.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Organization scope; install GitHub App if missing |
| permission | Org Owner or Admin for installation/grants |
| enabled_conditions | DERIVED: authorized actor and Organization scope; install GitHub App if missing |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | GitHub selected account/org and repo grant; callback installation ID |
| validation | App installation bound to org; stable repository ID; no password/PAT storage; no branch selector; repository is fixed after project creation (Decision C, 2026-11-19) |
| state_changes | Persist installation/repository metadata; revoked grants become Disconnected |
| backend_responsibility | M1 App flow inside M5 Integrations, verified callback/short-lived checkout token |
| data_affected | github_installations; repositories; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Granted repo listed; 'Configure on GitHub' / Reconnect returns to the correct org scope. Repository step shows the picker only when connected, and Install GitHub App only when not connected |
| error | Uninstalled App/removed repo stops push runs; invalid callback must not bind unrelated org (DERIVED) |
| retry_recovery | Regrant permissions then refresh list; exact callback/session and retry schema open |
| audit_notifications | Audit GitHub connected/disconnected |
| source | §5.1 p5; §2 p2; §10.3 p19 |
| acceptance | Repo rename preserves ID association; no token/source mirror retained |
| unresolved | Callback auth/state/scopes/expiry/error contract |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |

## ACT-M1-009 — Add / Edit build variable

| Aspect | Contract |
| --- | --- |
| feature_ids | M1.2.F02 |
| trigger | User activates the identified control; semantic action below is required independently of any demonstration navigation. |
| preconditions | Project exists |
| permission | Project PM or Developer (PROPOSED; spec §3 does not list build variables separately) |
| enabled_conditions | DERIVED: authorized actor and project exists |
| disabled_conditions | DERIVED: reject server-side when authorization or stated prerequisites fail. UI hide-versus-disable choice UNRESOLVED; no universal visual predicate assumed. |
| required_input | Name, value, Secret flag |
| validation | Name unique per project; RPC URLs and private keys are rejected here (they belong to environments). Exact name grammar/size unresolved. |
| state_changes | Create or update an environment_variables row; secret values stored encrypted |
| backend_responsibility | M1 stores the variable and injects it into every run container; values masked in logs |
| data_affected | environment_variables; audit_events |
| navigation | Observed destinations remain in Interaction-Matrix.csv; required destination meaning is described by success response. No HTTP route is implied. |
| loading | PROPOSED: expose pending state for this request; suppress repeat activation until a response or recovery decision. This UI policy is not approved baseline behavior. |
| success | Variable listed; a Secret value is shown masked and cannot be viewed again |
| error | Duplicate name, rejected secret type or save failure shown; no partial save |
| retry_recovery | Re-read the list before retrying |
| audit_notifications | Audit build variable created/changed (value never written to audit) |
| source | §5.2 p6; §5.6 p7 |
| acceptance | Secret never appears in logs, API responses or UI after save; deployer keys can never be stored here |
| unresolved | is_secret default; delete behaviour; who may edit |
| classification | SPEC-CONFIRMED behavior; enabled implications DERIVED; request presentation PROPOSED; missing details UNRESOLVED |
