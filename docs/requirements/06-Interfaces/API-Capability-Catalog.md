# API and internal capability catalog

**Evidence:** each operation cites the final PDF. Existence/required behavior is SPEC-CONFIRMED; conceptual input labels not literally defined by the PDF are DERIVED. Exact HTTP routes, DTOs, protocols and implementation status are UNRESOLVED. Caller permissions are subject to the recorded §3 matrix/prose ambiguities. Do not equate a Figma click with a successful backend mutation.

## INT-001 — Check roles and membership

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / All modules/API and workers |
| Required capability | Check roles and membership |
| Inputs | Actor; organization/project/resource/action context (conceptual fields DERIVED) |
| Outputs | Authorized/refused capability decision; exact result shape undefined |
| Preconditions | Resource and membership resolved in intended tenant |
| Authorization | Backend authoritative; org/project roles distinct; conflicting organization rights need decision |
| Errors / recovery | Missing/foreign organization/project, unaccepted invitation, insufficient role |
| Idempotency | Read checks need no domain mutation; identity/cache freshness policy unresolved |
| Sync / async | Synchronous decision needed before protected operation (DERIVED) |
| Related UI/features | All protected actions |
| Evidence | §3 pp3–4; §9.3 p17; §10.2 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-002 — recordAudit(actor, action, resource, project, details)

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / All modules |
| Required capability | recordAudit(actor, action, resource, project, details) |
| Inputs | Five named arguments from specification; their object/string shapes unresolved |
| Outputs | Shared audit record; return contract undefined |
| Preconditions | Listed auditable action and traceable resource; system actor representation unresolved |
| Authorization | Provider must verify/carry trusted actor/scope; no client-trusted actor rule finalized |
| Errors / recovery | Audit-write failure and domain-action atomicity unresolved |
| Idempotency | Duplicate-retry audit event policy unresolved |
| Sync / async | Shared function; async/transaction behavior unspecified |
| Related UI/features | Audit table/details and resource links |
| Evidence | §9.8 p18; §§10.2–10.3 p19; §12 p22 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-003 — Publish and deliver notification event

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / M1,M2,M3,M4 and M5 worker |
| Required capability | Publish and deliver notification event |
| Inputs | Event type and related source identity; alert named recipients when configured; exact envelope undefined |
| Outputs | Recipient-specific unread in-app items with links |
| Preconditions | Confirmed source event; recipients derived from §10.4 |
| Authorization | M5 decides recipients and tenant scope; recipient reads own items |
| Errors / recovery | Missing source/recipient, delivery retry exhaustion and access-change handling unresolved |
| Idempotency | Need deduplication under job retries (DERIVED); key/window unspecified |
| Sync / async | Background notification job on shared queue |
| Related UI/features | Bell unread dot/count; popup; All/Unread inbox |
| Evidence | §9.7 p18; §§10.2,10.4 pp19–20; §5.7 p8 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-004 — Enqueue and execute shared job

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / M1,M2,M3,M5 |
| Required capability | Enqueue and execute shared job |
| Inputs | Job type/owner identity/payload and unique job key; exact shape unresolved |
| Outputs | Leased worker execution/retry outcome |
| Preconditions | Long work represented by queue in PostgreSQL |
| Authorization | Trusted owner workers; API authorization remains domain-specific |
| Errors / recovery | Temporary errors retry; worker crash lease recovery; terminal policy unresolved |
| Idempotency | Unique job keys; no duplicate runs/deployments |
| Sync / async | Asynchronous; pg-boss conditional on Node backend otherwise jobs table |
| Related UI/features | Live runs/deployments/watchers/notifications; no public job console required |
| Evidence | §5.7 p8; §10.2 p19; §12 p22 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-005 — Connect/manage organization GitHub installation

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / Org Owner/Admin through M5 integration shell; GitHub callback |
| Required capability | Connect/manage organization GitHub installation |
| Inputs | Install-specific App association and GitHub installation ID; chosen repo grant |
| Outputs | Organization installation metadata and granted repository list |
| Preconditions | Configured install App; callback/webhook public address |
| Authorization | Owner/Admin; callback association protocol unresolved |
| Errors / recovery | Uninstall/repo access removal marks Disconnected and prevents push runs |
| Idempotency | Installation callback retry dedup protocol unresolved |
| Sync / async | Interactive external redirect/callback; metadata operations |
| Related UI/features | Organization Integrations GitHub card; Install/Configure/Reconnect |
| Evidence | §§2,5.1 pp2,5 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-006 — Supply repository picker and pipeline settings steps

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / M5 project wizard |
| Required capability | Supply repository picker and pipeline settings steps |
| Inputs | Organization installation; repository metadata; Hardhat configuration values |
| Outputs | Selected GitHub repo ID/owner/name/default branch and config version |
| Preconditions | App connected and grants repository |
| Authorization | Project creator per M5 Owner/Admin rule; §5.1 Developer wording unresolved |
| Errors / recovery | Repo missing → Configure on GitHub; disconnected setup cannot supply accessible repository |
| Idempotency | Wizard save/retry identity unresolved |
| Sync / async | UI shared capability plus backend metadata/config validation |
| Related UI/features | Project wizard Repository and Pipeline steps |
| Evidence | §§5.1–5.2 pp5–6; §9.4 p17; §10.2 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-007 — Receive GitHub delivery and trigger exact-commit run

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / GitHub App webhook |
| Required capability | Receive GitHub delivery and trigger exact-commit run |
| Inputs | Signed delivery, delivery ID, repository, branch/head commit |
| Outputs | Recorded webhook outcome; queued exact-commit run when accepted |
| Preconditions | Configured App/webhook secret and mapped connected repository |
| Authorization | Webhook secret signature verification; not user password/PAT |
| Errors / recovery | Invalid signature rejected/no run; repeated ID ignored; non-trigger branch ignored; disconnected no run |
| Idempotency | Delivery ID dedup; unique run job key |
| Sync / async | Short ingress answers GitHub in seconds; run asynchronous |
| Related UI/features | Recent webhook events; Runs |
| Evidence | §5.3 p6; §5.1 p5 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-008 — Start/cancel/rerun pipeline

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / Project PM/Developer; creator for initial run |
| Required capability | Start/cancel/rerun pipeline |
| Inputs | Project, selected branch/commit for manual; existing run for cancel/rerun |
| Outputs | New run/number on trigger or rerun; cancellation outcome |
| Preconditions | Cancel only Queued/Running; first run latest main on project create |
| Authorization | PM/Developer; automatic initial creator role exception unresolved |
| Errors / recovery | Disconnected/deleted commit/GitHub unavailable can cause Execution error; invalid cancellation refused |
| Idempotency | Rerun intentionally new identity; double-submit behavior must distinguish retry from intentional rerun |
| Sync / async | Queue run; live progress; cancellation orchestration |
| Related UI/features | Run pipeline; Start run; Cancel; Re-run |
| Evidence | §§5.3–5.4 pp6–7; §3 p3 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-009 — Read run/stage/build/test evidence

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / M4,M2,M5 and authorized UI |
| Required capability | Read run/stage/build/test evidence |
| Inputs | Exact run/project reference |
| Outputs | Commit/branch/author/trigger/config version/stages/logs/tests/tool versions/artifact references/timing |
| Preconditions | Run exists; scope matches caller |
| Authorization | M5 membership/role checks |
| Errors / recovery | Unavailable/missing evidence not silently clean; log/file errors explicit |
| Idempotency | Read-only; result may progress until terminal then outcome fixed |
| Sync / async | Synchronous reads/live updates; transport unspecified |
| Related UI/features | Runs/live/logs/review/dashboard/report |
| Evidence | §5.4 pp6–7; §§8,9.6,9.9 pp15,18 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-010 — Publish/read immutable contract artifact

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / M1 build; M2,M3,M4 readers |
| Required capability | Publish/read immutable contract artifact |
| Inputs | Run/contract; ABI,creation/deployed bytecode,metadata,size,SHA-256,file reference |
| Outputs | Saved immutable Deployable/Test only artifact |
| Preconditions | Build output copied before Cleanup; source run traceable |
| Authorization | Authorized project reads; no exposure of unrelated source secrets |
| Errors / recovery | Copy/storage failure; mismatch at deploy blocks; Test only never deploys |
| Idempotency | One artifact per contract/run; physical key/atomic file publish unresolved |
| Sync / async | Build publication then shared reads |
| Related UI/features | Run Artifacts; Build Artifacts list/detail; wizard; review; Registry ABI |
| Evidence | §5.5 p7; §10.2 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-011 — Manage environment, wallet and build variables

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / Authorized settings actor; M2/M3 read projections |
| Required capability | Manage environment, wallet and build variables, including Add / Edit build variable ([ACT-M1-009](../03-UI-UX/Action-Behavior-Contracts.csv)). |
| Inputs | Local/Sepolia config; encrypted RPC; deploy rule/confirmations; build vars; key replacement |
| Outputs | Environment metadata; public address/balance; masked variables |
| Preconditions | Project context; supported network |
| Authorization | §3 matrix includes Owner/Admin/PM; PM prose conflict unresolved; key never shown |
| Errors / recovery | Invalid RPC/connection; zero funding allowed; low balance below 0.02 ETH warning |
| Idempotency | Create/Replace key retry semantics unresolved; variables versioning unresolved |
| Sync / async | Config calls; balance/Test connection require RPC |
| Related UI/features | Environments; Add Environment; Variables; wallet actions; Add / Edit build variable (ACT-M1-009) |
| Evidence | §5.6 p7; §3 p3; §11 p21 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-012 — signTransaction(environmentId, tx)

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M1 / M2 deployment worker only |
| Required capability | signTransaction(environmentId, tx) |
| Inputs | environmentId and prepared transaction; exact transaction shape unresolved |
| Outputs | Signed transaction capability needed for M2 submission (DERIVED); no private key in result |
| Preconditions | M2 has just rechecked permission/eligibility/hash/network/balance |
| Authorization | Only M2 deployment worker; M1 decrypts key internally |
| Errors / recovery | Unavailable environment/key/decryption/signing failure; error envelope unspecified |
| Idempotency | Signing/broadcast retries and nonce coordination unresolved; duplicate deployment forbidden |
| Sync / async | Internal worker call before RPC submission |
| Related UI/features | No direct signing UI; Deploy now initiates flow |
| Evidence | §5.6 p7; §6.3 p9; §10.2 p19; §12 p22 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-013 — Execute Slither and normalize scan evidence

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M4 / M1 run stage |
| Required capability | Execute Slither and normalize scan evidence |
| Inputs | Exact run/commit/source inside container; build results and artifact refs |
| Outputs | Scan status and normalized severity/title/file/line/contract findings |
| Preconditions | Build/Test stage sequence reached; same run container |
| Authorization | Trusted run integration; evidence scoped to exact run |
| Errors / recovery | Failure/timeout → scan failure and run Execution error, never empty clean result |
| Idempotency | Retrying same stage must not duplicate evidence (DERIVED); exact policy unresolved |
| Sync / async | Runs inside container; direct-call vs awaited-job hook undecided |
| Related UI/features | Scans overview/list/detail; findings |
| Evidence | §§5.4,8.1 pp6,15; §12 p22 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-014 — Evaluate versioned release policy

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M4 / M1 Policy stage; M2 evidence reads |
| Required capability | Evaluate versioned release policy |
| Inputs | Exact run test/build/scan evidence and project policy version |
| Outputs | Allowed/Review required/Blocked with evaluation time/version/evidence |
| Preconditions | Required evidence present; policies versioned |
| Authorization | Policy settings by PM prose; Owner/Admin matrix scope unresolved |
| Errors / recovery | Missing evidence fails closed; blocked cannot approve/deploy |
| Idempotency | Policy version/result recorded; re-evaluation protocol unspecified |
| Sync / async | Stage hook direct-call vs awaited job unresolved |
| Related UI/features | Policy decision; approvals reason; review/report |
| Evidence | §§8.3,8.5 p16; §10.1 p18; §12 p22 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-015 — Read findings/history and acknowledge risk

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M4 / Authorized project readers; PM writes acknowledgement |
| Required capability | Read findings/history and acknowledge risk |
| Inputs | Finding/project; later scan evidence; PM acknowledgement |
| Outputs | New/Still present/Fixed/Acknowledged history without policy bypass |
| Preconditions | Scan status independently known |
| Authorization | Acknowledgement PM only; viewing per project permissions |
| Errors / recovery | Cross-scan matching and reopening fixed findings unresolved |
| Idempotency | Acknowledgement retry/history identity unspecified |
| Sync / async | Read/update with shared audit for acknowledgement |
| Related UI/features | Security overview/findings/detail/history |
| Evidence | §8.2 p15; §8.5 p16; §3 p3 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-016 — Approve/reject run and supply approval status

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M4 / PM reviewer; M2 deployment recheck |
| Required capability | Approve/reject run and supply approval status |
| Inputs | Run; decision; reviewer/time; approve optional note or required rejection reason |
| Outputs | Run approval evidence/status; same approval not counted twice |
| Preconditions | Main-branch eligible policy-passing run; initiator-separation rule and required approval count |
| Authorization | PM or a Developer on the run-approver list; the run initiator may approve only when the project's self-approval option is on; backend refusal recorded (Updated Dec 2026 — RC-01/RC-02, E-0110; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Errors / recovery | Missing rejection reason; unauthorized approver; self-approval while the option is off; blocked/missing evidence (Updated Dec 2026 — RC-01, E-0111; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Idempotency | Duplicate approval never counted twice; concurrent rejection/count precedence unresolved |
| Sync / async | Decision operation; notifications through M5 |
| Related UI/features | Approvals Pending/Approved/Rejected; run review |
| Evidence | §§3,8.4–8.5 pp4,16; §10.1 p18 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-017 — Validate deployment selection and cost/funding

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M2 / Project PM/Developer via wizard |
| Required capability | Validate deployment selection and cost/funding |
| Inputs | Eligible run, Deployable contract, environment, ABI constructor values, gas/value |
| Outputs | Validated parameters; estimate, cap maximum, balance/after balance; top-up amount if needed |
| Preconditions | Supported Local/Sepolia; ABI and environment available |
| Authorization | Project PM/Developer |
| Errors / recovery | Invalid params; missing approval; low balance blocks step; non-payable value 0 ETH |
| Idempotency | Wizard retry has no chain side effect; estimate freshness undefined |
| Sync / async | Interactive validation/RPC estimate and balance read |
| Related UI/features | New deployment wizard; Refresh balance/Copy/faucet |
| Evidence | §§6.1–6.2 p8; §10.1 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-018 — Request/submit deployment

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M2 / PM/Developer request; M2 worker executes |
| Required capability | Request/submit deployment |
| Inputs | Run/artifact/environment/constructor selections, gas/nonce |
| Outputs | Deployment attempt, submitted hash and tracking job |
| Preconditions | Recheck current permissions,eligibility,fingerprint,network,balance before signing |
| Authorization | PM/Developer; M1 signer only called by M2 worker |
| Errors / recovery | Any failed recheck blocks with reason; RPC/signing/worker errors reconcile safely |
| Idempotency | No duplicate deployments under retries; intentional repeat same run is new attempt |
| Sync / async | Background submission job through shared queue |
| Related UI/features | Deploy now; submission/pending result/history |
| Evidence | §§6.3–6.6 p9; §5.7 p8 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-019 — Confirm/reconcile transaction and register

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M2 / M2 confirmation worker; RPC |
| Required capability | Confirm/reconcile transaction and register |
| Inputs | Attempt/hash/chain receipt and configured confirmations |
| Outputs | Confirmed address or Failed/Unknown; one Registry entry only when confirmed |
| Preconditions | Hash means submitted only; Local1/Sepolia2 confirmations |
| Authorization | Worker bound to authorized project/environment attempt |
| Errors / recovery | Revert preserves failure/history/no Registry; unknown reconciled before another attempt; dropped/replaced/RPC failures safely retried |
| Idempotency | No duplicate Registry/deployment; confirmation retry must reuse attempt |
| Sync / async | Asynchronous polling/reconciliation |
| Related UI/features | Pending/Confirmed/Failed/Unknown; transaction detail |
| Evidence | §§6.3–6.6 p9; §10.1 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-020 — Supply Registry history and artifact/release context

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M2 / M3 watcher/Add Contract; M5 dashboard/report; authorized UI |
| Required capability | Supply Registry history and artifact/release context |
| Inputs | Project/Registry contract/deployment references |
| Outputs | Version/address/network/status,run/commit/artifact/ABI/bytecode/deployer/transaction/time |
| Preconditions | Confirmed deployment; historical versions retained |
| Authorization | Authorized project readers; watcher management role checked separately |
| Errors / recovery | Local reset marks affected entries; version grouping/reset detection algorithm unresolved |
| Idempotency | One entry per confirmed attempt; supersession update race policy unresolved |
| Sync / async | Read projection plus confirm/reset updates |
| Related UI/features | Registry contract/details/activity/versions; watcher selector/report |
| Evidence | §6.5 p9; §§7.1,7.3 pp10,12; §10.2 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-021 — Configure watcher and subscriptions

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Project PM/Developer; optional deployment auto-start |
| Required capability | Configure watcher and subscriptions |
| Inputs | Registry contract; events; ABI source;confirmations/advanced settings; start option |
| Outputs | Watcher/subscriptions and Starting/Paused/resume behavior |
| Preconditions | Confirmed Registry contract; environment/RPC/ABI resolvable |
| Authorization | PM/Developer for manual changes; mandatory automatic initialization after every successful Registry registration |
| Errors / recovery | Invalid config/Test connection; unexpected RPC → Disconnected; manual Disconnect → Paused |
| Idempotency | Duplicate watcher creation identity not finalized; retries must preserve event dedup |
| Sync / async | Config operations plus recurring polling jobs |
| Related UI/features | Add Contract; Add Event; Enable/Disable/Remove; Disconnect/Resume |
| Evidence | §7.1 pp9–11; §3 p3 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-022 — Index/reconcile blockchain events

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Watcher polling job |
| Required capability | Index/reconcile blockchain events |
| Inputs | Registry address/network/ABI;confirmed block range; watcher cursor and subscribed events |
| Outputs | Valid decoded events/raw logs, durable last processed block, reorg corrections |
| Preconditions | 2-second polling; wait configured confirmations; collect relevant logs |
| Authorization | Worker reads intended project environment; no deployer key required |
| Errors / recovery | RPC/rate/decode/DB errors; automatic backoff/catch-up; alternative RPC when configured |
| Idempotency | Dedup network+tx hash+log index; reprocessing/reorg must reconcile validity |
| Sync / async | Asynchronous recurring job |
| Related UI/features | Monitoring metrics; event list/detail; failure history |
| Evidence | §7.1 p10; §§7.2–7.4 pp11–13 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-023 — Query/search/export events and monitoring metrics

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Authorized project viewer |
| Required capability | Query/search/export events and monitoring metrics |
| Inputs | Network/contract/event/date filters; event name/tx hash search; selected/filtered export; Live preference |
| Outputs | Events/detail/raw/ABI/release context; healthy count,24h valid events,hourly chart,lag/cursor/failures |
| Preconditions | Indexed records; last-known/available chain height tracked separately |
| Authorization | Project read permissions; export scope checked (DERIVED) |
| Errors / recovery | No watchers message; unknown head → lag unavailable/last-known, never fake Synced |
| Idempotency | Read/export; Live off only stops UI automatic refresh |
| Sync / async | Interactive query/live transport unspecified; collection continues |
| Related UI/features | Monitoring Overview; Events Live/Export CSV |
| Evidence | §§7.2–7.3 pp11–12 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-024 — Collect transaction activity for Transaction rules

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / M3 background collection/evaluation |
| Required capability | Collect transaction activity for Transaction rules |
| Inputs | Contract/network; transactions,receipts,decoded function calls;traces where internal calls require them |
| Outputs | Runtime transaction dataset/evidence sufficient for selected rule |
| Preconditions | Provider capability and contract scope must be defined |
| Authorization | Authorized monitor worker context |
| Errors / recovery | Event logs insufficient; provider trace/API gap cannot silently claim failed-call coverage |
| Idempotency | Transaction identity/reorg/dedup model unresolved |
| Sync / async | Background capability; schedule/acquisition technique unresolved |
| Related UI/features | Transaction rule evidence; alert linked transactions |
| Evidence | §7.5 pp13–14 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-025 — Create/view/edit/enable/disable alert rule

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Project PM/Developer |
| Required capability | Create/view/edit/enable/disable alert rule |
| Inputs | Event/Transaction type;severity/name/description/Registry target;condition/ABI choice/operator/threshold/window/channels/enabled |
| Outputs | Validated persisted rule |
| Preconditions | Contract/ABI/condition/threshold and required parameters validated before enabling |
| Authorization | PM/Developer; no current custom role |
| Errors / recovery | Invalid target/event/function/condition/threshold; exact allowed operator/parameter schemas unresolved |
| Idempotency | Edit/enable retry semantics and rule versioning unresolved |
| Sync / async | Interactive config; evaluation background |
| Related UI/features | Rules list/create/detail/edit/Enable/Disable |
| Evidence | §7.5 pp13–14; §3 p3 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-026 — Evaluate rules and group alert occurrences

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Shared alert evaluation job |
| Required capability | Evaluate rules and group alert occurrences |
| Inputs | Enabled rules and indexed events/collected transactions within window |
| Outputs | Alert severity/reason/source/contract/occurrences/time; M5 notification event on generation |
| Preconditions | Rule valid and enabled; relevant data available |
| Authorization | System evaluator in scoped project context |
| Errors / recovery | Data gaps/reorg correction/grouping/reopen policy unresolved; no fake event-only transaction evaluation |
| Idempotency | Repeated evaluation must not create unnecessary duplicates; grouping window/key policy undefined |
| Sync / async | Background job; exact evaluation interval undefined |
| Related UI/features | Alert inbox and occurrence count; rule evidence |
| Evidence | §7.6 pp14–15; §5.7 p8 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-027 — Acknowledge/resolve/reopen alert and add notes

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M3 / Authorized project user |
| Required capability | Acknowledge/resolve/reopen alert and add notes |
| Inputs | Alert; desired action; investigation note; associated evidence |
| Outputs | Status/history/notes; resolved may return Open under policy |
| Preconditions | Existing alert; watcher recovery is separate |
| Authorization | PM/Developer ack/resolve per matrix; reopen/note permissions need exact contract aligned §7.6 |
| Errors / recovery | Invalid/unauthorized action; recur/reopen policy and concurrent status changes unresolved |
| Idempotency | Repeat action/notes dedup policy unresolved; audit ack/resolve required |
| Sync / async | Interactive mutation; rule evaluation continues |
| Related UI/features | Alert detail; Acknowledged/Resolved/All tabs |
| Evidence | §7.6 pp14–15; §3 p3; §10.3 p19 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-028 — Register/sign in/reset/profile

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / Public/new user; authenticated self |
| Required capability | Register/sign in/reset/profile |
| Inputs | Account fields/terms; email/password; reset token/new password; own profile edits |
| Outputs | User identity/session capability; reset-link email; password change |
| Preconditions | Unique email and password validation; secure time-limited one-use token |
| Authorization | Public sign-in/reset; authenticated self for profile; exact session model undefined |
| Errors / recovery | Wrong credentials; duplicate email; weak password; expired/used/invalid reset token |
| Idempotency | Registration uniqueness; token one-use; reset email request throttling policy undefined |
| Sync / async | Short auth/profile operations; reset email delivery mechanism unresolved |
| Related UI/features | Public authentication/reset/profile |
| Evidence | §9.2 p17; §11 p20 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-029 — Create/manage organization/project/invitation

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / Owner/Admin or permitted PM for project membership/settings |
| Required capability | Create/manage organization/project/invitation |
| Inputs | Organization name/unique slug/team size; project five-step data; invite email/role |
| Outputs | Scoped workspace/project/member grants only after acceptance; initial run starts |
| Preconditions | Required wizard fields/source pipeline steps; accepted invitation for access |
| Authorization | Owner/Admin creates project; PM project membership/settings where permitted; org/project role ambiguity retained |
| Errors / recovery | Invalid/duplicate slug; unauthorized/foreign invite; failed provisioning; deletion retention unresolved |
| Idempotency | Create/invite retry keys and atomic first-run handoff unresolved |
| Sync / async | UI wizard/metadata; first run and notifications asynchronous |
| Related UI/features | Org switcher/settings/people; project wizard/cards/team/settings |
| Evidence | §§9.3–9.5 p17; §5.3 p6; §3 pp3–4 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## INT-030 — Compose authorized dashboard/release report/audit views

| Contract concern | Required boundary |
| --- | --- |
| Owner / caller | M5 / Authorized project user or permitted audit viewer |
| Required capability | Compose authorized dashboard/release report/audit views |
| Inputs | Project/release/resource identity; audit search actor/event/project/date |
| Outputs | Authorized current summaries and linked commit→monitoring evidence; report export |
| Preconditions | Source-owner records available; scope checks precede display |
| Authorization | Project read rules; audit Owner/Admin/PM matrix; export authorization DERIVED |
| Errors / recovery | Missing evidence visible; unauthorized references refused; export format unspecified |
| Idempotency | Read composition/export; no duplicate domain authority |
| Sync / async | Read/query; live/dashboard transport unspecified |
| Related UI/features | Dashboard; release report; audit filters/resource links |
| Evidence | §§9.6,9.8–9.9 p18; §3 p3 |
| Classification | SPEC-CONFIRMED capability; payload/transport UNRESOLVED |
| HTTP route / payload | UNRESOLVED — no HTTP route finalized |

## Proposed request/result detail

Read [Proposed-Command-and-Result-Contracts.md](Proposed-Command-and-Result-Contracts.md) alongside this catalog. It separates confirmed capability behavior from proposed DTO/concurrency/result choices and unresolved semantics; no proposed endpoint is claimed to exist.
