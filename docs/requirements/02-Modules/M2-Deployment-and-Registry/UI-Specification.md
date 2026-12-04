# M2 UI specification — required behavior baseline

> **Visual reference since 26 Nov 2026 (Dec 2026 reconciliation, RC-16):** Figma page `Complete UI Refine - Part II - 11-25 Finalized` (`6290:39578`). The Nov-18/Nov-19 node IDs, screenshots and inventories in this package are historical observations; map them with [Finalized-Frame-Crosswalk-2026-12-01.csv](../../03-UI-UX/Finalized-Frame-Crosswalk-2026-12-01.csv). Finalized node IDs were observed on 1 Dec 2026; re-verify before editing (C-20).


**SPEC-CONFIRMED:** §§6.1–6.6 pp8–9. **Observed design:** [Observed UI](Observed-UI.md) records exact final-page nodes and prototype behavior; this baseline does not claim that every required state appears in Figma. Prototype navigation, domain execution and actual source-code implementation remain separate evidence layers.

## Actions and input behavior

| UI capability ID | Required action / component | Feature | Permission and enabling rule | Required result | Undefined details |
|---|---|---|---|---|---|
| UI-M2-R01 | New deployment | M2.1.F01 | PM/Developer of project | Open eligible run/contract wizard | Exact disabled/hidden presentation, empty list and loading/error UI |
| UI-M2-R02 | Run and Deployable contract selection | M2.1.F01 | Authorized; run/artifact must be eligible | Carry exact immutable references | Default selection/filter/pagination; target-dependent list order |
| UI-M2-R03 | Environment table/selection | M2.1.F02 | PM/Developer; Local/Sepolia only | Show deploy rule, confirmations, status, balance | Table sort/search/row-click, status vocabulary |
| UI-M2-R04 | ABI constructor form | M2.1.F02 | Eligible selection; ABI available | Generate fields; validate as entered; preserve final values | Per-type widgets, exact defaults/errors and cancel behavior |
| UI-M2-R05 | Cost/funding display | M2.1.F03 | Valid inputs/environment | Estimate, max-cap, balance/after, value; block under maximum | Fee model/cap defaults; freshness; payable-value calculation |
| UI-M2-R06 | Copy address | M2.1.F03 | Underfunded guidance | Copy displayed funding address | Clipboard success/error feedback |
| UI-M2-R07 | Faucet link | M2.1.F03 | Underfunded guidance | Reach test-funding source | Actual destination/network validation |
| UI-M2-R08 | Refresh balance | M2.1.F03 | Underfunded recovery | Recheck funding for gate | Loading/rate limit/error UI |
| UI-M2-R09 | Review and Deploy now | M2.1.F03; M2.2.F01 | Review valid; backend rechecks current rights/eligibility/integrity/network/balance | Record request; async submission; no instant confirmed success | Double-click presentation; confirmation dialog; exact status wording |
| UI-M2-R10 | Deployment/transaction details | M2.2.F02; M2.3.F01 | Project read access | Distinguish submitted/pending, confirmed, failed/reason, unknown; preserve evidence | Polling/live transport, timeout wording, transaction replacement UI |
| UI-M2-R11 | Contract details; Monitoring/release report links | M2.4.F02 | Project read access at every destination | Compiler/ABI/provenance/events/health and correct context links | No-watcher/unavailable/reset states; specific routes |

## Required tables and records

The environment selector explicitly requires deploy rule, confirmations, status and wallet balance. The history content requires run, artifact, environment, parameters, transaction, gas used, fee, deployer, approval reference and timestamps; the specification does not state they are all distinct columns. Registry content includes contract name/version, address/network, run/artifact/commit, transaction/deployer/time, ABI/bytecode references. Do not manufacture table sort/search/pagination/export. Observe actual columns in the final-page UI package and compare each missing semantic field separately.

## Required and unresolved states

Supported business states: invalid parameters; insufficient funding; eligibility/permission/integrity block; submission/pending; confirmed/address; failed/reason; unknown/reconciliation; Registry Active/Superseded/Local network reset. Required UI output includes clear pre-submission blocking reasons. Loading, empty, unauthorized presentation, confirmation dialog, worker recovery indicators and no-monitoring state must be audited as **design gaps** when absent, not assumed as existing design. A transaction retry must never bypass reconciliation. Monitoring health on the contract page is M3 operational health, not smart-contract safety.

## Accessibility — PROPOSED

Use labeled ABI inputs and associated validation messages; expose status changes to assistive technology; preserve keyboard focus through wizard transitions; avoid color-only state distinction; provide accessible copy/funding actions. The finalized PDF gives no explicit accessibility standard, so these are implementation recommendations.


## Reviewed runtime behavior contracts

Use [action contracts](../../03-UI-UX/Action-Behavior-Contracts.md), [exact node bindings](../../03-UI-UX/Action-Contract-Bindings.csv), [field contracts](../../03-UI-UX/Form-Field-Inventory.csv) and [table contracts](../../03-UI-UX/Table-Specifications.md) for the completed second-pass behavior layer. Observed sample links/copy above remain evidence, not accepted conflicting requirements. [Confirmed invariants](../../11-Audit-and-Reviews/Confirmed-Cross-Module-Invariants.md) govern roles, eligibility, signing, confirmation, monitoring, channels and immutable history. Open details remain in [canonical decisions](../../FINAL-OPEN-DECISIONS.md).

## Agreed status presentation (2026-11-19)

- Deployment list uses `Pending`, `Confirmed`, and `Failed`. `Pending` is the simple list label for submitted/confirming; the detail view shows the precise transaction stage and confirmation progress.
- `Unknown / Reconciliation Needed` is a backend recovery condition. Do not mislabel it as `Failed` and do not offer a blind retry while reconciliation is outstanding.
- Registry synchronization is shown separately as `Sync Pending`, `Registered`, or `Sync Failed`. A sync failure offers Registry-sync recovery only, not another deployment.
- Watcher status is separate: the six M3 states (`Starting`, `Active`, `Lagging`, `Paused`, `Disconnected`, `Error`); "Healthy" only as an aggregate; how M2 summarizes them is OPEN (DEC-M2-013). M2 workflow completion is at `Registered`; M3 initialization/recovery is asynchronous and does not block the deployment result. (Updated Dec 2026 — RC-12, E-0245; previous wording in [Superseded-Wording](../../13-Reconciliation-2026-12/Superseded-Wording.md))
- Keep the environment selection table and separate Deployment Rules section unchanged; Local requires one confirmation, Sepolia two. Run approval is common to both and is not selected per network.
