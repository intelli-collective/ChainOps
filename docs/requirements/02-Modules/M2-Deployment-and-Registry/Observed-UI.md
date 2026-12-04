# M2 observed UI and prototype evidence

**Figma source:** file `WS4Vdr0VXtoBYKx1FatKyX`, page **ChainOps-Final-Nov-18**, page ID `5266:40942`. These records come from structured nested-node and prototype inspection, not source-code execution. All 19 M2 product top-level frames were mapped; two direct “Contribution / M2” text annotations are documentation markers, not product frames/features. The root package contains the exhaustive node/action matrices. Frame rendering returned an asset; visual render verification is separately limited in the source register.

## Frame-to-capability coverage

| Frame ID | Exact frame name | Feature(s) | Observed state and purpose |
|---|---|---|---|
| 5266:43456 | 45 · M2 · deployments | M2.3.F01, M2.1.F01 | history list: Inspect deployment attempts and begin another deployment |
| 5266:43658 | 50 · M2 · invalidParams | M2.1.F02 | invalid parameters: Constructor address validation error and correction path |
| 5266:43768 | 52 · M2 · preflightBlocked | M2.1.F03 | insufficient funding: Preflight blocks submission and supplies funding guidance |
| 5266:43868 | 54 · M2 · pending | M2.2.F01, M2.2.F02 | submitted/pending: Show transaction submitted without confirmed success |
| 5266:43904 | 55 · M2 · confirmed | M2.2.F02, M2.4.F01 | confirmed: Confirm deployment and expose transaction/Registry paths |
| 5266:43938 | 56 · M2 · deployFailed | M2.2.F02 | failed/reverted: Failed outcome and no Registry result |
| 5266:43972 | 57 · M2 · unknown | M2.2.F02 | unknown: Explicit uncertain outcome and reconciliation instruction |
| 5266:44006 | 58 · M2 · transaction | M2.3.F01, M2.2.F02 | confirmed detail: Transaction receipt/timeline and governance evidence |
| 5266:44090 | 59 · M2 · registry | M2.4.F01, M2.4.F02 | Registry list: Confirmed contract identities, versions and operational monitoring summary |
| 5266:44173 | 61 · M2 · contract | M2.4.F02 | contract overview: Contract/compiler/ABI/provenance and recent event context |
| 5266:45258 | 48 · M2 · contractABI | M2.4.F02 | ABI tab: Contract ABI and link to build artifacts |
| 5965:2939 | Deployment summary · Pending | M2.3.F01, M2.2.F02 | pending detail: Historical pending Local deployment with absent receipt data |
| 5965:3032 | Deployment summary · Failed | M2.3.F01, M2.2.F02 | failed detail: Historical reverted attempt; explicit missing prototype evidence |
| 5965:3125 | 61 · M2 · Escrow · Activity | M2.4.F02 | activity tab: Contract-linked event list and decoded detail navigation |
| 5965:3215 | 61 · M2 · Escrow · Versions | M2.4.F01, M2.4.F02 | versions tab: Preserved contract version identities and statuses |
| 5965:3869 | 46 · M2 · artifact | M2.1.F01 | wizard artifact selection: Approved-run and run-artifact selection evidence |
| 5965:3919 | 47 · M2 · network | M2.1.F02 | wizard environment selection: Local/Sepolia target, confirmations and wallet context |
| 5965:3964 | 49 · M2 · params | M2.1.F02, M2.1.F03 | valid parameters/funded: ABI constructor and cost/funding display |
| 5965:4031 | 51 · M2 · deployReview | M2.1.F03, M2.2.F01 | review/funded: Final evidence review and Deploy now navigation |

## Meaningful actual prototype connections

All rows are **FIGMA-OBSERVED** `ON_CLICK` connections. Labels are actual visible text; node names may differ. The design demonstrator does not prove validation, estimation, wallet refresh or chain execution.

| Source node | Visible action | Destination | Interpretation / limit |
|---|---|---|---|
| 5266:43481 | + New deployment | 5965:3869 artifact selection | Wizard entry |
| 5965:3900 | View approvals → | 5266:43138 approvals | Reads run-level governance design |
| 5965:3910 | View build artifacts → | 5266:45716 artifact project list | M1 boundary |
| 5965:3918 | Continue to Network → | 5965:3919 | Does not validate a real selected run |
| 5965:3950 | Manage environments → | 5266:41695 environments | Environment administration is M1 even though its frame label says M5 |
| 5965:3963 | Continue to Parameters → | 5965:3964 | Environment-to-parameters step |
| 5965:3999 | Validate parameters | 5266:43658 invalidParams | Demonstrates error state; no real ABI validator verified |
| 5573:13056 | Use valid sample values | 5965:3964 | Demo correction by navigation |
| 5266:43701 | Correct sample values → | 5965:3964 | Demo correction path |
| 5965:4030 | Continue to Review → | 5965:4031 | Valid/funded review |
| 5709:12927 | Refresh balance | 5965:4031 | Demo funding recovery; no actual RPC query verified |
| 5965:4117 | Deploy now → | 5266:43868 pending | Node name is “Confirm deployment →”; visible label differs. Navigates to submitted state, not a blockchain operation |
| 5266:43900 | Refresh status | 5266:43904 confirmed | Node name is “Show confirmed outcome”; deterministic demo path |
| 5266:43936 | View transaction | 5266:44006 transaction detail | Confirmed transaction evidence |
| 5266:43937 | Open Contract Registry | 5266:44090 Registry | Confirmed identity view |
| 5266:44004 | Recheck transaction status | 5266:43868 pending | Node name explicitly says demo; does not prove reconciliation algorithm |
| 5579:53608 | Release report | 5266:43404 report | M5 reporting destination despite its M4 frame label |
| 5579:53610 | View contract → | 5266:44173 contract | Contract detail boundary |
| 5266:44202 | Activity | 5965:3125 | Contract-linked activity tab |
| 5266:44203 | ABI | 5266:45258 | Contract ABI tab |
| 5266:44204 | Versions | 5965:3215 | Contract version history |
| 5266:44226 | View in Monitoring → | 5266:44244 | M3 operational context |
| 5965:3208 | View all events → | 5266:44437 events | M3 full event list |
| 5266:45293 | Open complete build artifacts → | 5266:45716 | M1 artifact browsing |

Copy address (`5709:12923`) and Open Sepolia faucet ↗ (`5709:12925`) are visible funding controls without a retrieved reaction on those nodes. Clipboard/external-link behavior is **UNRESOLVED**, not confirmed navigation. Do not infer endpoints or browser clipboard code from labels.

## Observed tables, forms and components

| Capability/table | Exact observed columns/fields | Behavior supported by metadata | Undefined semantics / gap |
|---|---|---|---|
| Deployment list; 5266:43456 | Revision; Target; Transaction; Status; Requested by; Date & time; Actions | Search placeholder “Search by transaction, contract or version…”; All networks, All statuses, Last 30 days; page-size display 15; rows navigate to confirmed/pending/failed details | Search/filter/sort/pagination execution not established by labels; one older confirmed row navigates to the same current confirmed detail, so per-row context requires implementation review |
| Run selection; 5965:3869, table 5965:3903 | Run; Commit; Approval; Message; Policy; Approved (UTC) | Shows #128/#124/#122 and run-level reviews; no artifact approval chain | Approved-only run selection is consistent with the agreed run-level approval model; Local and Sepolia share the approval while retaining different confirmation depths and policy eligibility. |
| Artifact selection; table 5965:3913 | Contract; File; Size; SHA-256; Validation; Details | Escrow row has Verified label; MockToken row has Test only; Escrow View action reaches 5266:45881 | MockToken is visibly listed; do not infer it is actually selectable or deployable; meaning of Verified is undefined |
| Environment selection; 5965:3919, header 5965:3953 | Environment; Network; Confirmations; Status; Deployer balance | Local (31337), 1 confirmation, 10,000 test ETH; Sepolia (11155111), 2 confirmations, 0.42 sample SepoliaETH | Required deploy-rule field is absent from this table; samples are not default wallet funding or performance guarantees |
| ABI constructor; 5965:3964 | arbiter (address) · Required; sample address; valid feedback; ABI code block | One address field; invalid frame shows 0x123 and “Enter a valid 42-character Ethereum address.” | Full ABI type coverage and exact server validation unspecified; hidden stray “Supply must be a non-negative integer” is stale hidden content, not a visible second field |
| Funding/review; 5965:3964/5965:4031 | Estimated cost, maximum cost, deployer balance, balance after deploy, zero value note, gas cap sample; final checks and 2-of-2 sample reviews | 0.0129 estimate / 0.0160 max / 0.42 balance; underfunded frame has top-up recovery | Example gas cap/reviews are not global defaults; exact estimator/calculation and refresh implementation unverified |
| Registry list; 5266:44090 | Name; Version; Address; Network; Monitoring; Status; Linked Release | All networks/contracts/statuses labels; search name/address/version; page-size 15; Active and Superseded samples; v1.4 row reaches contract | Reset/no-contract/loading/unauthorized representations not observed here; Healthy/Degraded is operational monitoring, not contract security |
| Contract recent/activity events; 5266:44173/5965:3125 | Time (UTC); Event; Transaction; Decoded data; Block; Details | Released, Deposited, Refunded event rows; activity full-events path and event-detail prototype | Event rows share one decoded sample destination; record-specific context is not demonstrated |
| Contract versions; 5965:3215 | Registry columns: Name; Version; Address; Network; Monitoring; Status; Linked Release | Active v1.4; Superseded v1.3/v1.2 | Linked Release values appear as commit/run text with no specific report reaction observed in version rows; contract-page release-report requirement is not demonstrated directly |

The transaction component includes Receipt/Logs/Raw controls and CHANGE_TO connections to source component variants outside the final page. Those definitions are referenced components, not alternative authoritative product pages. The root component/destination audit records their access coverage.

## State coverage and careful negative evidence

Observed M2 states include valid/invalid constructor values, funded/underfunded preflight, submitted/pending, confirmed, reverted, unknown, Active/Superseded Registry versions and Healthy/Degraded monitoring summaries. The inspected M2 Registry frames have no visible Local network reset example. This is a design representation gap, not a claim that the backend omits reset handling. Unknown explicitly instructs reconciliation before another deployment (`5266:44002`), matching §6.6.

Hidden upgrade actions (`5266:44243`, `5965:3214`, `5965:3310`) are retained stale content and are **not counted as visible in-scope upgrade features**. Heading action groups on pending/failed summary frames are hidden; their stored contract/report prototype links are not user-visible navigation. Pending/failed summary records explicitly use “not recorded” for some evidence, which is an honest prototype limitation but does not satisfy the implementation’s required provenance completeness.

## Confirmed conflict and recommendations

`5965:3901` says “Only runs approved for deployment are listed,” before a later target step offers Local Hardhat. This contradicts the general Local no-approval path (§§6.1/10.1). **PROPOSED:** show passed eligible runs and apply target-specific approval requirements, or choose environment first. The approved-only wording is acceptable only for a clearly restricted Sepolia-specific flow, which the present general wizard does not establish.

Add the deploy-rule field to environment selection; define clipboard/faucet actions; create reset/no-watcher/unavailable states; define record-specific row context and release-report access; agree canonical status naming and keep all backend rechecks. These are recommendations only; no Figma changes were made.
