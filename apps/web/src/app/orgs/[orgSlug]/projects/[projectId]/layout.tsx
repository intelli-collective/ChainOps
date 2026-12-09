import type { ReactNode } from "react";
import type { ProjectId } from "@chainops/contracts";
import { AppShell } from "#shell/app-shell";

export default async function ProjectLayout({
  children,
  params,
}: {
  readonly children: ReactNode;
  readonly params: Promise<{ orgSlug: string; projectId: string }>;
}) {
  const { orgSlug, projectId } = await params;
  const development = process.env.NODE_ENV === "development";
  return (
    <AppShell
      key={`${orgSlug}/${projectId}`}
      context={{ orgSlug, projectId: projectId as ProjectId }}
      development={development}
    >
      {children}
    </AppShell>
  );
}
