# Permissions and RBAC

SPEC-CONFIRMED: transcribed from green checkmarks in §3 p3, visually inspected because text extraction omits them. Role columns describe rights from that role alone; the same person can hold an org and project role.

| Action | Owner | Admin | Org Member | PM | Developer |
|---|---|---|---|---|---|
| Manage organization/members/org roles | Yes | Yes | No | No | No |
| Connect/manage GitHub | Yes | Yes | No | No | No |
| Create projects | Yes | Yes | No | No | No |
| Invite project members/set project roles | Yes | Yes | No | Yes | No |
| Project settings/environments/wallets/release policy | Yes* | Yes* | No | Yes | No |
| Pipeline configuration | No | No | No | Yes | Yes |
| Build variables (add/edit) — PROPOSED (DEC-M1-015 open) | No | No | No | Yes | Yes |
| Start/cancel/re-run | No | No | No | Yes | Yes |
| View runs/findings/deployments/monitoring | Yes* | Yes* | Assigned projects | Yes | Yes |
| Acknowledge findings | No | No | No | Yes | No |
| Approve/reject runs | No | No | No | Yes | Only if on the project's run-approver list (Updated Dec 2026 — RC-02, E-0006; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md)) |
| Deploy eligible run | No | No | No | Yes | Yes |
| Watchers/alert rules | No | No | No | Yes | Yes |
| Acknowledge/resolve alerts | No | No | No | Yes | Yes |
| Toggle the project's self-approval option (added Dec 2026, RC-01) | No | No | No | Yes | No |
| Edit the project's run-approver list (added Dec 2026, RC-02) | No | No | No | Yes | No |
| Change the release policy's "Require human approval" (Local Hardhat only) (added Dec 2026, RC-04) | No | No | No | Yes | No |
| Archive / restore a project (added Dec 2026, OD-01) | Yes | Yes | No | Yes | No |
| Delete the organization; transfer ownership (added Dec 2026, OD-02) | Yes | No | No | No | No |
| Remove organization members (added Dec 2026, OD-02) | Yes | Yes (not the Owner) | No | No | No |
| View audit | Yes | Yes | No | Yes | No |

The Owner/Admin who creates a project is added to it as PM (Decision A, 2026-11-19).

*UNRESOLVED: the table grants Org Owner/Admin configuration/read permissions, but org roles alone do not grant PM rights in other projects. Preserve explicit matrix grants and the run-approver rules (PM plus listed Developers), but clarify data/configuration access scope before coding inheritance (DEC-M5-001). (Updated Dec 2026 — RC-02, E-0008; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Separation of duties for this project: each project has an "Allow self-approval" option, toggled only by that project's PM and off by default. With it off, the run initiator cannot approve their own Pipeline Run and another authorized approver (the PM or a Developer on the run-approver list) must record the decision. With it on, an authorized initiator may make the single approval; it is audited as a self-approval (BR-021). PM/Developer deployment rights are scoped to active membership/access in the selected project; backend authorization is checked again immediately before signing. Rejection requires a reason (§8.4 p16). (Updated Dec 2026 — RC-01, E-0009; previous wording in [Superseded-Wording](../13-Reconciliation-2026-12/Superseded-Wording.md))

Backend is authoritative for all reads/mutations,including direct API calls and queued workers. PROPOSED UI policy: hide actions irrelevant to user role, disable temporarily ineligible actions with a reason, show recoverable authorization errors if rights change. The final PDF does not prescribe hide-versus-disable for every control; do not label these presentation recommendations as existing behavior. Reopen/note permissions use authorized-user wording (§7.6 p15) and need explicit assignment beyond the matrix's acknowledge/resolve row.



## December 2026 reconciliation notes

- **Run-approver list (CF-02).** Roles stay fixed and there are no custom roles or per-person permission grants, with one exception: the project's run-approver list, edited only by the project PM, lets named Developers approve or reject runs in that project (owner decision 30 Nov 2026; Q-18).
- **Release-policy authority (CF-05).** The "Yes*" Owner/Admin entry for release policy stays UNRESOLVED (DEC-M5-001). Exception decided 30 Nov 2026: only the project PM can change "Require human approval".
- **Organization rules (OD-02, owner decision 2 Dec 2026).** One Owner at a time; only the Owner deletes the organization or transfers ownership; the previous Owner becomes an Admin; the Owner can't leave before transferring. Owner and Admin can remove members, but an Admin can't remove the Owner, and nobody can be removed while they are the only PM of a project until another PM is assigned. Removed members' past runs, approvals and audit records are kept; they can be invited again.
- **Archive (OD-01).** Project PM, Org Owner and Org Admin can archive and restore a project (BR-023).
