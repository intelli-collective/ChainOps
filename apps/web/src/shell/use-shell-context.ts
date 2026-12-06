import type { ProjectContext } from "#shell/navigation";
import { resolveShellContext, type ShellOrganization } from "#shell/stand-in-context";

/** Replace this display-only adapter when T-M5-013 is integrated. No access-control claims. */
export function useShellContext(
  context: ProjectContext,
  organizations: readonly ShellOrganization[],
) {
  return { ...context, ...resolveShellContext(context, organizations) };
}
