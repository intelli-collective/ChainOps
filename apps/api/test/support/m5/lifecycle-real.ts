// Test support for the real C-002 lifecycle guard (#143, TST-11): the service reading through a
// transaction that is always rolled back (see `openRollbackTx`).
import type { m5, OrganizationId, ProjectId } from "@chainops/contracts";
import { ProjectLifecycleService } from "../../../src/modules/m5-platform/application/project-lifecycle.service.js";
import { ProjectsRepository } from "../../../src/modules/m5-platform/infra/projects.repository.js";
import { projects } from "../../../src/modules/m5-platform/infra/tables/projects.table.js";
import { ProjectLifecycleFacade } from "../../../src/modules/m5-platform/public/project-lifecycle.facade.js";
import type { DatabaseService, Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";

/** Adds an archived and a deleted (archived, then tombstoned) project next to ChainVault. */
export async function seedLifecycleProjects(
  tx: Tx,
  ids: { readonly archived: ProjectId; readonly deleted: ProjectId },
  organizationId: OrganizationId = fx.org.chainOpsTeam.id,
): Promise<void> {
  const archivedAt = new Date("2026-12-05T10:00:00.000Z");
  const base = { organizationId, framework: "hardhat", createdByUserId: fx.user.pm.id } as const;
  await tx.insert(projects).values([
    { ...base, id: ids.archived, name: "Archived", archivedAt, archivedByUserId: fx.user.pm.id },
    {
      ...base,
      id: ids.deleted,
      name: "Deleted",
      archivedAt,
      archivedByUserId: fx.user.pm.id,
      deletedAt: archivedAt,
      deletedByUserId: fx.user.pm.id,
    },
  ]);
}

/** The real C-002 facade reading through `tx`. */
export function realLifecycle(tx: Tx | undefined): m5.ProjectLifecycleService {
  if (!tx) throw new Error("realLifecycle: no transaction open");
  const database = { db: tx } as unknown as DatabaseService;
  return new ProjectLifecycleFacade(
    new ProjectLifecycleService(database, new ProjectsRepository()),
  );
}
