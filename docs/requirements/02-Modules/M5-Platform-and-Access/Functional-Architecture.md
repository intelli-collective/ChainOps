# M5 functional architecture

Evidence: **SPEC-CONFIRMED** statements refer to the updated 24-page November 18, 2026 specification. **DERIVED**, **PROPOSED**, **UNRESOLVED** are marked where used. No implementation code was inspected. Figma is design evidence only.

M5 has three kinds of responsibility. Identity/context capabilities establish who the caller is and what organization/project operations they can perform. Product composition capabilities assemble the project wizard, dashboard and report from module-owned evidence. Shared write capabilities route notifications and record audit events.

A dashboard or report does not become a new source of truth: M1 remains source for run/build/test/artifact, M4 for scan/policy/approval, M2 for deployment/Registry and M3 for watcher health/events/alerts. A failure to load one source must not become a fabricated success in the composite view (DERIVED). Exact partial-source UI behavior is unresolved.

Membership authorization is synchronous at a protected operation boundary in the logical model (DERIVED); implementation protocol and cache are undecided. Notification work is asynchronous via the M1 PostgreSQL queue (SPEC-CONFIRMED §§5.7/10.2). Audit is a shared function contract; synchronous versus deferred persistence and atomicity are unresolved (§12). The final specification does not choose an authentication token/session technology, backend framework, ORM or frontend UI library.

## Privilege and context

Organization roles govern organization administration. Project roles govern project work. Organization Owner/Admin must not silently become project PMs (§3 p.3); the same page's table grants them specific project settings/read rights. This conflict is recorded for decision. Until resolved, implementation may define the fixed role vocabulary and server-side checks but must not infer a broad organization-admin bypass.

## Trust boundaries

User browser state is untrusted; backend checks every permission. The data boundary is organization plus project membership and action permission. Notification links and audit/report evidence links must recheck target authorization (DERIVED). Password-reset tokens are a scoped account-recovery credential, separate from organizational membership and ordinary notification read state.
