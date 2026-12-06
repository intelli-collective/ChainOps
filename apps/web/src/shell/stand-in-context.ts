import type { ProjectContext } from "#shell/navigation";

export type ShellOrganization = {
  readonly slug: string;
  readonly name: string;
  readonly projects: readonly { readonly id: string; readonly name: string }[];
};

/** Non-production display fixtures; canonical #101 ChainOps Team / ChainVault identity.
 * Additional names come from finalized switcher 6290:44561–44562; demo IDs are not memberships.
 */
export const standInOrganizations: readonly ShellOrganization[] = [
  {
    slug: "chainops-team",
    name: "ChainOps Team",
    projects: [
      { id: "019ae000-0000-7000-8000-000000000301", name: "ChainVault" },
      { id: "demo-ledger-bridge", name: "LedgerBridge" },
    ],
  },
  {
    slug: "intelli-collective",
    name: "Intelli_collective",
    projects: [{ id: "demo-reserve-flow", name: "ReserveFlow" }],
  },
];

export function resolveShellContext(
  context: ProjectContext,
  organizations: readonly ShellOrganization[],
) {
  const organization = organizations.find((org) => org.slug === context.orgSlug);
  const project = organization?.projects.find((item) => item.id === context.projectId);
  return { organization, project };
}
