// Test support for the real M5 permission service (#131, TST-11): the shared tenancy fixtures in
// the database, and the service wired to a transaction that is always rolled back.
import { ConfigService } from "@nestjs/config";
import type { m5, ProjectId } from "@chainops/contracts";
import { PermissionService } from "../../../src/modules/m5-platform/application/permission.service.js";
import { OrganizationsRepository } from "../../../src/modules/m5-platform/infra/organizations.repository.js";
import { PermissionFactsRepository } from "../../../src/modules/m5-platform/infra/permission-facts.repository.js";
import { ProjectsRepository } from "../../../src/modules/m5-platform/infra/projects.repository.js";
import { organizationMembers } from "../../../src/modules/m5-platform/infra/tables/organization-members.table.js";
import { organizations } from "../../../src/modules/m5-platform/infra/tables/organizations.table.js";
import { projectMembers } from "../../../src/modules/m5-platform/infra/tables/project-members.table.js";
import { projectRunApprovers } from "../../../src/modules/m5-platform/infra/tables/project-run-approvers.table.js";
import { projects } from "../../../src/modules/m5-platform/infra/tables/projects.table.js";
import { users } from "../../../src/modules/m5-platform/infra/tables/users.table.js";
import { PermissionFacade } from "../../../src/modules/m5-platform/public/permission.facade.js";
import type { DatabaseService, Tx } from "../../../src/platform/db/database.service.js";
import { testDatabase } from "../db/test-database.js";
import { fx } from "../fixtures/index.js";

/** Seeds the fixture users, ChainOps Team with its members and ChainVault with its members. */
export async function seedTenancy(tx: Tx): Promise<void> {
  const org = fx.org.chainOpsTeam;
  const project = fx.project.chainVault;
  await tx.insert(users).values(
    Object.values(fx.user).map((u) => ({
      id: u.id,
      fullName: u.displayName,
      email: u.email,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date("2026-12-05T10:00:00.000Z"),
    })),
  );
  await tx.insert(organizations).values({
    id: org.id,
    name: org.name,
    slug: "chainops-team",
    teamSize: "2-10",
    createdByUserId: fx.user.owner.id,
  });
  await tx
    .insert(organizationMembers)
    .values(org.members.map((m) => ({ organizationId: org.id, userId: m.userId, role: m.role })));
  await tx.insert(projects).values({
    id: project.id,
    organizationId: org.id,
    name: project.name,
    framework: "hardhat",
    createdByUserId: fx.user.pm.id,
  });
  await tx
    .insert(projectMembers)
    .values(
      project.members.map((m) => ({ projectId: project.id, userId: m.userId, role: m.role })),
    );
  await tx.insert(projectRunApprovers).values(
    project.runApproverUserIds.map((userId) => ({
      projectId: project.id,
      userId,
      addedByUserId: fx.user.pm.id,
    })),
  );
}

/** A real foreign tenant/project for HTTP ID-swap tests; fixture users have no membership. */
export async function seedOtherOrganizationProject(tx: Tx, projectId: ProjectId): Promise<void> {
  const [organization] = await tx
    .insert(organizations)
    .values({
      name: "Other organization",
      slug: "other-organization",
      teamSize: "2-10",
      createdByUserId: fx.user.owner.id,
    })
    .returning({ id: organizations.id });
  await tx.insert(projects).values({
    id: projectId,
    organizationId: organization!.id,
    name: "Other project",
    framework: "hardhat",
    createdByUserId: fx.user.owner.id,
  });
}

export type EmailVerificationSetting = "required" | "optional" | "off";

/**
 * The real C-001 facade reading through `tx`. Its own transaction becomes a savepoint inside
 * `tx`, so nothing it reads or writes outlives the test.
 */
export function realPermissions(
  tx: Tx | undefined,
  emailVerification: EmailVerificationSetting = "off",
): m5.PermissionService {
  if (!tx) throw new Error("realPermissions: no transaction open");
  const database = { db: tx } as unknown as DatabaseService;
  const config = new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: emailVerification });
  const service = new PermissionService(
    database,
    new OrganizationsRepository(),
    new ProjectsRepository(),
    new PermissionFactsRepository(),
    config,
  );
  return new PermissionFacade(service);
}

class RollbackSignal extends Error {
  override name = "RollbackSignal";
}

export interface RollbackFixture {
  readonly tx: Tx;
  /** Ends the transaction; every row written through `tx` is gone. */
  rollback(): Promise<void>;
}

/**
 * A transaction kept open across several tests (a contract suite builds its subject per test,
 * so `withRollbackTx` can't wrap it). Always rolled back.
 */
export async function openRollbackTx(): Promise<RollbackFixture> {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  let opened!: (tx: Tx) => void;
  const ready = new Promise<Tx>((resolve) => (opened = resolve));
  const done = testDatabase()
    .transaction(async (tx) => {
      opened(tx as Tx);
      await released;
      throw new RollbackSignal();
    })
    .catch((error: unknown) => {
      if (!(error instanceof RollbackSignal)) throw error;
    });
  const tx = await Promise.race([ready, done.then(() => undefined)]);
  if (!tx) throw new Error("openRollbackTx: the transaction ended before it opened");
  return {
    tx,
    rollback: async () => {
      release();
      await done;
    },
  };
}
