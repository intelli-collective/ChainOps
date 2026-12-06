import type { ReactNode } from "react";
import type { ProjectId } from "@chainops/contracts";
import { AppShell } from "#shell/app-shell";
import type { ShellOrganization } from "#shell/stand-in-context";

export default async function ProjectLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  const development = process.env.NODE_ENV === "development";
  // Production never loads or serializes fixtures; this is not an authentication boundary.
  const organizations: readonly ShellOrganization[] = development
    ? (await import("#shell/stand-in-context")).standInOrganizations
    : [];
  return (
    <AppShell
      key={`${orgSlug}/${projectId}`}
      context={{ orgSlug, projectId: projectId as ProjectId }}
      organizations={organizations}
      development={development}
    >
      {children}
    </AppShell>
  );
}
