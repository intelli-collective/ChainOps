# Independent M3 state and progress models

SPEC-CONFIRMED state meanings appear below. The source does not provide a complete transition/guard graph. State membership and action consequences must not be expanded into an invented universal lifecycle.

## Watcher condition (§7.1 pp10–11)

| State | Meaning / supported entry evidence | Exit/terminal behavior |
|---|---|---|
| Starting | Initializing/preparing monitoring | Success path and transition guards unspecified |
| Active | Correct operation within acceptable indexing delay | Can become behind/fail/stop; complete transition rules unspecified |
| Lagging | Operating behind expected indexing position | Accepted-delay threshold/return guard unspecified |
| Paused | Intentionally stopped; user Disconnect causes this | Resume Monitoring supported; exact intermediate state unspecified |
| Disconnected | Cannot communicate with RPC; unexpected communication loss causes this | Automatic retries/reconnection/catch-up supported; exact return state guard unspecified |
| Error | Unresolved configuration/indexing/decoding/processing fault | Non-retryable faults may need intervention; no terminal permanence specified |

Health is separate operational interpretation: Active within accepted indexing delay counts as healthy. No persisted health enum is confirmed. Individual failure records have independent states.

## Failure incident (§7.4 pp12–13)

| State | Meaning | Supported behavior |
|---|---|---|
| Error | Incident remains unresolved | Retryable fault can undergo automatic recovery; non-retryable config issue may need intervention |
| Retrying | Recovery attempt underway | Successful recovery/reconciliation makes Recovered; repeated-failure/exhaustion guards undefined |
| Recovered | Failed operation recovered or affected data reconciled | History retention and recurrence/reopening model undefined |

These are incident states, not watcher states. A failure history record does not become Active/Paused. A recovered incident does not set an alert to Resolved.

## Alert handling (§7.6 pp14–15)

| State/action | Meaning / explicit consequence | Guard and actor |
|---|---|---|
| Open | Newly generated alert needs attention | Rule/evaluation worker creates it |
| Acknowledged | Authorized user reviewed/aware; underlying condition not resolved by acknowledgement | §3 permits PM/Developer acknowledge; detailed transition guard undefined |
| Resolved | Authorized user marked handled after review/addressing issue | §3 permits PM/Developer resolve; direct Open→Resolved allowance not explicitly formalized |
| Reopen | Previously Resolved alert returns to Open | Authorized user or recurrence behavior according to alert policy; policy/precise role mapping unresolved |

“Reopened” is described as a return to Open; do not invent an additional persisted status or inbox tab. Investigation notes and reviewable status history are required, though exact storage is not defined.

## Progress and rule state

Rules have enabled/disabled configuration, not alert statuses. Only enabled rules evaluate. Turning a rule off does not equal watcher pause; this distinction is also explicitly present in Figma rule detail text. Last indexed block is a per-watcher successful processing cursor. Expected confirmed height is a network-derived eligibility position. Lag is their difference, with unavailable/last-known treatment when current height cannot be read. Synced is a display condition within accepted delay, not another confirmed watcher enum. Events Live is a display preference, not worker state.
