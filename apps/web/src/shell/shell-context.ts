import type { Organization, OrgProject } from "#m5/orgs";

export type ShellUrlContext = { readonly orgSlug: string; readonly projectId?: string };

/**
 * Display names for the URL context. Names come only from the caller's own organization and
 * project lists (GET /api/v1/orgs, GET /api/v1/orgs/{slug}/projects); an unknown slug or ID
 * resolves to nothing, so the shell never invents a name or a membership.
 */
export function resolveShellContext(
  context: ShellUrlContext,
  organizations: readonly Organization[] | undefined,
  projects: readonly OrgProject[] | undefined,
) {
  const organization = organizations?.find((org) => org.slug === context.orgSlug);
  const project =
    context.projectId === undefined
      ? undefined
      : projects?.find((item) => item.id === context.projectId);
  return { organization, project };
}
