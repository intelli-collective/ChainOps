// Canonical shared fixtures (ADR-010 rules 9-12, TST-06, TST-07). Every module's tests and the
// web E2E tests use these IDs and names; do not invent parallel test data.
// Values are S-REQ illustrative values, not real records. No keys, tokens or RPC URLs here.
//
// This ticket (T-P-012, #101) covers users, the organization and the project. The rest of the
// ADR-010 rule 9 set (repository, run #128, artifacts, environments, ...) is added by the module
// that owns it, in the same style: a fixed UUIDv7 constant per row.
// ASSUMPTION: the IDs follow the UUIDv7 layout with a fixed timestamp prefix (019ae000-0000) and a
// readable counter in the last group, so they sort and read easily. If real UUIDv7 timestamps are
// wanted, only the constants change.
// ASSUMPTION: display names and `.example` e-mail addresses are placeholders (RFC 2606), chosen by
// role because S-REQ names only "ChainOps Team" and "ChainVault".
import type { OrganizationId, OrgRole, ProjectId, ProjectRole, UserId } from "@chainops/contracts";

const user = (counter: string) => `019ae000-0000-7000-8000-0000000001${counter}` as UserId;

export interface FixtureUser {
  readonly id: UserId;
  readonly displayName: string;
  readonly email: string;
}

const users = {
  owner: { id: user("01"), displayName: "Org Owner", email: "owner@chainops.example" },
  admin: { id: user("02"), displayName: "Org Admin", email: "admin@chainops.example" },
  member: { id: user("03"), displayName: "Org Member", email: "member@chainops.example" },
  pm: { id: user("04"), displayName: "Project PM", email: "pm@chainops.example" },
  developer: { id: user("05"), displayName: "Developer One", email: "dev1@chainops.example" },
  approverDeveloper: {
    id: user("06"),
    displayName: "Developer Two",
    email: "dev2@chainops.example",
  },
} as const satisfies Record<string, FixtureUser>;

const chainOpsTeam = {
  id: "019ae000-0000-7000-8000-000000000201" as OrganizationId,
  name: "ChainOps Team",
  members: [
    { userId: users.owner.id, role: "owner" },
    { userId: users.admin.id, role: "admin" },
    { userId: users.member.id, role: "member" },
    { userId: users.pm.id, role: "member" },
    { userId: users.developer.id, role: "member" },
    { userId: users.approverDeveloper.id, role: "member" },
  ] satisfies ReadonlyArray<{ userId: UserId; role: OrgRole }>,
} as const;

const chainVault = {
  id: "019ae000-0000-7000-8000-000000000301" as ProjectId,
  organizationId: chainOpsTeam.id,
  name: "ChainVault",
  members: [
    { userId: users.pm.id, role: "pm" },
    { userId: users.developer.id, role: "developer" },
    { userId: users.approverDeveloper.id, role: "developer" },
  ] satisfies ReadonlyArray<{ userId: UserId; role: ProjectRole }>,
  /** Developer on the run-approver list (ADR-010 rule 9). */
  runApproverUserIds: [users.approverDeveloper.id] satisfies ReadonlyArray<UserId>,
} as const;

export const fx = {
  user: users,
  org: { chainOpsTeam },
  project: { chainVault },
} as const;

// S-02 uses a subset of the shared fixtures. Keep the outsider out of the
// general-purpose roster so consumers that enumerate it keep their scope.
export const demoAccounts = {
  owner: users.owner,
  admin: users.admin,
  pm: users.pm,
  developer: users.developer,
  outsider: { id: user("07"), displayName: "Demo Outsider", email: "outsider@chainops.example" },
} as const satisfies Record<string, FixtureUser>;
