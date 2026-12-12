// M1 owns this offline repository baseline. The FK needs an installation row;
// marking it unlinked excludes it from both org and external-ID active lookups.
import { eq, or } from "drizzle-orm";
import { githubInstallations } from "../../../src/modules/m1-pipeline/infra/tables/github-installations.table.js";
import { repositories } from "../../../src/modules/m1-pipeline/infra/tables/repositories.table.js";
import type { Tx } from "../../../src/platform/db/database.service.js";
import { fx } from "../fixtures/index.js";
import { m1Ids } from "../stand-ins/m1/ids.js";

// Reserved in the demo fixture set. Real GitHub ingress IDs must be positive.
export const demoGithubId = -193n;
const installation = {
  id: m1Ids.installation,
  organizationId: fx.org.chainOpsTeam.id,
  connectedByUserId: fx.user.owner.id,
  githubInstallationId: demoGithubId,
  githubAccountLogin: "chainops-team",
  repoAccess: "selected",
  status: "disconnected",
} as const;
const repository = {
  id: m1Ids.repository,
  projectId: fx.project.chainVault.id,
  installationId: installation.id,
  githubRepoId: demoGithubId,
  fullName: "chainops-team/chainvault",
  defaultBranch: "main",
  status: "disconnected",
} as const;

export async function inspectDemoRepository(tx: Tx) {
  const installations = await tx
    .select()
    .from(githubInstallations)
    .where(
      or(
        eq(githubInstallations.id, installation.id),
        eq(githubInstallations.githubInstallationId, demoGithubId),
      ),
    );
  const linked = await tx
    .select()
    .from(repositories)
    .where(
      or(
        eq(repositories.id, repository.id),
        eq(repositories.projectId, repository.projectId),
        eq(repositories.githubRepoId, demoGithubId),
      ),
    );
  if (installations.length === 0 && linked.length === 0) return "empty";

  const [storedInstall] = installations;
  const [storedRepo] = linked;
  return installations.length === 1 &&
    linked.length === 1 &&
    storedInstall &&
    storedRepo &&
    Object.entries(installation).every(
      ([key, value]) => storedInstall[key as keyof typeof installation] === value,
    ) &&
    Object.entries(repository).every(
      ([key, value]) => storedRepo[key as keyof typeof repository] === value,
    ) &&
    storedInstall.unlinkedAt &&
    storedInstall.disconnectedAt
    ? "complete"
    : "conflict";
}

export async function insertDemoRepository(tx: Tx): Promise<void> {
  const now = new Date();
  await tx
    .insert(githubInstallations)
    .values({ ...installation, disconnectedAt: now, unlinkedAt: now });
  await tx.insert(repositories).values(repository);
}
