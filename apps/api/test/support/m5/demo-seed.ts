// M5 owns these offline baseline writes. See #193 for the approved fixture exceptions.
import { and, eq, inArray, or } from "drizzle-orm";
import {
  hashPassword,
  verifyPassword,
} from "../../../src/modules/m5-platform/application/password-hashing.js";
import { organizationMembers } from "../../../src/modules/m5-platform/infra/tables/organization-members.table.js";
import { organizations } from "../../../src/modules/m5-platform/infra/tables/organizations.table.js";
import { projectMembers } from "../../../src/modules/m5-platform/infra/tables/project-members.table.js";
import { projects } from "../../../src/modules/m5-platform/infra/tables/projects.table.js";
import { users } from "../../../src/modules/m5-platform/infra/tables/users.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { demoAccounts, fx } from "../fixtures/index.js";

const accounts = Object.values(demoAccounts);
/** The slug the demo organization is reachable at; other seed extensions build links from it. */
export const demoOrgSlug = "chainops-team";
const org = {
  id: fx.org.chainOpsTeam.id,
  name: fx.org.chainOpsTeam.name,
  slug: demoOrgSlug,
  teamSize: "2-10",
  createdByUserId: demoAccounts.owner.id,
} as const;
const project = {
  id: fx.project.chainVault.id,
  organizationId: org.id,
  name: fx.project.chainVault.name,
  framework: "hardhat",
  createdByUserId: demoAccounts.pm.id,
} as const;
const orgRoles = fx.org.chainOpsTeam.members.filter((row) =>
  accounts.some((account) => account.id === row.userId),
);
const projectRoles = fx.project.chainVault.members.filter((row) =>
  accounts.some((account) => account.id === row.userId),
);

export async function inspectDemoTenancy(tx: Tx, password: string) {
  const userRows = await tx
    .select()
    .from(users)
    .where(
      or(
        inArray(
          users.id,
          accounts.map(({ id }) => id),
        ),
        inArray(
          users.email,
          accounts.map(({ email }) => email),
        ),
      ),
    );
  const orgRows = await tx
    .select()
    .from(organizations)
    .where(or(eq(organizations.id, org.id), eq(organizations.slug, org.slug)));
  const projectRows = await tx
    .select()
    .from(projects)
    .where(
      or(
        eq(projects.id, project.id),
        and(eq(projects.organizationId, org.id), eq(projects.name, project.name)),
      ),
    );
  if (userRows.length === 0 && orgRows.length === 0 && projectRows.length === 0) return "empty";
  const [storedOrg] = orgRows;
  const [storedProject] = projectRows;
  if (
    userRows.length !== accounts.length ||
    orgRows.length !== 1 ||
    storedOrg?.id !== org.id ||
    storedOrg.slug !== org.slug ||
    storedOrg.name !== org.name ||
    storedOrg.createdByUserId !== org.createdByUserId ||
    storedOrg.deletedAt ||
    projectRows.length !== 1 ||
    storedProject?.id !== project.id ||
    storedProject.name !== project.name ||
    storedProject.framework !== project.framework ||
    storedProject.organizationId !== org.id ||
    storedProject.createdByUserId !== project.createdByUserId ||
    storedProject.archivedAt ||
    storedProject.deletedAt
  )
    return "conflict";

  for (const account of accounts) {
    const stored = userRows.find(({ id }) => id === account.id);
    if (stored?.email !== account.email || !(await verifyPassword(stored.passwordHash, password))) {
      return "conflict";
    }
  }

  // Only reserved identities are compared. Later tickets can add their own members and data.
  const organizationRoles = await tx
    .select()
    .from(organizationMembers)
    .where(
      and(
        eq(organizationMembers.organizationId, org.id),
        inArray(
          organizationMembers.userId,
          accounts.map(({ id }) => id),
        ),
      ),
    );
  const roles = await tx
    .select()
    .from(projectMembers)
    .where(
      and(
        eq(projectMembers.projectId, project.id),
        inArray(
          projectMembers.userId,
          accounts.map(({ id }) => id),
        ),
      ),
    );
  return organizationRoles.length === orgRoles.length &&
    roles.length === projectRoles.length &&
    orgRoles.every((expected) =>
      organizationRoles.some(
        ({ userId, role }) => userId === expected.userId && role === expected.role,
      ),
    ) &&
    projectRoles.every((expected) =>
      roles.some(({ userId, role }) => userId === expected.userId && role === expected.role),
    )
    ? "complete"
    : "conflict";
}

export async function insertDemoTenancy(tx: Tx, password: string): Promise<void> {
  for (const account of accounts) {
    await tx.insert(users).values({
      id: account.id,
      email: account.email,
      fullName: account.displayName,
      passwordHash: await hashPassword(password),
      termsAcceptedAt: new Date(),
    });
  }
  await tx.insert(organizations).values(org);
  await tx.insert(organizationMembers).values(
    orgRoles.map((row) => ({
      ...row,
      organizationId: org.id,
      addedByUserId: row.role === "owner" ? null : org.createdByUserId,
    })),
  );
  await tx.insert(projects).values(project);
  await tx.insert(projectMembers).values(
    projectRoles.map((row) => ({
      ...row,
      projectId: project.id,
      addedByUserId: row.role === "pm" ? null : project.createdByUserId,
    })),
  );
}
