# Backlog organization

Use Module→Submodule→Feature→Implementation task,maintaining feature/requirement IDs in issues. The CSV and detailed proposed-issues document contain confirmed capability implementation work. Split additional work into explicit categories:

| Category | Input / output | Acceptance |
|---|---|---|
| Confirmed implementation | Feature catalog / vertical slice | Linked acceptance/tests and source evidence |
| Design correction | Gap register / specificFigmafix | Exact current-page element,correct scope and destination; authorized as separate future task |
| Unresolved requirement | Decision register / reviewedbaselineclarification | Named alternatives and updated affected requirements |
| Architecture decision | Stack/security/queue/transaction/indexingcontracts | Producer-consumer agreement and failure contract |
| Integration | Shared interface catalog / adapter plus end-to-endtest | Same entity IDs,evidence and idempotency across boundaries |
| Verification | Coverage matrix / executable tests when code exists | Evidence for normal/invalid/unauthorized/failure/cross-modulecases |

No actual GitHub actions were taken. Historical CONTRIBUTING conventions inform issue/branch/PR formatting only; any future publication should use a real issue number and teamagreed target branch.
