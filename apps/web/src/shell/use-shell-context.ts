"use client";

import { useMyOrganizations, useOrgProjects } from "#m5/orgs";
import { resolveShellContext, type ShellUrlContext } from "#shell/shell-context";

/** Real data for the switcher and the shell header (T-M5-016); display only, no access decisions. */
export function useShellContext(context: ShellUrlContext) {
  const organizations = useMyOrganizations();
  const projects = useOrgProjects(context.orgSlug);
  return {
    ...resolveShellContext(context, organizations.data, projects.data?.projects),
    organizations,
  };
}
