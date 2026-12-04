# UI state inventory

The `state` column of Screen-Inventory records semantic state assessments from module inspection; the label itself is not a backend enum. Read each module UI specification for exact visible evidence and acceptance conditions.

| Workflow | States supported by baseline | Design coverage boundary |
|---|---|---|
| Account | Wrong credentials, reset request/confirmation, account creation | Token-expired/replay, network errors and unauthorized context transitions need explicit states |
| Runs | Queued/Running, six final outcomes, live stages/logs, cancel/re-run | Designed: Running (25), Passed (26–28b), Test failed (29). MISSING run detail for Queued, Compile failed, Policy blocked, Cancelled and Execution error (GAP-M1-041); Cleanup missing from every stage strip (GAP-M1-010); Re-run must land on the new run, not the manual-run form |
| GitHub connection | Connected; Not connected (Install GitHub App); Disconnected (Reconnect, pushes don't start runs) | Only Connected exists (04, 05, 21). MISSING Not connected (GAP-M1-014, GAP-M1-011) and Disconnected (GAP-M1-040) |
| First run | Starts on project creation, Manual by creator, latest commit of default branch | MISSING: no notice on 13 and no Run #1 landing (GAP-M1-016) |
| Pipeline configuration | Saved version vN; runs keep the version they started with | MISSING saved/version state and history (GAP-M1-007) |
| Build artifacts | Kind Deployable / Test only; run-level outcome and approval shown as context | Artifacts currently carry their own Validated/Blocked/Review statuses — conflict with §10.1 (GAP-M1-026) |
| Environments | Connected; low balance (< 0.02 ETH); RPC unreachable; Local Hardhat variant; Replace key confirm (Sepolia only) | Only two Connected cards exist. MISSING low-balance and unreachable cards (GAP-M1-031), Local form variant (GAP-M1-033), Replace key confirm (GAP-M1-008) |
| Build variables | Plain / Secret; Add / Edit form | MISSING Add/Edit variable form (GAP-M1-036) |
| Policy/approval | Allowed/Review required/Blocked; Not needed/Pending/Approved/Rejected | Keep findings, policy and approval independent; selfapproval/multiapproval controls incomplete |
| Deployment | Invalid constructor, insufficient funding/preflight block, submitted/pending, confirmed,failed,unknown | Distinct variants exist; Unknown reconciliation and stale eligibility handling need definition |
| Registry | Active/Superseded/Local network reset | Reset presentation and version identity/supersession rules require review |
| Watchers | Starting,Active,Lagging,Paused,Disconnected,Error; health separate | Starting/Paused named in open design work; no invented full transition graph |
| Watcher failures | Error,Retrying,Recovered | Individual record recovery differs from watcher status and alert handling |
| Events | Live on/off; filtering/export/detail; retained indexing checkpoint | Live off does not stop worker; unavailable current height must not appear synced |
| Alerts | Open,Acknowledged,Resolved; reopen returns Open | Existing reopened prototype target is Acknowledged; grouping/history/recurrence UX incomplete |
| Notifications | Read/unread,All/Unread,Mark all read | Popup and inbox differ; per-recipient delivery behavior defined separately |

Missing states are gap candidates, not claims of existing UI. Empty/loading/error/disabled/unauthorized/disconnected presentations are required only where baseline behavior demands them; the absence of a dedicated top-level frame does not by itself prove absence of a nested variant.
